-- Recurring generation, notification outbox, and offline idempotency.
-- Generation runs in Postgres so it does not depend on the app being open.

-- ---------------------------------------------------------------------------
-- Recurring schedule fields
-- ---------------------------------------------------------------------------
alter table public.recurring_transactions
  add column if not exists title text,
  add column if not exists description text,
  add column if not exists payment_method text,
  add column if not exists start_date date,
  add column if not exists end_date date;

update public.recurring_transactions
set title = coalesce(nullif(trim(title), ''), nullif(trim(note), ''), 'Recurring')
where title is null or length(trim(title)) = 0;

update public.recurring_transactions
set start_date = (next_run_at at time zone 'utc')::date
where start_date is null;

alter table public.recurring_transactions
  alter column title set not null,
  alter column start_date set not null;

alter table public.recurring_transactions
  drop constraint if exists recurring_transactions_title_not_blank;

alter table public.recurring_transactions
  add constraint recurring_transactions_title_not_blank
  check (length(trim(title)) > 0);

alter table public.recurring_transactions
  drop constraint if exists recurring_transactions_end_after_start;

alter table public.recurring_transactions
  add constraint recurring_transactions_end_after_start
  check (end_date is null or end_date >= start_date);

alter table public.recurring_transactions
  drop constraint if exists recurring_transactions_payment_method_known;

alter table public.recurring_transactions
  add constraint recurring_transactions_payment_method_known
  check (
    payment_method is null
    or payment_method in ('cash', 'card', 'bank_transfer', 'ewallet', 'other')
  );

-- ---------------------------------------------------------------------------
-- Generated and offline transactions
-- ---------------------------------------------------------------------------
alter table public.transactions
  add column if not exists client_id uuid,
  add column if not exists recurring_transaction_id uuid
    references public.recurring_transactions (id) on delete set null,
  add column if not exists occurrence_date date;

create unique index if not exists transactions_user_client_id_uidx
  on public.transactions (user_id, client_id)
  where client_id is not null;

create unique index if not exists transactions_recurring_occurrence_uidx
  on public.transactions (recurring_transaction_id, occurrence_date)
  where recurring_transaction_id is not null
    and occurrence_date is not null;

create index if not exists transactions_client_id_idx
  on public.transactions (client_id)
  where client_id is not null;

-- ---------------------------------------------------------------------------
-- Notification preferences, devices, and delivery queue
-- ---------------------------------------------------------------------------
create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  budget_alerts boolean not null default true,
  recurring_reminders boolean not null default true,
  monthly_summary boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token text not null,
  platform text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, token)
);

create index if not exists push_tokens_user_id_idx on public.push_tokens (user_id);

create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (
    kind in ('budget_approaching', 'budget_exceeded', 'recurring_upcoming', 'monthly_summary')
  ),
  title text not null,
  body text not null,
  dedupe_key text not null,
  created_at timestamptz not null default timezone('utc', now()),
  sent_at timestamptz,
  unique (user_id, dedupe_key)
);

create index if not exists notification_outbox_unsent_idx
  on public.notification_outbox (user_id, created_at)
  where sent_at is null;

drop trigger if exists notification_preferences_set_updated_at on public.notification_preferences;
create trigger notification_preferences_set_updated_at
before update on public.notification_preferences
for each row execute function public.set_updated_at();

drop trigger if exists push_tokens_set_updated_at on public.push_tokens;
create trigger push_tokens_set_updated_at
before update on public.push_tokens
for each row execute function public.set_updated_at();

create or replace function public.handle_new_profile_preferences()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists profiles_seed_notification_preferences on public.profiles;
create trigger profiles_seed_notification_preferences
after insert on public.profiles
for each row execute function public.handle_new_profile_preferences();

insert into public.notification_preferences (user_id)
select id from public.profiles
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------------------
-- Idempotent recurring generation
-- ---------------------------------------------------------------------------
create or replace function public.generate_due_recurring_transactions(
  as_of timestamptz default timezone('utc', now()),
  only_user uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.recurring_transactions%rowtype;
  occurrence date;
  inserted integer := 0;
  inserted_now integer := 0;
  guard integer;
begin
  for rec in
    select *
    from public.recurring_transactions
    where is_active
      and next_run_at <= as_of
      and (only_user is null or user_id = only_user)
  loop
    guard := 0;
    while rec.next_run_at <= as_of and guard < 400 loop
      occurrence := (rec.next_run_at at time zone 'utc')::date;
      exit when rec.end_date is not null and occurrence > rec.end_date;

      if occurrence >= rec.start_date then
      insert into public.transactions (
        user_id,
        account_id,
        category_id,
        type,
        amount,
        title,
        description,
        note,
        payment_method,
        occurred_at,
        recurring_transaction_id,
        occurrence_date
      )
      values (
        rec.user_id,
        rec.account_id,
        rec.category_id,
        rec.type,
        rec.amount,
        rec.title,
        rec.description,
        rec.description,
        rec.payment_method,
        occurrence::timestamp + time '12:00',
        rec.id,
        occurrence
      )
      on conflict (recurring_transaction_id, occurrence_date)
        where recurring_transaction_id is not null and occurrence_date is not null
      do nothing;

      get diagnostics inserted_now = row_count;
      inserted := inserted + inserted_now;
      end if;

      rec.next_run_at := case rec.frequency
        when 'daily' then rec.next_run_at + interval '1 day'
        when 'weekly' then rec.next_run_at + interval '1 week'
        when 'monthly' then rec.next_run_at + interval '1 month'
        else rec.next_run_at + interval '1 year'
      end;
      guard := guard + 1;
    end loop;

    update public.recurring_transactions
    set
      next_run_at = rec.next_run_at,
      is_active = rec.end_date is null or (rec.next_run_at at time zone 'utc')::date <= rec.end_date,
      updated_at = timezone('utc', now())
    where id = rec.id;
  end loop;

  return inserted;
end;
$$;

create or replace function public.generate_my_recurring_transactions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  generated integer;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  generated := public.generate_due_recurring_transactions(timezone('utc', now()), auth.uid());
  return generated;
end;
$$;

-- ---------------------------------------------------------------------------
-- Notification enqueue (preferences are checked here)
-- ---------------------------------------------------------------------------
create or replace function public.enqueue_finance_notifications(
  as_of timestamptz default timezone('utc', now()),
  only_user uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  queued integer := 0;
  queued_now integer := 0;
  budget_row record;
  spent numeric;
  recurring_row record;
  summary_row record;
  month_start date := date_trunc('month', as_of at time zone 'utc')::date;
  month_end date := (date_trunc('month', as_of at time zone 'utc') + interval '1 month' - interval '1 day')::date;
begin
  for budget_row in
    select b.*, c.name as category_name, p.budget_alerts
    from public.budgets b
    join public.categories c on c.id = b.category_id
    join public.notification_preferences p on p.user_id = b.user_id
    where b.month = month_start
      and p.budget_alerts
      and b.amount > 0
      and (only_user is null or b.user_id = only_user)
  loop
    select coalesce(sum(t.amount), 0) into spent
    from public.transactions t
    where t.user_id = budget_row.user_id
      and t.category_id = budget_row.category_id
      and t.type = 'expense'
      and (t.occurred_at at time zone 'utc')::date between month_start and month_end;

    if spent > budget_row.amount then
      insert into public.notification_outbox (user_id, kind, title, body, dedupe_key)
      values (
        budget_row.user_id,
        'budget_exceeded',
        'Budget exceeded',
        budget_row.category_name || ' is over its monthly budget.',
        'budget_exceeded:' || budget_row.id::text || ':' || to_char(month_start, 'YYYY-MM')
      )
      on conflict (user_id, dedupe_key) do nothing;
      get diagnostics queued_now = row_count;
      queued := queued + queued_now;
    elsif spent / budget_row.amount >= 0.7 then
      insert into public.notification_outbox (user_id, kind, title, body, dedupe_key)
      values (
        budget_row.user_id,
        'budget_approaching',
        'Budget approaching limit',
        budget_row.category_name || ' has used most of its monthly budget.',
        'budget_approaching:' || budget_row.id::text || ':' || to_char(month_start, 'YYYY-MM')
      )
      on conflict (user_id, dedupe_key) do nothing;
      get diagnostics queued_now = row_count;
      queued := queued + queued_now;
    end if;
  end loop;

  for recurring_row in
    select r.*, p.recurring_reminders
    from public.recurring_transactions r
    join public.notification_preferences p on p.user_id = r.user_id
    where r.is_active
      and r.type = 'expense'
      and p.recurring_reminders
      and (r.next_run_at at time zone 'utc')::date <= ((as_of at time zone 'utc')::date + 2)
      and (r.next_run_at at time zone 'utc')::date >= (as_of at time zone 'utc')::date
      and (r.end_date is null or (r.next_run_at at time zone 'utc')::date <= r.end_date)
      and (only_user is null or r.user_id = only_user)
  loop
    insert into public.notification_outbox (user_id, kind, title, body, dedupe_key)
    values (
      recurring_row.user_id,
      'recurring_upcoming',
      'Upcoming recurring expense',
      recurring_row.title || ' is scheduled soon.',
      'recurring:' || recurring_row.id::text || ':' || ((recurring_row.next_run_at at time zone 'utc')::date)::text
    )
    on conflict (user_id, dedupe_key) do nothing;
    get diagnostics queued_now = row_count;
    queued := queued + queued_now;
  end loop;

  if extract(day from (as_of at time zone 'utc')) = 1 then
    for summary_row in
      select
        p.user_id,
        coalesce(sum(t.amount) filter (where t.type = 'income'), 0) as income,
        coalesce(sum(t.amount) filter (where t.type = 'expense'), 0) as expenses
      from public.notification_preferences p
      left join public.transactions t
        on t.user_id = p.user_id
       and (t.occurred_at at time zone 'utc')::date between (month_start - interval '1 month')::date
         and (month_start - interval '1 day')::date
      where p.monthly_summary
        and (only_user is null or p.user_id = only_user)
      group by p.user_id
    loop
      insert into public.notification_outbox (user_id, kind, title, body, dedupe_key)
      values (
        summary_row.user_id,
        'monthly_summary',
        'Monthly summary',
        'Last month: income ' || summary_row.income::text || ', expenses ' || summary_row.expenses::text || '.',
        'summary:' || summary_row.user_id::text || ':' || to_char(month_start - interval '1 month', 'YYYY-MM')
      )
      on conflict (user_id, dedupe_key) do nothing;
      get diagnostics queued_now = row_count;
      queued := queued + queued_now;
    end loop;
  end if;

  return queued;
end;
$$;

create or replace function public.enqueue_my_finance_notifications()
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  return public.enqueue_finance_notifications(timezone('utc', now()), auth.uid());
end;
$$;

create or replace function public.run_daily_finance_jobs()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.generate_due_recurring_transactions();
  perform public.enqueue_finance_notifications();
end;
$$;

do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid)
  from cron.job
  where jobname = 'moneymate-daily-finance';
  perform cron.schedule(
    'moneymate-daily-finance',
    '15 1 * * *',
    'select public.run_daily_finance_jobs()'
  );
exception
  when others then
    raise notice 'pg_cron schedule skipped: %', sqlerrm;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.notification_preferences enable row level security;
alter table public.push_tokens enable row level security;
alter table public.notification_outbox enable row level security;

drop policy if exists "Users can view own notification preferences" on public.notification_preferences;
create policy "Users can view own notification preferences"
  on public.notification_preferences for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own notification preferences" on public.notification_preferences;
create policy "Users can insert own notification preferences"
  on public.notification_preferences for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own notification preferences" on public.notification_preferences;
create policy "Users can update own notification preferences"
  on public.notification_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can view own push tokens" on public.push_tokens;
create policy "Users can view own push tokens"
  on public.push_tokens for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own push tokens" on public.push_tokens;
create policy "Users can insert own push tokens"
  on public.push_tokens for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own push tokens" on public.push_tokens;
create policy "Users can update own push tokens"
  on public.push_tokens for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own push tokens" on public.push_tokens;
create policy "Users can delete own push tokens"
  on public.push_tokens for delete
  using (auth.uid() = user_id);

drop policy if exists "Users can view own notifications" on public.notification_outbox;
create policy "Users can view own notifications"
  on public.notification_outbox for select
  using (auth.uid() = user_id);

drop policy if exists "Users can update own notifications" on public.notification_outbox;
create policy "Users can update own notifications"
  on public.notification_outbox for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.notification_preferences to authenticated;
grant select, insert, update, delete on public.push_tokens to authenticated;
grant select, update on public.notification_outbox to authenticated;
grant select, insert, update, delete on public.recurring_transactions to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.budgets to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.accounts to authenticated;
grant select, update on public.profiles to authenticated;
grant insert on public.profiles to authenticated;

grant execute on function public.generate_my_recurring_transactions() to authenticated;
grant execute on function public.enqueue_my_finance_notifications() to authenticated;

revoke all on function public.generate_due_recurring_transactions(timestamptz, uuid) from public, anon, authenticated;
revoke all on function public.enqueue_finance_notifications(timestamptz, uuid) from public, anon, authenticated;
revoke all on function public.run_daily_finance_jobs() from public, anon, authenticated;
revoke all on function public.handle_new_profile_preferences() from public, anon, authenticated;

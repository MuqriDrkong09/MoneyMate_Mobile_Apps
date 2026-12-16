-- Align schema with the MoneyMate app and tighten database validation.
-- Existing tables, FKs, indexes, updated_at triggers, and RLS stay in place.

-- ---------------------------------------------------------------------------
-- Categories: timestamps + icon/color checks
-- ---------------------------------------------------------------------------
alter table public.categories
  add column if not exists updated_at timestamptz not null default timezone('utc', now());

alter table public.categories
  drop constraint if exists categories_name_not_blank;

alter table public.categories
  add constraint categories_name_not_blank
  check (length(trim(name)) > 0);

drop trigger if exists categories_set_updated_at on public.categories;
create trigger categories_set_updated_at
before update on public.categories
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Transactions: required title, owned category, owned account
-- ---------------------------------------------------------------------------
update public.transactions
set title = coalesce(nullif(trim(title), ''), nullif(trim(note), ''), 'Transaction')
where title is null
   or length(trim(title)) = 0;

alter table public.transactions
  alter column title set not null;

alter table public.transactions
  drop constraint if exists transactions_title_not_blank;

alter table public.transactions
  add constraint transactions_title_not_blank
  check (length(trim(title)) > 0);

alter table public.transactions
  drop constraint if exists transactions_payment_method_check;

alter table public.transactions
  drop constraint if exists transactions_payment_method_known;

alter table public.transactions
  add constraint transactions_payment_method_known
  check (
    payment_method is null
    or payment_method in ('cash', 'card', 'bank_transfer', 'ewallet', 'other')
  );

create index if not exists transactions_user_category_idx
  on public.transactions (user_id, category_id);

-- Category (when set) must belong to the same user and match the transaction type.
create or replace function public.enforce_transaction_ownership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  category_owner uuid;
  category_type text;
  account_owner uuid;
begin
  select user_id into account_owner
  from public.accounts
  where id = new.account_id;

  if account_owner is null or account_owner <> new.user_id then
    raise exception 'Account does not belong to this user'
      using errcode = '42501';
  end if;

  if new.category_id is not null then
    select user_id, type into category_owner, category_type
    from public.categories
    where id = new.category_id;

    if category_owner is null or category_owner <> new.user_id then
      raise exception 'Category does not belong to this user'
        using errcode = '42501';
    end if;

    if new.type in ('income', 'expense') and category_type <> new.type then
      raise exception 'Category type does not match transaction type'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists transactions_enforce_ownership on public.transactions;
create trigger transactions_enforce_ownership
before insert or update on public.transactions
for each row execute function public.enforce_transaction_ownership();

-- ---------------------------------------------------------------------------
-- Budgets: expense categories only, owned by the same user
-- ---------------------------------------------------------------------------
create or replace function public.enforce_budget_ownership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  category_owner uuid;
  category_type text;
begin
  select user_id, type into category_owner, category_type
  from public.categories
  where id = new.category_id;

  if category_owner is null or category_owner <> new.user_id then
    raise exception 'Category does not belong to this user'
      using errcode = '42501';
  end if;

  if category_type <> 'expense' then
    raise exception 'Budgets can only be assigned to expense categories'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists budgets_enforce_ownership on public.budgets;
create trigger budgets_enforce_ownership
before insert or update on public.budgets
for each row execute function public.enforce_budget_ownership();

-- ---------------------------------------------------------------------------
-- Recurring transactions: owned account + category
-- ---------------------------------------------------------------------------
create or replace function public.enforce_recurring_ownership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  category_owner uuid;
  category_type text;
  account_owner uuid;
begin
  select user_id into account_owner
  from public.accounts
  where id = new.account_id;

  if account_owner is null or account_owner <> new.user_id then
    raise exception 'Account does not belong to this user'
      using errcode = '42501';
  end if;

  if new.category_id is not null then
    select user_id, type into category_owner, category_type
    from public.categories
    where id = new.category_id;

    if category_owner is null or category_owner <> new.user_id then
      raise exception 'Category does not belong to this user'
        using errcode = '42501';
    end if;

    if new.type in ('income', 'expense') and category_type <> new.type then
      raise exception 'Category type does not match transaction type'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists recurring_transactions_enforce_ownership on public.recurring_transactions;
create trigger recurring_transactions_enforce_ownership
before insert or update on public.recurring_transactions
for each row execute function public.enforce_recurring_ownership();

-- ---------------------------------------------------------------------------
-- Profiles: insert policy for bootstrap fallback (id must be the caller)
-- ---------------------------------------------------------------------------
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- Default categories used by the app (also applied to existing users)
-- ---------------------------------------------------------------------------
create or replace function public.seed_default_categories(target_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.categories (user_id, name, type, icon, color, is_system)
  values
    (target_user, 'Salary', 'income', 'briefcase-outline', '#16A34A', true),
    (target_user, 'Freelance', 'income', 'cash-plus', '#0D9488', true),
    (target_user, 'Food', 'expense', 'food-outline', '#DC2626', true),
    (target_user, 'Groceries', 'expense', 'cart-outline', '#059669', true),
    (target_user, 'Transport', 'expense', 'bus', '#D97706', true),
    (target_user, 'Housing', 'expense', 'home-city-outline', '#2563EB', true),
    (target_user, 'Shopping', 'expense', 'shopping-outline', '#7C3AED', true),
    (target_user, 'Utilities', 'expense', 'flash-outline', '#EA580C', true),
    (target_user, 'Entertainment', 'expense', 'play-circle-outline', '#DB2777', true),
    (target_user, 'Other', 'expense', 'dots-horizontal', '#64748B', true)
  on conflict (user_id, name, type) do nothing;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, currency)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'currency', 'MYR')
  )
  on conflict (id) do nothing;

  insert into public.accounts (user_id, name, type, balance, currency)
  select new.id, 'Cash', 'cash', 0, 'MYR'
  where not exists (
    select 1 from public.accounts where user_id = new.id and name = 'Cash'
  );

  perform public.seed_default_categories(new.id);
  return new;
end;
$$;

-- Backfill categories for users created before this migration.
do $$
declare
  existing_user uuid;
begin
  for existing_user in select id from auth.users loop
    perform public.seed_default_categories(existing_user);
  end loop;
end;
$$;

revoke all on function public.seed_default_categories(uuid) from public, anon, authenticated;
revoke all on function public.enforce_transaction_ownership() from public, anon, authenticated;
revoke all on function public.enforce_budget_ownership() from public, anon, authenticated;
revoke all on function public.enforce_recurring_ownership() from public, anon, authenticated;

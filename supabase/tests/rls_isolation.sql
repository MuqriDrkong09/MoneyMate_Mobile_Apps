-- Proves one authenticated user cannot read or mutate another user's records.
-- Run against a database that has applied the migrations and seed.sql
-- (users dev.a@moneymate.local and dev.b@moneymate.local).
--
-- Usage (local stack):
--   psql "$DATABASE_URL" -f supabase/tests/rls_isolation.sql

begin;

do $$
declare
  user_a uuid;
  user_b uuid;
  visible_transactions int;
  visible_budgets int;
  visible_categories int;
  visible_profiles int;
  foreign_tx uuid;
  foreign_budget uuid;
begin
  select id into user_a from auth.users where email = 'dev.a@moneymate.local';
  select id into user_b from auth.users where email = 'dev.b@moneymate.local';

  if user_a is null or user_b is null then
    raise exception 'Seed users are missing. Create dev.a and dev.b, then run supabase/seed.sql.';
  end if;

  select id into foreign_tx
  from public.transactions
  where user_id = user_b
  limit 1;

  select id into foreign_budget
  from public.budgets
  where user_id = user_b
  limit 1;

  if foreign_tx is null or foreign_budget is null then
    raise exception 'Seed data for user B is missing. Run supabase/seed.sql.';
  end if;

  perform set_config('request.jwt.claim.sub', user_a::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;

  select count(*) into visible_transactions from public.transactions;
  select count(*) into visible_budgets from public.budgets;
  select count(*) into visible_categories from public.categories;
  select count(*) into visible_profiles from public.profiles;

  if visible_transactions = 0 then
    raise exception 'RLS hid user A transactions unexpectedly.';
  end if;

  if exists (select 1 from public.transactions where user_id = user_b) then
    raise exception 'RLS leak: user A can read user B transactions.';
  end if;

  if exists (select 1 from public.budgets where user_id = user_b) then
    raise exception 'RLS leak: user A can read user B budgets.';
  end if;

  if exists (select 1 from public.categories where user_id = user_b) then
    raise exception 'RLS leak: user A can read user B categories.';
  end if;

  if exists (select 1 from public.profiles where id = user_b) then
    raise exception 'RLS leak: user A can read user B profile.';
  end if;

  if exists (select 1 from public.recurring_transactions where user_id = user_b) then
    raise exception 'RLS leak: user A can read user B recurring transactions.';
  end if;

  begin
    insert into public.transactions (
      user_id, account_id, category_id, type, amount, title, occurred_at
    )
    select user_b, account_id, category_id, type, amount, 'Stolen insert', occurred_at
    from public.transactions
    where id = foreign_tx;
    raise exception 'RLS leak: user A inserted a transaction as user B.';
  exception
    when insufficient_privilege or check_violation then
      null;
  end;

  update public.transactions
  set title = 'Tampered'
  where id = foreign_tx;

  if found then
    raise exception 'RLS leak: user A updated user B transaction.';
  end if;

  delete from public.budgets where id = foreign_budget;

  if found then
    raise exception 'RLS leak: user A deleted user B budget.';
  end if;

  raise notice 'RLS isolation passed for user A (tx=%, budgets=%, categories=%, profiles=%).',
    visible_transactions, visible_budgets, visible_categories, visible_profiles;
end;
$$;

rollback;

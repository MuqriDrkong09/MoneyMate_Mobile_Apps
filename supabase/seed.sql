-- Development seed data.
-- Requires two Auth users created first (Authentication → Users, or the SQL below
-- against a local Supabase stack). Service role is used only by this script —
-- never by the mobile app.
--
-- After creating the users, set their emails below and run:
--   supabase db reset
-- or paste into the SQL editor while connected as postgres.

do $$
declare
  user_a uuid;
  user_b uuid;
  month_start date := date_trunc('month', timezone('utc', now()))::date;
  prev_month date := (date_trunc('month', timezone('utc', now())) - interval '1 month')::date;
  cat_salary_a uuid;
  cat_freelance_a uuid;
  cat_food_a uuid;
  cat_groceries_a uuid;
  cat_transport_a uuid;
  cat_housing_a uuid;
  cat_shopping_a uuid;
  cat_utilities_a uuid;
  cat_entertainment_a uuid;
  cat_salary_b uuid;
  cat_food_b uuid;
  account_a uuid;
  account_b uuid;
begin
  select id into user_a from auth.users where email = 'dev.a@moneymate.local';
  select id into user_b from auth.users where email = 'dev.b@moneymate.local';

  if user_a is null or user_b is null then
    raise notice 'Seed skipped: create auth users dev.a@moneymate.local and dev.b@moneymate.local first.';
    return;
  end if;

  perform public.seed_default_categories(user_a);
  perform public.seed_default_categories(user_b);

  select id into account_a from public.accounts where user_id = user_a and name = 'Cash' limit 1;
  select id into account_b from public.accounts where user_id = user_b and name = 'Cash' limit 1;

  select id into cat_salary_a from public.categories where user_id = user_a and name = 'Salary' and type = 'income';
  select id into cat_freelance_a from public.categories where user_id = user_a and name = 'Freelance' and type = 'income';
  select id into cat_food_a from public.categories where user_id = user_a and name = 'Food' and type = 'expense';
  select id into cat_groceries_a from public.categories where user_id = user_a and name = 'Groceries' and type = 'expense';
  select id into cat_transport_a from public.categories where user_id = user_a and name = 'Transport' and type = 'expense';
  select id into cat_housing_a from public.categories where user_id = user_a and name = 'Housing' and type = 'expense';
  select id into cat_shopping_a from public.categories where user_id = user_a and name = 'Shopping' and type = 'expense';
  select id into cat_utilities_a from public.categories where user_id = user_a and name = 'Utilities' and type = 'expense';
  select id into cat_entertainment_a from public.categories where user_id = user_a and name = 'Entertainment' and type = 'expense';
  select id into cat_salary_b from public.categories where user_id = user_b and name = 'Salary' and type = 'income';
  select id into cat_food_b from public.categories where user_id = user_b and name = 'Food' and type = 'expense';

  insert into public.transactions (
    user_id, account_id, category_id, type, amount, title, description, payment_method, occurred_at
  )
  values
    (user_a, account_a, cat_salary_a, 'income', 5200, 'Payroll Deposit', 'Monthly salary', 'bank_transfer', (month_start + 1) + time '12:00'),
    (user_a, account_a, cat_freelance_a, 'income', 850, 'Freelance Invoice', 'Design project', 'bank_transfer', (month_start + 5) + time '12:00'),
    (user_a, account_a, cat_groceries_a, 'expense', 86.40, 'Grocery Mart', null, 'ewallet', month_start + time '12:00'),
    (user_a, account_a, cat_food_a, 'expense', 14.20, 'Coffee House', 'Morning coffee', 'card', month_start + time '12:00'),
    (user_a, account_a, cat_transport_a, 'expense', 12.50, 'City Transit', null, 'ewallet', (month_start + 2) + time '12:00'),
    (user_a, account_a, cat_transport_a, 'expense', 95, 'Petrol station', null, 'card', (month_start + 3) + time '12:00'),
    (user_a, account_a, cat_utilities_a, 'expense', 98.75, 'Electric Bill', 'Current cycle', 'bank_transfer', (month_start + 4) + time '12:00'),
    (user_a, account_a, cat_housing_a, 'expense', 1450, 'Monthly rent', null, 'bank_transfer', (month_start + 6) + time '12:00'),
    (user_a, account_a, cat_shopping_a, 'expense', 129.90, 'Weekend shopping', null, 'card', (month_start + 7) + time '12:00'),
    (user_a, account_a, cat_entertainment_a, 'expense', 29.90, 'Streaming', 'Subscription', 'card', (month_start + 8) + time '12:00'),
    (user_a, account_a, cat_salary_a, 'income', 5200, 'Payroll Deposit', 'Previous month', 'bank_transfer', (prev_month + 1) + time '12:00'),
    (user_a, account_a, cat_housing_a, 'expense', 1450, 'Monthly rent', 'Previous month', 'bank_transfer', (prev_month + 6) + time '12:00'),
    -- User B's private records. RLS must hide these from user A.
    (user_b, account_b, cat_salary_b, 'income', 3100, 'User B salary', 'Must stay private', 'bank_transfer', (month_start + 1) + time '12:00'),
    (user_b, account_b, cat_food_b, 'expense', 42, 'User B lunch', 'Must stay private', 'cash', (month_start + 2) + time '12:00');

  insert into public.budgets (user_id, category_id, amount, month)
  values
    (user_a, cat_groceries_a, 600, month_start),
    (user_a, cat_transport_a, 250, month_start),
    (user_a, cat_housing_a, 1600, month_start),
    (user_a, cat_shopping_a, 300, month_start),
    (user_a, cat_entertainment_a, 200, month_start),
    (user_a, cat_groceries_a, 550, prev_month),
    (user_a, cat_food_a, 500, prev_month),
    (user_b, cat_food_b, 180, month_start)
  on conflict (user_id, category_id, month) do nothing;

  insert into public.recurring_transactions (
    user_id, account_id, category_id, type, amount, note, frequency, next_run_at, is_active
  )
  values (
    user_a,
    account_a,
    cat_entertainment_a,
    'expense',
    29.90,
    'Streaming subscription',
    'monthly',
    (month_start + interval '1 month') + time '08:00',
    true
  );
end;
$$;

-- Strengthen budgets month uniqueness helpers.
-- month remains a date (first of month by convention); app uses YYYY-MM keys.

alter table public.budgets
  drop constraint if exists budgets_month_first_day;

alter table public.budgets
  add constraint budgets_month_first_day
  check (date_trunc('month', month)::date = month);

create index if not exists budgets_user_month_idx
  on public.budgets (user_id, month);

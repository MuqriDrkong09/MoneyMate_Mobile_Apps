-- MoneyMate: release security hardening (defense in depth).
--
-- Row Level Security already denies every table to unauthenticated callers
-- because each policy compares auth.uid() with the row owner. This migration
-- additionally removes the table and function privileges that Supabase grants
-- to the `anon` role by default, so an unauthenticated request is rejected
-- before RLS is even evaluated.
--
-- The mobile app only talks to these tables as a signed-in user (the
-- `authenticated` role); sign-in and sign-up go through the Auth API, so no
-- app flow depends on `anon` access to public tables.
--
-- Safe to re-run.

revoke all on public.profiles from anon;
revoke all on public.accounts from anon;
revoke all on public.categories from anon;
revoke all on public.transactions from anon;
revoke all on public.budgets from anon;
revoke all on public.recurring_transactions from anon;
revoke all on public.notification_preferences from anon;
revoke all on public.push_tokens from anon;
revoke all on public.notification_outbox from anon;

-- The two client-callable RPCs already reject auth.uid() IS NULL; also stop
-- anonymous callers from reaching them.
revoke execute on function public.generate_my_recurring_transactions() from public, anon;
revoke execute on function public.enqueue_my_finance_notifications() from public, anon;
grant execute on function public.generate_my_recurring_transactions() to authenticated;
grant execute on function public.enqueue_my_finance_notifications() to authenticated;

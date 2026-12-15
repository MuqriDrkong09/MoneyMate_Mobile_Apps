-- Add title, description, and payment_method to transactions.
-- Keep occurred_at as the canonical transaction timestamp (form field: transaction_date).

alter table public.transactions
  add column if not exists title text,
  add column if not exists description text,
  add column if not exists payment_method text
    check (
      payment_method is null
      or payment_method in ('cash', 'card', 'bank_transfer', 'ewallet', 'other')
    );

-- Backfill title from legacy note values.
update public.transactions
set title = note
where title is null
  and note is not null
  and length(trim(note)) > 0;

create index if not exists transactions_user_occurred_at_idx
  on public.transactions (user_id, occurred_at desc);

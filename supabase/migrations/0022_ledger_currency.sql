-- The ledger's own currency, kept on the account so every device opens the
-- ledger in the currency last chosen (localStorage alone resets per browser,
-- and iOS Safari clears it after a week without a visit).
-- Null means "not chosen yet": the app falls back to the display currency.
alter table public.user_settings
  add column if not exists ledger_currency text;

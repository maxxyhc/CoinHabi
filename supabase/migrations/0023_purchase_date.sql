-- Purchases are logged by a trigger that always stamps today. Let the owner move
-- a purchase to the day it really happened; nothing else in the log is editable.
grant update (transaction_date) on public.investment_transactions to authenticated;

drop policy if exists "Users can date own purchases" on public.investment_transactions;
create policy "Users can date own purchases"
on public.investment_transactions
for update
to authenticated
using (auth.uid() = user_id and transaction_type = 'buy')
with check (auth.uid() = user_id and transaction_type = 'buy');

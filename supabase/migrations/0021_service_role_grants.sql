-- Newer Supabase projects no longer grant API roles on tables created in the SQL
-- Editor, so the Apple Pay shortcut route (service role) was refused with
-- "permission denied for table shortcut_tokens". Grant exactly what it uses.
grant select, update on public.shortcut_tokens to service_role;
grant insert on public.cashflow_transactions to service_role;

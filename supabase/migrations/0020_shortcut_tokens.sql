-- Personal key that lets an iOS Shortcut (Wallet "on tap" automation) post an
-- Apple Pay expense without a browser session. One key per user; only the
-- SHA-256 hash is stored, so a leaked table row cannot be replayed.
-- The browser writes its own row; /api/shortcuts/expense looks keys up with the
-- service role.
create table if not exists public.shortcut_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token_hash text not null unique,
  -- Shortcuts hands over the amount as a display string; a bare "$" is read in
  -- this currency.
  currency text not null default 'TWD',
  -- The payment's calendar date is taken in the user's zone, not the server's.
  time_zone text not null default 'Asia/Taipei',
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

alter table public.shortcut_tokens enable row level security;

revoke all on public.shortcut_tokens from anon;
revoke all on public.shortcut_tokens from authenticated;
grant select, insert, update, delete on public.shortcut_tokens to authenticated;

drop policy if exists "Users manage own shortcut token" on public.shortcut_tokens;
create policy "Users manage own shortcut token"
on public.shortcut_tokens
for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

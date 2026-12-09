-- Neurokey subscriptions. Run once in Supabase > SQL Editor.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free',            -- free | fm | fy
  status text,                                  -- Lemon Squeezy status
  ls_subscription_id text,
  renews_at timestamptz,
  ends_at timestamptz,
  portal_url text,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
drop policy if exists "read own subscription" on public.subscriptions;
create policy "read own subscription" on public.subscriptions
  for select to authenticated using (auth.uid() = user_id);
-- No insert/update/delete policies: only the webhook (service role) can write.

-- Run once in the Supabase SQL editor.

create table if not exists public.creatures (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 40),
  msg         text not null default '' check (char_length(msg) <= 140),
  author      text not null default '' check (char_length(author) <= 40),
  img         text not null check (char_length(img) <= 200000),
  hidden      boolean not null default false,  -- set true to remove a creature from the board
  created_at  timestamptz not null default now()
);

create index if not exists creatures_created_at_idx on public.creatures (created_at desc);

-- Row level security on, with no policies: the public anon key can't read or write.
-- Only the server (service-role key in /api) can.
alter table public.creatures enable row level security;

-- The server (service_role) needs table access; new projects may not grant it automatically.
grant select, insert, update on public.creatures to service_role;

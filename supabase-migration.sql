-- Signatures table
create table public.signatures (
  id bigint generated always as identity primary key,
  num int not null,
  name text default 'Anonymous',
  city text not null,
  country text not null,
  created_at timestamptz default now()
);

-- Stats table (key/value for counters)
create table public.stats (
  key text primary key,
  value text not null default '0'
);

-- Seed download counter
insert into public.stats (key, value) values ('downloads', '0');

-- RLS: signatures readable by everyone, insertable by anon
alter table public.signatures enable row level security;

create policy "Anyone can read signatures"
  on public.signatures for select
  using (true);

create policy "Anyone can insert a signature"
  on public.signatures for insert
  with check (true);

-- RLS: stats readable by everyone
alter table public.stats enable row level security;

create policy "Anyone can read stats"
  on public.stats for select
  using (true);

-- RPC to increment downloads atomically
create or replace function public.increment_downloads()
returns void
language sql
security definer
as $$
  update public.stats
  set value = (value::int + 1)::text
  where key = 'downloads';
$$;

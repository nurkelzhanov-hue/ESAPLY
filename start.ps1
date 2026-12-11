-- MY WAQIT: jeńil shıǵın-daramat esabı
-- Qoyıw ornı: supabase/migrations/0002_simple_finance.sql
-- Eger aldınǵı migraciyada (0001) `users` yamasa basqa tablitsalar bar bolsa,
-- tómendegi buyrıqlar olardı buzbaydı (if not exists).

create extension if not exists pgcrypto;

-- Paydalanıwshılar
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  telegram_id bigint not null unique,
  language text not null default 'kaa',
  currency text not null default 'UZS',
  created_at timestamptz not null default now()
);

-- Kirim hám shıǵınlar
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  category text not null check (category in (
    'salary',      -- ayliq
    'other_income',-- basqa daramat
    'daily',       -- kúndelikli shıǵınlar
    'home',        -- úy shıǵınları
    'credit',      -- kredit tólemi
    'events',      -- toy, mereke, shaqırıqlar
    'other'        -- basqa
  )),
  amount numeric(14, 2) not null check (amount > 0),
  note text,
  occurred_on date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists transactions_user_date_idx
  on public.transactions (user_id, occurred_on desc);

-- Sazlamalar: jıynaw hám kredit
create table if not exists public.settings (
  user_id uuid primary key references public.users(id) on delete cascade,
  savings_percent numeric(5, 2) not null default 10
    check (savings_percent >= 0 and savings_percent <= 100),
  monthly_credit numeric(14, 2) not null default 0
    check (monthly_credit >= 0),
  updated_at timestamptz not null default now()
);

-- Qáwipsizlik: RLS qosıladı, anon hám authenticated rollerge ruxsat joq.
-- Maǵlıwmatlarǵa tek backend (service role) kiredi.
alter table public.users enable row level security;
alter table public.transactions enable row level security;
alter table public.settings enable row level security;

revoke all on public.users from anon, authenticated;
revoke all on public.transactions from anon, authenticated;
revoke all on public.settings from anon, authenticated;

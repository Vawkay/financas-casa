-- Assinaturas + vínculo fatura -> cartão.
-- Só ADIÇÕES e dois UPDATEs de dados (preenchimento do vínculo e arquivar o
-- Santander). Idempotente: pode rodar de novo sem duplicar nada.
-- Revise antes de aplicar; o schema TypeScript já está em src/db/schema.ts.

begin;

-- 1) Tabela de assinaturas -------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_type where typname = 'subscription_cycle') then
    create type public.subscription_cycle as enum ('MONTHLY', 'YEARLY');
  end if;
end $$;

create table if not exists public.subscription (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null,
  name          text not null,
  amount        numeric(14,2) not null,
  cycle         public.subscription_cycle not null default 'MONTHLY',
  billing_day   integer,
  billing_month integer,
  account_id    uuid not null references public.account(id) on delete restrict,
  ends_on       date,
  notes         text,
  created_at    timestamptz not null default now()
);

create index if not exists subscription_user_idx on public.subscription (user_id);
create index if not exists subscription_account_idx on public.subscription (account_id);

-- 2) Vínculo fatura (conta do mês) -> cartão -------------------------------

alter table public.monthly_bill_status
  add column if not exists account_id uuid
  references public.account(id) on delete set null;

-- 3) RLS da tabela nova (mesmo padrão de src/db/rls.sql) -------------------

alter table public.subscription enable row level security;

drop policy if exists subscription_select on public.subscription;
create policy subscription_select on public.subscription
  for select using (auth.uid() = user_id);

drop policy if exists subscription_insert on public.subscription;
create policy subscription_insert on public.subscription
  for insert with check (auth.uid() = user_id);

drop policy if exists subscription_update on public.subscription;
create policy subscription_update on public.subscription
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists subscription_delete on public.subscription;
create policy subscription_delete on public.subscription
  for delete using (auth.uid() = user_id);

-- 4) Preenchimento único do vínculo nas faturas já existentes --------------
-- Só toca linhas sem vínculo. "Santander Limite" NÃO é fatura de cartão.

update public.monthly_bill_status m
set account_id = a.id
from public.account a
where m.account_id is null
  and a.user_id = m.user_id
  and (
    (lower(m.name) = 'fatura mercado pago' and a.name = 'Cartão Mercado Pago') or
    (lower(m.name) = 'fatura pan'          and a.name = 'Cartão Pan') or
    (lower(m.name) in ('fatura santander', 'santander cartão')
                                           and a.name = 'Cartão Santander')
  );

-- 5) Cartão Santander cancelado: arquivar -----------------------------------

update public.account
set archived = true
where name = 'Cartão Santander' and archived = false;

commit;

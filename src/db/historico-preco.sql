-- Histórico de preço das assinaturas.
-- Só ADIÇÕES: uma tabela nova, índices e RLS. Não altera nem apaga dado
-- existente. Idempotente: pode rodar de novo.
-- subscription.amount continua sendo o valor inicial; cada linha desta tabela
-- vale a partir do mês valid_from (YYYY-MM).

begin;

create table if not exists public.subscription_price (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null,
  subscription_id uuid not null
                  references public.subscription(id) on delete cascade,
  valid_from      varchar(7) not null,
  amount          numeric(14,2) not null,
  created_at      timestamptz not null default now()
);

create index if not exists subscription_price_user_idx
  on public.subscription_price (user_id);
create unique index if not exists subscription_price_unique_idx
  on public.subscription_price (subscription_id, valid_from);

-- RLS (mesmo padrão de src/db/rls.sql)

alter table public.subscription_price enable row level security;

drop policy if exists subscription_price_select on public.subscription_price;
create policy subscription_price_select on public.subscription_price
  for select using (auth.uid() = user_id);

drop policy if exists subscription_price_insert on public.subscription_price;
create policy subscription_price_insert on public.subscription_price
  for insert with check (auth.uid() = user_id);

drop policy if exists subscription_price_update on public.subscription_price;
create policy subscription_price_update on public.subscription_price
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists subscription_price_delete on public.subscription_price;
create policy subscription_price_delete on public.subscription_price
  for delete using (auth.uid() = user_id);

commit;

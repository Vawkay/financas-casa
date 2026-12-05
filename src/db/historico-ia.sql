-- Histórico das alterações feitas pela IA (MCP).
-- Só ADIÇÕES: uma tabela nova, índice e RLS. Não altera nem apaga dado
-- existente. Idempotente: pode rodar de novo.
-- Quem grava e desfaz é o app, pela conexão direta. Pela Data API só dá para
-- ler as próprias linhas (login comum); token OAuth não acessa nada.

begin;

create table if not exists public.ai_change (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null,
  tool       text not null,          -- qual ferramenta a IA usou
  target_id  uuid not null,          -- o que foi alterado
  summary    text not null,          -- título mostrado na tela
  before     jsonb,                  -- como era (nulo se foi criação)
  after      jsonb not null,         -- como ficou
  created_at timestamptz not null default now(),
  undone_at  timestamptz             -- quando o usuário desfez
);

create index if not exists ai_change_user_idx
  on public.ai_change (user_id, created_at desc);

alter table public.ai_change enable row level security;

drop policy if exists ai_change_select on public.ai_change;
create policy ai_change_select on public.ai_change
  for select using (auth.uid() = user_id);

-- Mesmo bloqueio de src/db/mcp.sql.
drop policy if exists bloqueia_token_oauth on public.ai_change;
create policy bloqueia_token_oauth on public.ai_change
  as restrictive for all to authenticated
  using ((auth.jwt() ->> 'client_id') is null)
  with check ((auth.jwt() ->> 'client_id') is null);

commit;

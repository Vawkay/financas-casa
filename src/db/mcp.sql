-- Conexão com IA via MCP: bloqueia o acesso direto de tokens OAuth ao banco.
--
-- O token entregue ao Claude é um token de usuário do Supabase. Sem isto, ele
-- poderia ler e GRAVAR pela Data API/Storage com as permissões do usuário.
-- Tokens OAuth têm a claim client_id; os de login comum não têm. O app e o MCP
-- consultam pela conexão direta (Drizzle), que não passa por estas políticas.
--
-- Rode depois de rls.sql. Idempotente. Tabela NOVA em public precisa rodar de novo.

begin;

do $$
declare
  t record;
begin
  for t in
    select schemaname, tablename from pg_tables where schemaname = 'public'
    union all
    select 'storage', 'objects' where to_regclass('storage.objects') is not null
  loop
    if t.schemaname = 'public' then
      execute format('alter table public.%I enable row level security', t.tablename);
    end if;
    execute format('drop policy if exists bloqueia_token_oauth on %I.%I',
                   t.schemaname, t.tablename);
    execute format(
      'create policy bloqueia_token_oauth on %I.%I as restrictive
         for all to authenticated
         using ((auth.jwt() ->> ''client_id'') is null)
         with check ((auth.jwt() ->> ''client_id'') is null)',
      t.schemaname, t.tablename);
  end loop;
end $$;

commit;

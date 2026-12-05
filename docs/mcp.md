# Conexão com IA via MCP

O app expõe um servidor MCP em `/api/mcp`. O login é OAuth 2.1
pelo Supabase Auth; a aprovação acontece em `/oauth/consent`.

Consultas: `resumo_do_mes`, `contas_do_mes`, `assinaturas`, `dividas`, `transacoes`,
`categorias`. Chave PIX, observações e senha de PDF não são expostas.

Alterações (um item por vez, nada é apagado): `mudar_situacao_conta`,
`ajustar_valor_conta`, `adicionar_conta`, `criar_assinatura`, `encerrar_assinatura`,
`reajustar_assinatura`, `mudar_categoria_transacao`. Cada uma é registrada em
`ai_change` (SQL em `src/db/historico-ia.sql`) e pode ser desfeita na tela
**Histórico da IA**. No Claude, mantenha essas ferramentas pedindo aprovação.

## Configuração (uma vez, nesta ordem)

1. **Banco:** rodar `src/db/mcp.sql` no SQL Editor do Supabase. Ele impede que o token
   entregue à IA acesse o banco direto. Fazer antes de cadastrar o cliente.
2. **Supabase → Authentication → URL Configuration:** conferir que o *Site URL* é o
   endereço de produção do app.
3. **Supabase → Authentication → OAuth Server:** ativar o *OAuth 2.1 server*, definir o
   *Authorization Path* como `/oauth/consent` e deixar o registro dinâmico **desligado**.
4. **Supabase → Authentication → OAuth Apps:** criar um app *Confidential* com o redirect
   `https://claude.ai/api/mcp/auth_callback`. Em *Token Endpoint Auth Method*, escolher
   `client_secret_post` (com o padrão `client_secret_basic` a conexão falha na troca
   do token). Guardar o Client ID e o Client Secret.
5. **Vercel → Environment Variables:** `MCP_OAUTH_CLIENT_ID` com o Client ID, e conferir
   que `ALLOWED_EMAILS` está preenchida. Publicar o app.
6. **Claude → Conectores → Adicionar conector personalizado:** URL
   `https://<app>/api/mcp`, e em opções avançadas o Client ID e o Client Secret.
7. Ao conectar, entrar no app (o link mágico precisa abrir no mesmo navegador) e aprovar.

## Cuidados

- **Tabela nova** em `public`: rodar `src/db/mcp.sql` de novo.
- Para cortar o acesso: apagar o OAuth App no Supabase ou limpar `MCP_OAUTH_CLIENT_ID`.
- A política do banco não cobre a API do próprio Supabase Auth.
- O OAuth Server do Supabase está em beta.

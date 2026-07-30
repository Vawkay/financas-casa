# Memória do projeto para IA

Esta pasta guarda o contexto de negócio e de decisões do projeto que não está no
código nem no histórico do git — coisas que uma IA (ou uma pessoa nova no projeto)
precisaria saber antes de trabalhar aqui: objetivo do app, quem é o usuário,
decisões de modelagem e formatos de dados externos (ex: extrato bancário).

Diferente da memória automática do Claude Code (que fica fora do repo, em
`~/.claude/projects/.../memory/`, presa a uma máquina), o conteúdo aqui é
**versionado no git** — qualquer sessão de IA, em qualquer máquina, lê o mesmo
contexto.

## Arquivos

- [`projeto.md`](./projeto.md) — objetivo do app, stack e faseamento.
- [`perfil-felipe.md`](./perfil-felipe.md) — quem é o usuário e contexto financeiro relevante.
- [`supabase-api-keys.md`](./supabase-api-keys.md) — convenção de chaves do Supabase usada aqui.
- [`extrato-mercado-pago.md`](./extrato-mercado-pago.md) — formato do extrato do MP e regras de classificação (Fase 2).

## Regras

- **Nunca colocar segredo aqui** (senha, token, chave secreta, connection string). Isso é
  contexto de negócio, não credencial — credenciais ficam só em `.env.local` (fora do git)
  e nas env vars da Vercel/Supabase.
- Igual à memória automática: são observações datadas, não estado vivo. Se um arquivo citar
  comportamento de código, verifique contra o código atual antes de confiar cegamente.
- Ao decidir algo novo relevante (modelagem, formato externo, convenção), atualize o arquivo
  correspondente em vez de deixar a decisão só na conversa.

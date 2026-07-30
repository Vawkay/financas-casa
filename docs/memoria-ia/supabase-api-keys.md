# Convenção: chaves de API do Supabase

O Supabase migrou (2025) para um novo par de chaves: **Publishable** (`sb_publishable_...`)
e **Secret** (`sb_secret_...`), substituindo as legadas `anon`/`service_role` (JWT).
Projetos criados depois da migração não têm mais as chaves legadas.

A publishable key é drop-in da `anon` — `@supabase/ssr` (`createBrowserClient`/
`createServerClient`) funciona só trocando o valor da env var.

Neste projeto a env var chama-se `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (não
`..._ANON_KEY`). Encontra-se em Project Settings → API Keys → aba "Publishable and secret
API keys" no dashboard do Supabase.

A **Secret key não é usada** neste app — tudo passa por sessão do usuário autenticado +
Row Level Security (RLS), inclusive nas chamadas server-side.

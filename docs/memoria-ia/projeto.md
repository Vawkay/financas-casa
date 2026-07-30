# Projeto: Finanças da Casa

Web app pessoal que substitui a `Planilha de Contas da Casa.xlsx` (~3,5 anos de uso, uma
aba por mês). Objetivo: colocar o Felipe de volta nos trilhos a partir de jul/2026, depois
de um mês (jun/2026) de mudança, empréstimos tomados e contas atrasadas.

**Stack:** Next.js (App Router, TypeScript) na Vercel + Supabase (Postgres + Auth + Storage)
+ Drizzle ORM + Tailwind/shadcn. Custo R$0. Categorização de transações importadas é híbrida
(regras determinísticas + IA no que sobra). Usuário principal: felipe.vkw@hotmail.com
(ver [`perfil-felipe.md`](./perfil-felipe.md)).

## As 3 dores que o modelo de dados resolve

1. **Gasto variável não preenchido** na planilha → no app entra automático pela importação
   do extrato (Fase 2), em vez de digitação manual.
2. **Pagamento de fatura de cartão** não deve virar despesa nova → é modelado como
   `TRANSFER` entre conta e cartão.
3. **Empréstimos/acordos** ficavam soltos → entidade `debt` dedicada, com Pago/Total/Falta.

## Fluxo de dinheiro real do usuário

Recebe da ABI via Wise e da Klarz via PicPay Empresas → transfere tudo para o **Mercado
Pago** (banco principal, onde de fato gasta). Nubank e Santander não são usados no dia a
dia — só têm dívidas/cartão a quitar. A importação de extrato (Fase 2) foca no Mercado Pago
(exporta CSV/XLSX/OFX/PDF) — ver [`extrato-mercado-pago.md`](./extrato-mercado-pago.md).

## Faseamento

F0 scaffolding/infra → F1 modelo de dados + lançamento manual + dashboard → F2 importação de
extrato + categorização → F3 dívidas/cartões → F4 previsão + horas PJ → F5 migração da
planilha antiga.

Plano completo (fora do repo): `.claude/plans/fluffy-snacking-quill.md`.

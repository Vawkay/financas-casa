# Formato do extrato do Mercado Pago (para o importador — Fase 2)

O extrato do Mercado Pago (PDF/CSV/XLSX) traz as colunas: **Data** (DD-MM-YYYY),
**Descrição**, **ID da operação** (único → usar como `fitid`/chave de dedup), **Valor**
(R$ ±X,XX), **Saldo** (saldo corrente). O cabeçalho traz Saldo inicial/final, Entradas,
Saídas e Período.

## Padrões de classificação observados no extrato real do Felipe

- `Reserva por gastos Guardar a todo custo` (−2,00, valores redondos em dezenas) +
  `Dinheiro reservado/retirado` → **TRANSFER** para cofrinho, **não é gasto**. Crucial: se
  virar despesa, polui todo o "Gastei" do mês.
- `Pagamento Cartão de crédito` / `QR Pix BANCO SANTANDER` → **TRANSFER** para o cartão
  (dor nº 2 do modelo — ver [`projeto.md`](./projeto.md)); inclui pagamentos parciais só
  para liberar limite.
- `Depósito do Empréstimo Pessoal Linha de Crédito` / `Aprovação do Crédito em Parcelas
  Fixas` (entradas) → **TRANSFER** dívida→conta, **não é receita** (senão infla a renda do
  mês artificialmente).
- `Pix recebido FELIPE…DESENVOLVIMENTO DE SOFTWARE` → **receita** (trabalho PJ). `Rendimentos`
  → receita mínima, diária (rendimento de saldo em conta).
- Contas fixas reconhecíveis pela descrição: `IMOBILIARIA ATUAL` = Aluguel, `COPEL`,
  `SANEPAR`, `TIM S A`, `INSS/GPS`, `CONTABILIZEI`, `RECEITA FEDERAL` = Impostos,
  `PERSIS INTERNET`.
- Dívidas: `MRV`, `OPEA SECURITIZADORA`, Pix de valor negativo específico (acordo Nubank).
- Gasto variável: `SHPP` = Shopee, `Mercado Livre`, `Atacadao/Angeloni/Tonhao` = Mercado,
  `Burger king/iFood/Oba oba/Padaria` = alimentação fora, `Transportes*bus/Sem Parar` =
  Transporte, `GOOGLE BRASIL` = assinaturas, `TORRA TORRA` = Roupas.

## Modelo de dívida com juros

Guardar o *valor recebido* (cash in) separado do *total a pagar* (com juros). `Falta` =
total − pagamentos. Precisa suportar pagamentos irregulares e quitação avulsa (dinheiro
express). Linha de crédito é modelada como conta `LOAN` revolving — usar a linha aumenta o
saldo devedor.

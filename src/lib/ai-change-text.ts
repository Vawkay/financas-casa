/**
 * Texto da tela "Histórico da IA" (puro). Monta a linha de detalhe a partir do
 * antes/depois gravados em ai_change.
 */
import { formatBRL } from "@/lib/utils";

type Values = Record<string, unknown>;

const STATUS: Record<string, string> = {
  A_PAGAR: "a pagar",
  RESERVADO: "reservado",
  PAGO: "paga",
};

const MONTH_ABBR = [
  "jan", "fev", "mar", "abr", "mai", "jun",
  "jul", "ago", "set", "out", "nov", "dez",
];

/** "2027-01" -> "jan/2027". */
export function shortMonth(month: string): string {
  const [y, m] = month.split("-");
  return `${MONTH_ABBR[Number(m) - 1]}/${y}`;
}

/** "2027-01-15" -> "15/01/2027" (sem passar por Date, que erra o fuso). */
export function brDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

const money = (v: unknown) => formatBRL(Number(v));

export function describeChange(
  tool: string,
  before: Values | null,
  after: Values,
): string {
  const old = before ?? {};
  switch (tool) {
    case "mudar_situacao_conta":
      return `Situação: ${STATUS[String(old.status)]} → ${STATUS[String(after.status)]}`;
    case "ajustar_valor_conta":
      return `Valor: ${money(old.amount)} → ${money(after.amount)}`;
    case "adicionar_conta":
      return `Conta criada: ${money(after.amount)}`;
    case "criar_assinatura":
      return `Assinatura criada: ${money(after.amount)}${
        after.cycle === "YEARLY" ? " por ano" : " por mês"
      }`;
    case "encerrar_assinatura":
      return old.endsOn
        ? `Fim: ${brDate(String(old.endsOn))} → ${brDate(String(after.endsOn))}`
        : `Encerrada em ${brDate(String(after.endsOn))}`;
    case "reajustar_assinatura":
      return `Preço a partir de ${shortMonth(String(after.validFrom))}: ${money(
        after.previousAmount,
      )} → ${money(after.amount)}`;
    case "mudar_categoria_transacao":
      return `Categoria: ${old.categoryName ?? "sem categoria"} → ${after.categoryName}`;
    default:
      return tool;
  }
}

/**
 * Regras de cálculo das assinaturas (puro, sem acesso a banco).
 *
 * - Ativa num mês M: `endsOn` nulo ou >= primeiro dia de M.
 * - Preço num mês M: a última mudança com `validFrom` <= M; sem nenhuma, o
 *   valor inicial (`amount`).
 * - Cobrança que cai na fatura do mês: mensal = valor; anual = valor só no
 *   mês de cobrança (`billingMonth`), 0 nos demais.
 * - Equivalente mensal: anual = valor / 12.
 * - % da fatura = cobranças do mês no cartão / soma das contas "fatura" ligadas
 *   a esse cartão no mês (nulo se não houver fatura ligada).
 */

export type SubscriptionCycle = "MONTHLY" | "YEARLY";

export type PriceChange = {
  id: string;
  validFrom: string; // YYYY-MM
  amount: number;
};

export type SubscriptionItem = {
  id: string;
  name: string;
  amount: number; // valor inicial
  prices: PriceChange[]; // mudanças, da mais antiga para a mais nova
  cycle: SubscriptionCycle;
  billingDay: number | null;
  billingMonth: number | null;
  accountId: string;
  endsOn: string | null; // YYYY-MM-DD
  notes: string | null;
};

export type CardRef = { id: string; name: string };

/** Acima disso a barra do cartão fica laranja. */
export const SUBSCRIPTION_ALERT_PCT = 0.1;

export function isActiveIn(s: SubscriptionItem, month: string): boolean {
  return s.endsOn === null || s.endsOn >= `${month}-01`;
}

/** Valor de uma cobrança que valia no mês `month` (YYYY-MM). */
export function priceIn(s: SubscriptionItem, month: string): number {
  let price = s.amount;
  for (const p of s.prices) {
    if (p.validFrom > month) break;
    price = p.amount;
  }
  return price;
}

/** Primeira mudança de preço que começa depois do mês `month`, se houver. */
export function nextPriceChange(
  s: SubscriptionItem,
  month: string,
): PriceChange | undefined {
  return s.prices.find((p) => p.validFrom > month);
}

/** Quanto desta assinatura cai na fatura do mês `month` (YYYY-MM). */
export function chargeInMonth(s: SubscriptionItem, month: string): number {
  if (!isActiveIn(s, month)) return 0;
  if (s.cycle === "MONTHLY") return priceIn(s, month);
  const m = Number(month.split("-")[1]);
  return s.billingMonth === m ? priceIn(s, month) : 0;
}

export function monthlyEquivalent(s: SubscriptionItem, month: string): number {
  const price = priceIn(s, month);
  return s.cycle === "YEARLY" ? price / 12 : price;
}

export function yearlyCost(s: SubscriptionItem, month: string): number {
  const price = priceIn(s, month);
  return s.cycle === "YEARLY" ? price : price * 12;
}

export type CardSummary = {
  card: CardRef;
  fatura: number; // soma das faturas ligadas ao cartão no mês
  hasFatura: boolean;
  charge: number; // assinaturas que caem nessa fatura
  pct: number | null; // charge / fatura (nulo sem fatura ligada)
  active: SubscriptionItem[];
};

export type SubscriptionSummary = {
  month: string;
  cards: CardSummary[];
  ended: (SubscriptionItem & { cardName: string })[];
  totals: {
    activeCount: number;
    charge: number; // soma das cobranças que caem nas faturas do mês
    faturaTotal: number; // soma das faturas dos cartões ativos
    pct: number | null;
    monthlyEquivalent: number;
    yearly: number;
  };
};

export function buildSummary(args: {
  month: string;
  subs: SubscriptionItem[];
  cards: CardRef[]; // cartões ativos (não arquivados)
  faturaByCard: Map<string, number>; // accountId -> soma das faturas do mês
  cardNames: Map<string, string>; // todos os cartões, inclusive arquivados
}): SubscriptionSummary {
  const { month, subs, cards, faturaByCard, cardNames } = args;
  const activeIds = new Set(cards.map((c) => c.id));

  const cardSummaries: CardSummary[] = cards.map((card) => {
    const active = subs
      .filter((s) => s.accountId === card.id && isActiveIn(s, month))
      .sort((a, b) => (a.billingDay ?? 99) - (b.billingDay ?? 99));
    const charge = active.reduce((sum, s) => sum + chargeInMonth(s, month), 0);
    const hasFatura = faturaByCard.has(card.id);
    const fatura = faturaByCard.get(card.id) ?? 0;
    return {
      card,
      fatura,
      hasFatura,
      charge,
      pct: hasFatura && fatura > 0 ? charge / fatura : null,
      active,
    };
  });

  const activeSubs = cardSummaries.flatMap((c) => c.active);
  const charge = cardSummaries.reduce((sum, c) => sum + c.charge, 0);
  const faturaTotal = cardSummaries.reduce((sum, c) => sum + c.fatura, 0);

  // Encerradas no mês (ou presas a um cartão arquivado, que não aparece na tela).
  const ended = subs
    .filter((s) => !isActiveIn(s, month) || !activeIds.has(s.accountId))
    .map((s) => ({ ...s, cardName: cardNames.get(s.accountId) ?? "—" }))
    .sort((a, b) => (b.endsOn ?? "").localeCompare(a.endsOn ?? ""));

  return {
    month,
    cards: cardSummaries,
    ended,
    totals: {
      activeCount: activeSubs.length,
      charge,
      faturaTotal,
      pct: faturaTotal > 0 ? charge / faturaTotal : null,
      monthlyEquivalent: activeSubs.reduce(
        (s, x) => s + monthlyEquivalent(x, month),
        0,
      ),
      yearly: activeSubs.reduce((s, x) => s + yearlyCost(x, month), 0),
    },
  };
}

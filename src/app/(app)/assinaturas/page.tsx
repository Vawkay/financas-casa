import Link from "next/link";
import { ChevronLeft, ChevronRight, CreditCard } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { SubscriptionForm } from "@/components/subscription-form";
import { SubscriptionRow } from "@/components/subscription-row";
import { getSubscriptionSummary } from "@/lib/data";
import { SUBSCRIPTION_ALERT_PCT } from "@/lib/subscriptions";
import { formatBRL, monthKey, shiftMonth } from "@/lib/utils";

function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(new Date(y, m - 1, 1));
}

function formatPct(p: number): string {
  return `${(p * 100).toFixed(1).replace(".", ",")}%`;
}

/** A barra usa escala de 0 a 25% da fatura para as faixas baixas ficarem visíveis. */
const BAR_SCALE = 0.25;

export default async function AssinaturasPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : monthKey();
  const isCurrentMonth = month === monthKey();

  const summary = await getSubscriptionSummary(month);
  const { totals } = summary;
  const cardRefs = summary.cards.map((c) => c.card);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Assinaturas"
        subtitle="O que você paga todo mês nos cartões e quanto pesa na fatura."
        action={
          <div
            className={`flex items-center gap-2 rounded-lg border bg-card px-2 py-1.5 ${
              isCurrentMonth ? "border-border" : "border-[var(--warning)]/50"
            }`}
          >
            <Link
              href={`/assinaturas?month=${shiftMonth(month, -1)}`}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Mês anterior"
            >
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <div className="flex min-w-40 flex-col items-center leading-tight">
              <span className="text-lg font-semibold capitalize">
                {monthLabel(month)}
              </span>
              {isCurrentMonth ? (
                <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-primary">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  mês atual
                </span>
              ) : (
                <Link
                  href="/assinaturas"
                  className="text-[10px] font-medium uppercase tracking-wide text-[var(--warning)] hover:underline"
                >
                  ← voltar ao mês atual
                </Link>
              )}
            </div>
            <Link
              href={`/assinaturas?month=${shiftMonth(month, 1)}`}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Próximo mês"
            >
              <ChevronRight className="h-5 w-5" />
            </Link>
          </div>
        }
      />

      {/* Resumo */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Assinaturas no mês</div>
            <div className="text-2xl font-semibold tabular-nums">
              {formatBRL(totals.charge)}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {totals.activeCount} {totals.activeCount === 1 ? "ativa" : "ativas"}
            </div>
          </CardContent>
        </Card>
        <Card className="border-primary/40">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">% das faturas</div>
            <div className="text-2xl font-semibold tabular-nums text-primary">
              {totals.pct === null ? "—" : formatPct(totals.pct)}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {totals.faturaTotal > 0
                ? `de ${formatBRL(totals.faturaTotal)}`
                : "nenhuma fatura ligada a cartão neste mês"}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Equivalente por mês</div>
            <div className="text-2xl font-semibold tabular-nums">
              {formatBRL(totals.monthlyEquivalent)}
            </div>
            <div className="text-[11px] text-muted-foreground">com planos anuais ÷ 12</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Por ano</div>
            <div className="text-2xl font-semibold tabular-nums">
              {formatBRL(totals.yearly)}
            </div>
            <div className="text-[11px] text-muted-foreground">se nada mudar</div>
          </CardContent>
        </Card>
      </div>

      {/* Um bloco por cartão */}
      {summary.cards.map((c) => {
        const over = c.pct !== null && c.pct > SUBSCRIPTION_ALERT_PCT;
        return (
          <Card key={c.card.id} className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-primary" />
                <h2 className="font-medium">{c.card.name}</h2>
              </div>
              <div className="text-right text-sm">
                {c.pct !== null ? (
                  <>
                    <span
                      className={`font-semibold tabular-nums ${
                        over ? "text-[var(--warning)]" : "text-primary"
                      }`}
                    >
                      {formatPct(c.pct)}
                    </span>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {" "}
                      · {formatBRL(c.charge)} de {formatBRL(c.fatura)}
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    sem fatura ligada em {monthLabel(month)} ·{" "}
                    <Link href={`/contas?month=${month}`} className="text-primary hover:underline">
                      ligar em Contas do mês
                    </Link>
                  </span>
                )}
              </div>
            </div>
            {c.pct !== null && (
              <div className="px-4 pt-3">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${
                      over ? "bg-[var(--warning)]" : "bg-primary"
                    }`}
                    style={{ width: `${Math.min(100, (c.pct / BAR_SCALE) * 100)}%` }}
                  />
                </div>
              </div>
            )}
            <div className="mt-3 divide-y divide-border border-t border-border">
              {c.active.length === 0 ? (
                <p className="px-4 py-4 text-sm text-muted-foreground">
                  Nenhuma assinatura ativa neste cartão.
                </p>
              ) : (
                c.active.map((s) => (
                  <SubscriptionRow key={s.id} sub={s} cards={cardRefs} month={month} />
                ))
              )}
            </div>
          </Card>
        );
      })}

      {summary.ended.length > 0 && (
        <div>
          <h2 className="mb-2 text-xs font-medium text-muted-foreground">Encerradas</h2>
          <Card className="divide-y divide-border overflow-hidden">
            {summary.ended.map((s) => (
              <SubscriptionRow
                key={s.id}
                sub={s}
                cards={cardRefs}
                month={month}
                ended
                cardName={s.cardName}
              />
            ))}
          </Card>
        </div>
      )}

      <p className="text-[11px] text-muted-foreground">
        Barras em escala de 0 a 25% da fatura; laranja acima de{" "}
        {Math.round(SUBSCRIPTION_ALERT_PCT * 100)}%. Assinaturas não geram despesa:
        a fatura já entra pela importação.
      </p>

      <Card>
        <CardContent className="p-4">
          <h2 className="mb-3 text-sm font-medium">Nova assinatura</h2>
          <SubscriptionForm cards={cardRefs} />
        </CardContent>
      </Card>
    </div>
  );
}

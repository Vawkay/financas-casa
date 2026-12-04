"use client";

import { useState, useTransition } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Pencil,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import {
  deleteSubscription,
  deleteSubscriptionPrice,
  setSubscriptionPrice,
  updateSubscription,
} from "@/lib/actions";
import { formatBRL, shiftMonth } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/field";
import { SubscriptionFields } from "@/components/subscription-form";
import {
  nextPriceChange,
  priceIn,
  type CardRef,
  type SubscriptionItem,
} from "@/lib/subscriptions";

/** "2027-01-15" -> "15/01/2027" (sem passar por Date, que erra o fuso). */
function formatISODate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

const MONTH_ABBR = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "2027-01" -> "jan/2027" */
function shortMonth(month: string): string {
  const [y, m] = month.split("-");
  return `${MONTH_ABBR[Number(m) - 1]}/${y}`;
}

/** "2027-01" -> "janeiro de 2027" */
function longMonth(month: string): string {
  const [y, m] = month.split("-");
  return `${MONTH_NAMES[Number(m) - 1]} de ${y}`;
}

/** Formulário de mudança de preço, aberto abaixo da linha. */
function PriceForm({
  sub,
  month,
  onClose,
}: {
  sub: SubscriptionItem;
  month: string;
  onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  // Sugere o mês seguinte ao exibido; dá para voltar até 24 meses.
  const [validFrom, setValidFrom] = useState(() => shiftMonth(month, 1));
  const options = Array.from({ length: 37 }, (_, i) => shiftMonth(month, i - 24));
  const before = priceIn(sub, shiftMonth(validFrom, -1));

  return (
    <form
      action={(fd) =>
        start(async () => {
          const r = await setSubscriptionPrice(fd);
          if (r.ok) onClose();
          else setError(r.message);
        })
      }
      className="bg-muted/50 px-4 py-3"
    >
      <input type="hidden" name="subscriptionId" value={sub.id} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-32">
          <Label htmlFor={`price-amount-${sub.id}`}>Novo valor (R$)</Label>
          <Input
            id={`price-amount-${sub.id}`}
            name="amount"
            inputMode="decimal"
            placeholder="0,00"
            required
            autoFocus
          />
        </div>
        <div className="w-52">
          <Label htmlFor={`price-from-${sub.id}`}>Vale a partir de</Label>
          <Select
            id={`price-from-${sub.id}`}
            name="validFrom"
            value={validFrom}
            onChange={(e) => setValidFrom(e.target.value)}
          >
            {options.map((o) => (
              <option key={o} value={o}>
                {longMonth(o)}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "..." : "Salvar"}
        </Button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted"
        >
          Cancelar
        </button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Os meses antes de {longMonth(validFrom)} continuam em{" "}
        {formatBRL(before)}.
      </p>
      {error && <p className="mt-1 text-sm text-[var(--negative)]">{error}</p>}
    </form>
  );
}

/** Lista das mudanças de preço, da mais nova até o valor inicial. */
function PriceHistory({ sub }: { sub: SubscriptionItem }) {
  const [pending, start] = useTransition();

  return (
    <ul
      className={`bg-muted/50 px-4 py-2 text-xs tabular-nums ${
        pending ? "opacity-60" : ""
      }`}
    >
      {[...sub.prices].reverse().map((p) => (
        <li key={p.id} className="flex items-center gap-3 py-1">
          <span className="flex-1">A partir de {shortMonth(p.validFrom)}</span>
          <span>{formatBRL(p.amount)}</span>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (
                !window.confirm(
                  `Apagar a mudança de ${shortMonth(p.validFrom)}?`,
                )
              )
                return;
              start(async () => void (await deleteSubscriptionPrice(p.id)));
            }}
            title="Apagar esta mudança"
            aria-label="Apagar esta mudança"
            className="flex w-5 justify-center text-muted-foreground hover:text-[var(--negative)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </li>
      ))}
      <li className="flex items-center gap-3 py-1 text-muted-foreground">
        <span className="flex-1">
          Até {shortMonth(shiftMonth(sub.prices[0].validFrom, -1))} (valor
          inicial)
        </span>
        <span>{formatBRL(sub.amount)}</span>
        <span className="w-5" />
      </li>
    </ul>
  );
}

export function SubscriptionRow({
  sub,
  cards,
  month,
  ended = false,
  cardName,
}: {
  sub: SubscriptionItem;
  cards: CardRef[];
  month: string; // mês exibido (YYYY-MM)
  ended?: boolean;
  cardName?: string;
}) {
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [pricing, setPricing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState("");

  if (editing) {
    return (
      <form
        action={(fd) =>
          start(async () => {
            const r = await updateSubscription(fd);
            if (r.ok) {
              setEditing(false);
              setError("");
            } else {
              setError(r.message);
            }
          })
        }
        className="space-y-3 px-4 py-3"
      >
        <input type="hidden" name="id" value={sub.id} />
        <SubscriptionFields cards={cards} defaults={sub} />
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={pending}
            title="Salvar"
            className="flex items-center gap-1 rounded-md bg-primary/15 px-3 py-1.5 text-sm text-primary hover:bg-primary/25"
          >
            <Check className="h-4 w-4" /> Salvar
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setError("");
            }}
            className="flex items-center gap-1 rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" /> Cancelar
          </button>
          {error && <span className="text-sm text-[var(--negative)]">{error}</span>}
        </div>
      </form>
    );
  }

  const isYearly = sub.cycle === "YEARLY";
  const billsThisMonth =
    !isYearly || sub.billingMonth === Number(month.split("-")[1]);

  let when: string;
  if (isYearly) {
    when = `anual · cobra em ${MONTH_ABBR[(sub.billingMonth ?? 1) - 1]}${
      sub.billingDay ? ` dia ${sub.billingDay}` : ""
    }${billsThisMonth ? "" : " · fora desta fatura"}`;
  } else {
    when = sub.billingDay ? `cobra dia ${sub.billingDay}` : "mensal";
  }

  // Encerrada mostra o preço de quando terminou, não o de mudanças posteriores.
  const endMonth = sub.endsOn?.slice(0, 7);
  const priceMonth = endMonth && endMonth < month ? endMonth : month;
  const next = ended ? undefined : nextPriceChange(sub, month);
  const HistoryIcon = showHistory ? ChevronUp : ChevronDown;

  return (
    <div>
      <div
        className={`flex items-center gap-3 px-4 py-2.5 text-sm ${
          pending ? "opacity-60" : ""
        } ${ended ? "opacity-70" : ""}`}
      >
        <div className="min-w-0 flex-1">
          <div className={`truncate font-medium ${ended ? "line-through" : ""}`}>
            {sub.name}
          </div>
          <div className="truncate text-xs text-muted-foreground">
            {ended && cardName ? `${cardName} · ` : ""}
            {when}
            {sub.notes ? ` · ${sub.notes}` : ""}
          </div>
          {sub.prices.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              aria-expanded={showHistory}
              className="flex items-center gap-0.5 text-xs text-primary hover:underline"
            >
              histórico de preço <HistoryIcon className="h-3 w-3" />
            </button>
          )}
        </div>

        {next && (
          <span className="hidden shrink-0 rounded-full border border-[var(--warning)]/40 px-2 py-0.5 text-[11px] text-[var(--warning)] sm:inline">
            {formatBRL(next.amount)} a partir de {shortMonth(next.validFrom)}
          </span>
        )}

        {sub.endsOn && (
          <span
            className={`hidden shrink-0 rounded-full border px-2 py-0.5 text-[11px] sm:inline ${
              ended
                ? "border-border text-muted-foreground"
                : "border-[var(--warning)]/40 text-[var(--warning)]"
            }`}
          >
            {ended ? "encerrada em" : "termina"} {formatISODate(sub.endsOn)}
          </span>
        )}

        <div className="w-28 shrink-0 text-right font-semibold tabular-nums">
          {formatBRL(priceIn(sub, priceMonth))}
          {isYearly && (
            <span className="text-xs font-normal text-muted-foreground">/ano</span>
          )}
        </div>

        <div className="flex w-20 shrink-0 items-center justify-end gap-2">
          {!ended && (
            <button
              type="button"
              onClick={() => setPricing((v) => !v)}
              title="Mudar preço"
              aria-label="Mudar preço"
              className={
                pricing
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }
            >
              <Tag className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setPricing(false);
              setEditing(true);
            }}
            title="Editar"
            aria-label="Editar"
            className="text-muted-foreground hover:text-foreground"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!window.confirm(`Remover "${sub.name}"?`)) return;
              start(async () => void (await deleteSubscription(sub.id)));
            }}
            disabled={pending}
            title="Remover"
            aria-label="Remover"
            className="text-muted-foreground hover:text-[var(--negative)]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {pricing && !ended && (
        <PriceForm sub={sub} month={month} onClose={() => setPricing(false)} />
      )}
      {showHistory && sub.prices.length > 0 && <PriceHistory sub={sub} />}
    </div>
  );
}

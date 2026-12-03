"use client";

import { useState, useTransition } from "react";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { deleteSubscription, updateSubscription } from "@/lib/actions";
import { formatBRL } from "@/lib/utils";
import { SubscriptionFields } from "@/components/subscription-form";
import type { CardRef, SubscriptionItem } from "@/lib/subscriptions";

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

  return (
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
      </div>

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
        {formatBRL(sub.amount)}
        {isYearly && (
          <span className="text-xs font-normal text-muted-foreground">/ano</span>
        )}
      </div>

      <div className="flex w-14 shrink-0 items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setEditing(true)}
          title="Editar"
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
          className="text-muted-foreground hover:text-[var(--negative)]"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

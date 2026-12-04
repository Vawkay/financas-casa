"use client";

import { useRef, useState, useTransition } from "react";
import { createSubscription } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input, Select, Label, Textarea } from "@/components/ui/field";
import type { CardRef, SubscriptionItem } from "@/lib/subscriptions";

const MONTHS = [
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

/** Campos compartilhados entre "nova assinatura" e a edição inline. */
export function SubscriptionFields({
  cards,
  defaults,
}: {
  cards: CardRef[];
  defaults?: SubscriptionItem;
}) {
  const [cycle, setCycle] = useState<"MONTHLY" | "YEARLY">(
    defaults?.cycle ?? "MONTHLY",
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="sub-name">Nome</Label>
          <Input
            id="sub-name"
            name="name"
            defaultValue={defaults?.name ?? ""}
            placeholder="Ex: Netflix"
            required
          />
        </div>
        <div>
          <Label htmlFor="sub-card">Cartão</Label>
          <Select
            id="sub-card"
            name="accountId"
            defaultValue={defaults?.accountId ?? ""}
            required
          >
            <option value="" disabled>
              Escolha o cartão
            </option>
            {cards.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <Label htmlFor="sub-amount">
            {defaults?.prices.length ? "Valor inicial (R$)" : "Valor (R$)"}
          </Label>
          <Input
            id="sub-amount"
            name="amount"
            inputMode="decimal"
            defaultValue={defaults ? String(defaults.amount) : ""}
            placeholder="0,00"
            required
          />
        </div>
        <div>
          <Label htmlFor="sub-cycle">Cobrança</Label>
          <Select
            id="sub-cycle"
            name="cycle"
            value={cycle}
            onChange={(e) => setCycle(e.target.value as "MONTHLY" | "YEARLY")}
          >
            <option value="MONTHLY">Mensal</option>
            <option value="YEARLY">Anual</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="sub-day">Dia</Label>
          <Input
            id="sub-day"
            name="billingDay"
            inputMode="numeric"
            defaultValue={defaults?.billingDay ?? ""}
            placeholder="10"
          />
        </div>
        {cycle === "YEARLY" && (
          <div>
            <Label htmlFor="sub-month">Mês da cobrança</Label>
            <Select
              id="sub-month"
              name="billingMonth"
              defaultValue={defaults?.billingMonth ?? ""}
              required
            >
              <option value="" disabled>
                Escolha
              </option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[12rem_1fr]">
        <div>
          <Label htmlFor="sub-ends">Termina em (opcional)</Label>
          <Input
            id="sub-ends"
            name="endsOn"
            type="date"
            defaultValue={defaults?.endsOn ?? ""}
          />
        </div>
        <div>
          <Label htmlFor="sub-notes">Observações (opcional)</Label>
          <Textarea
            id="sub-notes"
            name="notes"
            rows={1}
            defaultValue={defaults?.notes ?? ""}
            placeholder="Plano, e-mail da conta..."
          />
        </div>
      </div>
    </div>
  );
}

export function SubscriptionForm({ cards }: { cards: CardRef[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  const [formKey, setFormKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  if (cards.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Cadastre um cartão de crédito em{" "}
        <a href="/carteiras" className="text-primary hover:underline">
          Carteiras
        </a>{" "}
        para registrar assinaturas.
      </p>
    );
  }

  return (
    <form
      ref={formRef}
      action={(fd) =>
        start(async () => {
          const r = await createSubscription(fd);
          setMsg(r.message);
          // Troca a key para limpar os campos (inclusive o estado do ciclo).
          if (r.ok) setFormKey((k) => k + 1);
        })
      }
      className="space-y-3"
    >
      <SubscriptionFields key={formKey} cards={cards} />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "..." : "Adicionar assinatura"}
        </Button>
        {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
      </div>
    </form>
  );
}

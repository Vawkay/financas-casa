import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  account,
  aiChange,
  category,
  monthlyBillStatus,
  subscription,
  subscriptionPrice,
  transaction,
} from "@/db/schema";
import { brDate, describeChange, shortMonth } from "@/lib/ai-change-text";
import { priceIn } from "@/lib/subscriptions";

/*
 * Escritas disponíveis para a IA. Regras:
 * - um item por vez, sempre filtrado por userId; nada é apagado por aqui
 *   (só o desfazer remove, e apenas o que a própria IA criou);
 * - a mudança e o registro em ai_change acontecem na mesma transação.
 */

/** Erro cuja mensagem pode ser mostrada ao usuário e à IA. */
export class ChangeError extends Error {}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Values = Record<string, unknown>;
type BillStatus = "A_PAGAR" | "RESERVADO" | "PAGO";

const toMoney = (n: number) => n.toFixed(2);

async function record(
  tx: Tx,
  entry: {
    userId: string;
    tool: string;
    targetId: string;
    summary: string;
    before: Values | null;
    after: Values;
  },
) {
  await tx.insert(aiChange).values(entry);
  return {
    alterado: entry.summary,
    mudanca: describeChange(entry.tool, entry.before, entry.after),
  };
}

async function ownBill(tx: Tx, userId: string, id: string) {
  const [row] = await tx
    .select()
    .from(monthlyBillStatus)
    .where(and(eq(monthlyBillStatus.id, id), eq(monthlyBillStatus.userId, userId)))
    .for("update");
  if (!row) throw new ChangeError("Conta do mês não encontrada.");
  return row;
}

async function ownSubscription(tx: Tx, userId: string, id: string) {
  const [row] = await tx
    .select()
    .from(subscription)
    .where(and(eq(subscription.id, id), eq(subscription.userId, userId)))
    .for("update");
  if (!row) throw new ChangeError("Assinatura não encontrada.");
  return row;
}

async function categoryByName(tx: Tx, userId: string, name: string) {
  const rows = await tx
    .select({ id: category.id, name: category.name })
    .from(category)
    .where(eq(category.userId, userId))
    .orderBy(category.name);
  const found = rows.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
  if (!found) {
    throw new ChangeError(
      `Categoria "${name}" não existe. Disponíveis: ${rows.map((c) => c.name).join(", ")}.`,
    );
  }
  return found;
}

/* ------------------------------------------------------------------ */
/* Contas do mês                                                      */
/* ------------------------------------------------------------------ */

export function setBillStatus(userId: string, id: string, status: BillStatus) {
  return db.transaction(async (tx) => {
    const bill = await ownBill(tx, userId, id);
    if (bill.status === status) {
      throw new ChangeError("A conta já está nessa situação. Nada foi alterado.");
    }
    await tx
      .update(monthlyBillStatus)
      .set({ status })
      .where(eq(monthlyBillStatus.id, id));
    return record(tx, {
      userId,
      tool: "mudar_situacao_conta",
      targetId: id,
      summary: `${bill.name} · ${shortMonth(bill.month)}`,
      before: { status: bill.status },
      after: { status },
    });
  });
}

/** Muda o valor só deste mês (o padrão dos meses seguintes não muda). */
export function setBillAmount(userId: string, id: string, amount: number) {
  return db.transaction(async (tx) => {
    const bill = await ownBill(tx, userId, id);
    const next = toMoney(amount);
    if (bill.amount === next) {
      throw new ChangeError("A conta já tem esse valor. Nada foi alterado.");
    }
    await tx
      .update(monthlyBillStatus)
      .set({ amount: next })
      .where(eq(monthlyBillStatus.id, id));
    return record(tx, {
      userId,
      tool: "ajustar_valor_conta",
      targetId: id,
      summary: `${bill.name} · ${shortMonth(bill.month)}`,
      before: { amount: bill.amount },
      after: { amount: next },
    });
  });
}

/** Conta avulsa (não recorrente) num mês. */
export function addBill(
  userId: string,
  input: {
    month: string;
    name: string;
    amount: number;
    dueDay: number | null;
    categoryName?: string;
  },
) {
  return db.transaction(async (tx) => {
    const name = input.name.trim();
    if (!name) throw new ChangeError("Informe o nome da conta.");

    // Evita duplicar se o pedido for repetido.
    const [same] = await tx
      .select({ id: monthlyBillStatus.id })
      .from(monthlyBillStatus)
      .where(
        and(
          eq(monthlyBillStatus.userId, userId),
          eq(monthlyBillStatus.month, input.month),
          sql`lower(${monthlyBillStatus.name}) = ${name.toLowerCase()}`,
        ),
      );
    if (same) {
      throw new ChangeError(
        `Já existe "${name}" em ${shortMonth(input.month)}. Nada foi criado.`,
      );
    }

    const categoryId = input.categoryName
      ? (await categoryByName(tx, userId, input.categoryName)).id
      : null;
    const values = {
      name,
      amount: toMoney(input.amount),
      dueDay: input.dueDay,
      categoryId,
      status: "A_PAGAR" as const,
    };
    const [created] = await tx
      .insert(monthlyBillStatus)
      .values({ userId, month: input.month, ...values })
      .returning({ id: monthlyBillStatus.id });
    return record(tx, {
      userId,
      tool: "adicionar_conta",
      targetId: created.id,
      summary: `${name} · ${shortMonth(input.month)}`,
      before: null,
      after: values,
    });
  });
}

/* ------------------------------------------------------------------ */
/* Assinaturas                                                        */
/* ------------------------------------------------------------------ */

export function addSubscription(
  userId: string,
  input: {
    name: string;
    amount: number;
    cycle: "MONTHLY" | "YEARLY";
    cardName: string;
    billingDay: number | null;
    billingMonth: number | null;
  },
) {
  return db.transaction(async (tx) => {
    const name = input.name.trim();
    if (!name) throw new ChangeError("Informe o nome da assinatura.");
    if (input.cycle === "YEARLY" && !input.billingMonth) {
      throw new ChangeError("Plano anual: informe o mês da cobrança (1 a 12).");
    }

    const cards = await tx
      .select({ id: account.id, name: account.name })
      .from(account)
      .where(
        and(
          eq(account.userId, userId),
          eq(account.type, "CREDIT_CARD"),
          eq(account.archived, false),
        ),
      );
    const card = cards.find(
      (c) => c.name.toLowerCase() === input.cardName.trim().toLowerCase(),
    );
    if (!card) {
      throw new ChangeError(
        `Cartão "${input.cardName}" não encontrado. Cartões ativos: ${cards.map((c) => c.name).join(", ")}.`,
      );
    }

    const [same] = await tx
      .select({ id: subscription.id })
      .from(subscription)
      .where(
        and(
          eq(subscription.userId, userId),
          eq(subscription.accountId, card.id),
          sql`lower(${subscription.name}) = ${name.toLowerCase()}`,
          sql`${subscription.endsOn} is null`,
        ),
      );
    if (same) {
      throw new ChangeError(
        `Já existe uma assinatura "${name}" ativa nesse cartão. Nada foi criado.`,
      );
    }

    const values = {
      name,
      amount: toMoney(input.amount),
      cycle: input.cycle,
      accountId: card.id,
      billingDay: input.billingDay,
      billingMonth: input.cycle === "YEARLY" ? input.billingMonth : null,
      endsOn: null,
    };
    const [created] = await tx
      .insert(subscription)
      .values({ userId, ...values })
      .returning({ id: subscription.id });
    return record(tx, {
      userId,
      tool: "criar_assinatura",
      targetId: created.id,
      summary: `${name} · ${card.name}`,
      before: null,
      after: values,
    });
  });
}

export function endSubscription(userId: string, id: string, endsOn: string) {
  return db.transaction(async (tx) => {
    const sub = await ownSubscription(tx, userId, id);
    if (sub.endsOn === endsOn) {
      throw new ChangeError(
        `A assinatura já termina em ${brDate(endsOn)}. Nada foi alterado.`,
      );
    }
    await tx.update(subscription).set({ endsOn }).where(eq(subscription.id, id));
    return record(tx, {
      userId,
      tool: "encerrar_assinatura",
      targetId: id,
      summary: sub.name,
      before: { endsOn: sub.endsOn },
      after: { endsOn },
    });
  });
}

/** Novo preço a partir de um mês; os meses anteriores não mudam. */
export function changeSubscriptionPrice(
  userId: string,
  id: string,
  validFrom: string,
  amount: number,
) {
  return db.transaction(async (tx) => {
    const sub = await ownSubscription(tx, userId, id);
    const prices = await tx
      .select()
      .from(subscriptionPrice)
      .where(eq(subscriptionPrice.subscriptionId, id))
      .orderBy(subscriptionPrice.validFrom);

    const current = priceIn(
      {
        id,
        name: sub.name,
        amount: Number(sub.amount),
        prices: prices.map((p) => ({
          id: p.id,
          validFrom: p.validFrom,
          amount: Number(p.amount),
        })),
        cycle: sub.cycle,
        billingDay: sub.billingDay,
        billingMonth: sub.billingMonth,
        accountId: sub.accountId,
        endsOn: sub.endsOn,
        notes: sub.notes,
      },
      validFrom,
    );
    const next = toMoney(amount);
    if (toMoney(current) === next) {
      throw new ChangeError("Esse já é o preço nesse mês. Nada foi alterado.");
    }

    const existing = prices.find((p) => p.validFrom === validFrom);
    const [row] = await tx
      .insert(subscriptionPrice)
      .values({ userId, subscriptionId: id, validFrom, amount: next })
      .onConflictDoUpdate({
        target: [subscriptionPrice.subscriptionId, subscriptionPrice.validFrom],
        set: { amount: next },
      })
      .returning({ id: subscriptionPrice.id });
    return record(tx, {
      userId,
      tool: "reajustar_assinatura",
      targetId: row.id,
      summary: sub.name,
      // before = a linha de preço que já existia nesse mês (nulo se não havia).
      before: existing ? { amount: existing.amount } : null,
      after: { validFrom, amount: next, previousAmount: toMoney(current) },
    });
  });
}

/* ------------------------------------------------------------------ */
/* Transações                                                         */
/* ------------------------------------------------------------------ */

export function setTransactionCategory(
  userId: string,
  id: string,
  categoryName: string,
) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(transaction)
      .where(and(eq(transaction.id, id), eq(transaction.userId, userId)))
      .for("update");
    if (!row) throw new ChangeError("Transação não encontrada.");
    if (row.type === "TRANSFER") {
      throw new ChangeError("Transferência não tem categoria.");
    }
    const next = await categoryByName(tx, userId, categoryName);
    if (row.categoryId === next.id) {
      throw new ChangeError("A transação já está nessa categoria. Nada foi alterado.");
    }
    const [previous] = row.categoryId
      ? await tx
          .select({ name: category.name })
          .from(category)
          .where(eq(category.id, row.categoryId))
      : [];
    await tx
      .update(transaction)
      .set({ categoryId: next.id })
      .where(eq(transaction.id, id));
    return record(tx, {
      userId,
      tool: "mudar_categoria_transacao",
      targetId: id,
      summary: `${row.description || row.rawDescription || "Transação"} · ${brDate(row.date)}`,
      before: { categoryId: row.categoryId, categoryName: previous?.name ?? null },
      after: { categoryId: next.id, categoryName: next.name },
    });
  });
}

/* ------------------------------------------------------------------ */
/* Desfazer (só pelo app; a IA não tem ferramenta para isto)          */
/* ------------------------------------------------------------------ */

const CHANGED_SINCE =
  "Este item foi alterado depois. Para não passar por cima, nada foi desfeito.";

/** Confere se a linha ainda está como a IA deixou. */
function assertUnchanged(row: Values | undefined, expected: Values) {
  if (!row) throw new ChangeError("O item não existe mais. Nada foi desfeito.");
  for (const [key, value] of Object.entries(expected)) {
    if ((row[key] ?? null) !== (value ?? null)) throw new ChangeError(CHANGED_SINCE);
  }
}

export function undoChange(userId: string, changeId: string) {
  return db.transaction(async (tx) => {
    const [change] = await tx
      .select()
      .from(aiChange)
      .where(and(eq(aiChange.id, changeId), eq(aiChange.userId, userId)))
      .for("update");
    if (!change) throw new ChangeError("Registro não encontrado.");
    if (change.undoneAt) throw new ChangeError("Essa alteração já foi desfeita.");

    const { tool, targetId, after } = change;
    const before = change.before ?? {};
    const bill = and(
      eq(monthlyBillStatus.id, targetId),
      eq(monthlyBillStatus.userId, userId),
    );
    const sub = and(eq(subscription.id, targetId), eq(subscription.userId, userId));
    const price = and(
      eq(subscriptionPrice.id, targetId),
      eq(subscriptionPrice.userId, userId),
    );
    const trx = and(eq(transaction.id, targetId), eq(transaction.userId, userId));

    switch (tool) {
      case "mudar_situacao_conta":
      case "ajustar_valor_conta": {
        const [row] = await tx.select().from(monthlyBillStatus).where(bill).for("update");
        assertUnchanged(row, after);
        await tx
          .update(monthlyBillStatus)
          .set(before as Partial<typeof monthlyBillStatus.$inferInsert>)
          .where(bill);
        break;
      }
      case "adicionar_conta": {
        const [row] = await tx.select().from(monthlyBillStatus).where(bill).for("update");
        assertUnchanged(row, after);
        await tx.delete(monthlyBillStatus).where(bill);
        break;
      }
      case "criar_assinatura": {
        const [row] = await tx.select().from(subscription).where(sub).for("update");
        assertUnchanged(row, after);
        const [hasPrice] = await tx
          .select({ id: subscriptionPrice.id })
          .from(subscriptionPrice)
          .where(eq(subscriptionPrice.subscriptionId, targetId))
          .limit(1);
        if (hasPrice) throw new ChangeError(CHANGED_SINCE);
        await tx.delete(subscription).where(sub);
        break;
      }
      case "encerrar_assinatura": {
        const [row] = await tx.select().from(subscription).where(sub).for("update");
        assertUnchanged(row, after);
        await tx
          .update(subscription)
          .set({ endsOn: (before.endsOn as string | null) ?? null })
          .where(sub);
        break;
      }
      case "reajustar_assinatura": {
        const [row] = await tx.select().from(subscriptionPrice).where(price).for("update");
        assertUnchanged(row, { validFrom: after.validFrom, amount: after.amount });
        if (change.before) {
          await tx
            .update(subscriptionPrice)
            .set({ amount: before.amount as string })
            .where(price);
        } else {
          await tx.delete(subscriptionPrice).where(price);
        }
        break;
      }
      case "mudar_categoria_transacao": {
        const [row] = await tx.select().from(transaction).where(trx).for("update");
        assertUnchanged(row, { categoryId: after.categoryId });
        // A categoria antiga pode ter sido apagada: aí a chave estrangeira recusa.
        await tx
          .update(transaction)
          .set({ categoryId: (before.categoryId as string | null) ?? null })
          .where(trx);
        break;
      }
      default:
        throw new ChangeError("Tipo de alteração desconhecido.");
    }

    await tx
      .update(aiChange)
      .set({ undoneAt: new Date() })
      .where(eq(aiChange.id, changeId));
  });
}

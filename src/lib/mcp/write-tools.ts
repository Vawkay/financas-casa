import "server-only";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  ChangeError,
  addBill,
  addSubscription,
  changeSubscriptionPrice,
  endSubscription,
  setBillAmount,
  setBillStatus,
  setTransactionCategory,
} from "@/lib/ai-changes";

const id = z.string().uuid("Use o id devolvido pelas ferramentas de consulta.");
const amount = z.number().positive().max(1_000_000).describe("Valor em reais.");
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use o formato AAAA-MM");
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato AAAA-MM-DD")
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
  }, "Data inexistente");
const dayOfMonth = z.number().int().min(1).max(31).optional();

/** Executa a escrita e devolve o resultado ou uma mensagem segura de erro. */
async function run(action: () => Promise<unknown>) {
  try {
    const result = await action();
    return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
  } catch (error) {
    if (!(error instanceof ChangeError)) console.error("MCP escrita:", error);
    const text =
      error instanceof ChangeError ? error.message : "Falha ao salvar. Nada foi alterado.";
    return { content: [{ type: "text" as const, text }], isError: true };
  }
}

/** Altera dado existente: o cliente deve pedir aprovação. */
const changes = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
};
const creates = { ...changes, destructiveHint: false, idempotentHint: false };

export function registerWriteTools(server: McpServer, userId: string) {
  server.registerTool(
    "mudar_situacao_conta",
    {
      title: "Mudar situação de uma conta",
      description:
        "Marca uma conta do mês como a pagar, reservado ou paga. Só altera o " +
        "registro no app; não faz pagamento. Obtenha o id em contas_do_mes.",
      inputSchema: z.object({
        conta_id: id,
        situacao: z.enum(["A_PAGAR", "RESERVADO", "PAGO"]),
      }),
      annotations: changes,
    },
    ({ conta_id, situacao }) => run(() => setBillStatus(userId, conta_id, situacao)),
  );

  server.registerTool(
    "ajustar_valor_conta",
    {
      title: "Ajustar o valor de uma conta",
      description:
        "Muda o valor de uma conta somente naquele mês. Obtenha o id em contas_do_mes.",
      inputSchema: z.object({ conta_id: id, valor: amount }),
      annotations: changes,
    },
    ({ conta_id, valor }) => run(() => setBillAmount(userId, conta_id, valor)),
  );

  server.registerTool(
    "adicionar_conta",
    {
      title: "Adicionar uma conta do mês",
      description: "Cria uma conta avulsa (não recorrente) em um mês, como a pagar.",
      inputSchema: z.object({
        mes: month,
        nome: z.string().min(1).max(80),
        valor: amount,
        vence_dia: dayOfMonth,
        categoria: z.string().max(80).optional().describe("Nome exato da categoria."),
      }),
      annotations: creates,
    },
    ({ mes, nome, valor, vence_dia, categoria }) =>
      run(() =>
        addBill(userId, {
          month: mes,
          name: nome,
          amount: valor,
          dueDay: vence_dia ?? null,
          categoryName: categoria,
        }),
      ),
  );

  server.registerTool(
    "criar_assinatura",
    {
      title: "Cadastrar assinatura",
      description: "Cadastra uma assinatura cobrada em um cartão de crédito.",
      inputSchema: z.object({
        nome: z.string().min(1).max(80),
        valor: amount.describe("Valor de uma cobrança (mensal ou anual)."),
        ciclo: z.enum(["mensal", "anual"]),
        cartao: z.string().max(80).describe("Nome do cartão, como em assinaturas."),
        dia_de_cobranca: dayOfMonth,
        mes_de_cobranca: z.number().int().min(1).max(12).optional()
          .describe("Obrigatório no plano anual."),
      }),
      annotations: creates,
    },
    ({ nome, valor, ciclo, cartao, dia_de_cobranca, mes_de_cobranca }) =>
      run(() =>
        addSubscription(userId, {
          name: nome,
          amount: valor,
          cycle: ciclo === "anual" ? "YEARLY" : "MONTHLY",
          cardName: cartao,
          billingDay: dia_de_cobranca ?? null,
          billingMonth: mes_de_cobranca ?? null,
        }),
      ),
  );

  server.registerTool(
    "encerrar_assinatura",
    {
      title: "Encerrar assinatura",
      description:
        "Define a data de fim de uma assinatura (não apaga). Obtenha o id em assinaturas.",
      inputSchema: z.object({ assinatura_id: id, termina_em: date }),
      annotations: changes,
    },
    ({ assinatura_id, termina_em }) =>
      run(() => endSubscription(userId, assinatura_id, termina_em)),
  );

  server.registerTool(
    "reajustar_assinatura",
    {
      title: "Reajustar o preço de uma assinatura",
      description:
        "Registra um novo preço a partir de um mês; os meses anteriores não " +
        "mudam. Obtenha o id em assinaturas.",
      inputSchema: z.object({ assinatura_id: id, a_partir_de: month, valor: amount }),
      annotations: changes,
    },
    ({ assinatura_id, a_partir_de, valor }) =>
      run(() => changeSubscriptionPrice(userId, assinatura_id, a_partir_de, valor)),
  );

  server.registerTool(
    "mudar_categoria_transacao",
    {
      title: "Mudar a categoria de uma transação",
      description:
        "Troca a categoria de uma transação. Obtenha o id em transacoes e os " +
        "nomes em categorias.",
      inputSchema: z.object({ transacao_id: id, categoria: z.string().max(80) }),
      annotations: changes,
    },
    ({ transacao_id, categoria }) =>
      run(() => setTransactionCategory(userId, transacao_id, categoria)),
  );
}

import { Check, Folder, Pencil, Plus, Repeat } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { UndoButton } from "@/components/undo-button";
import { describeChange } from "@/lib/ai-change-text";
import { getAiChanges } from "@/lib/data";

const ICONS: Record<string, typeof Check> = {
  mudar_situacao_conta: Check,
  ajustar_valor_conta: Pencil,
  adicionar_conta: Plus,
  criar_assinatura: Plus,
  encerrar_assinatura: Repeat,
  reajustar_assinatura: Repeat,
  mudar_categoria_transacao: Folder,
};

const when = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});

export default async function HistoricoIaPage() {
  const changes = await getAiChanges();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Histórico da IA"
        subtitle="O que a IA mudou nos seus registros."
      />
      {changes.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          A IA ainda não alterou nada.
        </p>
      ) : (
        <Card className="divide-y divide-border overflow-hidden">
          {changes.map((c) => {
            const Icon = ICONS[c.tool] ?? Pencil;
            return (
              <div key={c.id} className="flex items-center gap-3 px-4 py-3">
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{c.summary}</div>
                  <div className="text-xs text-muted-foreground">
                    {describeChange(c.tool, c.before, c.after)} ·{" "}
                    {when.format(c.createdAt)}
                  </div>
                </div>
                {c.undoneAt ? (
                  <span className="shrink-0 rounded-full border border-[var(--warning)]/40 px-2 py-0.5 text-xs text-[var(--warning)]">
                    Desfeito
                  </span>
                ) : (
                  <UndoButton id={c.id} />
                )}
              </div>
            );
          })}
        </Card>
      )}
      <p className="text-[11px] text-muted-foreground">
        Mostra as 100 alterações mais recentes. Se o item foi alterado depois, o
        app não desfaz.
      </p>
    </div>
  );
}

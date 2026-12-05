import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { decideAuthorization } from "./actions";
import { loadAuthorization } from "./authorization";

export default async function ConsentPage({
  searchParams,
}: {
  searchParams: Promise<{ authorization_id?: string }>;
}) {
  const { authorization_id: id = "" } = await searchParams;
  const result = await loadAuthorization(id);
  if (result.kind === "redirect") redirect(result.url);

  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardContent className="space-y-4 p-6">
          <h1 className="text-lg font-semibold">Autorizar acesso</h1>
          {result.kind === "error" ? (
            <p className="text-sm text-[var(--negative)]">{result.message}</p>
          ) : (
            <>
              <p className="text-sm">
                <strong>{result.details.client.name}</strong> quer consultar suas
                finanças.
              </p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                <li>Resumo e contas do mês</li>
                <li>Assinaturas e dívidas</li>
                <li>Transações</li>
              </ul>
              <p className="text-xs text-muted-foreground">
                Somente leitura. O que for consultado vai para a conversa com a
                IA. Conta: {result.email}. Depois de decidir, você volta para{" "}
                {new URL(result.details.redirect_uri).host}.
              </p>
              <form action={decideAuthorization} className="flex gap-2">
                <input type="hidden" name="authorization_id" value={id} />
                <Button type="submit" name="decision" value="approve" className="flex-1">
                  Autorizar
                </Button>
                <Button
                  type="submit"
                  name="decision"
                  value="deny"
                  variant="secondary"
                  className="flex-1"
                >
                  Negar
                </Button>
              </form>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

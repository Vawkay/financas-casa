import "server-only";
import { allowedEmails, getUser } from "@/lib/auth";
import { mcpClientId } from "@/lib/mcp/config";
import { createClient } from "@/lib/supabase/server";

/**
 * Carrega o pedido de autorização e confere quem pede e quem está logado.
 * Falha fechada: allowlist vazia não autoriza.
 */
export async function loadAuthorization(authorizationId: string) {
  const fail = (message: string) => ({ kind: "error" as const, message });

  const user = await getUser();
  const email = user?.email?.toLowerCase();
  if (!email || !allowedEmails().includes(email)) {
    return fail("Este usuário não pode autorizar acessos.");
  }
  const clientId = mcpClientId();
  if (!clientId) return fail("A conexão com IA não está configurada no app.");
  if (!authorizationId) return fail("Pedido de autorização ausente.");

  const supabase = await createClient();
  const { data, error } =
    await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
  if (error || !data) {
    return fail("Pedido inválido ou expirado. Tente conectar de novo.");
  }
  // Já autorizado antes: o Supabase devolve direto o endereço de retorno.
  if (!("authorization_id" in data)) {
    return { kind: "redirect" as const, url: data.redirect_url };
  }
  if (data.client.id !== clientId) {
    return fail("Aplicativo não reconhecido. Acesso recusado.");
  }
  return { kind: "consent" as const, details: data, email, supabase };
}

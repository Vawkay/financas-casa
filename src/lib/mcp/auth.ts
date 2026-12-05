import "server-only";
import {
  OAuthError,
  OAuthErrorCode,
  type OAuthTokenVerifier,
} from "@modelcontextprotocol/server";
import { createClient } from "@supabase/supabase-js";
import { allowedEmails } from "@/lib/auth";
import { mcpClientId, supabaseIssuer } from "@/lib/mcp/config";

// Sem acentos: o texto vai no cabeçalho HTTP WWW-Authenticate.
function invalid(reason: string): OAuthError {
  return new OAuthError(OAuthErrorCode.InvalidToken, reason);
}

/**
 * Valida o access token enviado pelo cliente MCP. Falha fechada: diferente do
 * login do app, allowlist vazia aqui NÃO libera ninguém.
 */
export const mcpTokenVerifier: OAuthTokenVerifier = {
  async verifyAccessToken(token) {
    const clientId = mcpClientId();
    if (!clientId) throw invalid("MCP nao configurado");

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    // getClaims confere assinatura e validade (JWKS, ou o Auth se for HS256).
    // Token malformado pode lançar em vez de devolver erro.
    const { data, error } = await supabase.auth
      .getClaims(token)
      .catch((e: unknown) => ({ data: null, error: e }));
    if (error || !data) throw invalid("Token invalido ou expirado");

    const claims = data.claims as typeof data.claims & {
      client_id?: string;
      email?: string;
    };
    if (claims.iss !== supabaseIssuer()) throw invalid("Emissor inesperado");
    if (claims.role !== "authenticated") throw invalid("Papel inesperado");
    // Token de sessão comum do app não tem client_id e é recusado.
    if (claims.client_id !== clientId) throw invalid("Cliente nao autorizado");

    const email = claims.email?.toLowerCase();
    if (!email || !allowedEmails().includes(email)) {
      throw invalid("Usuario nao autorizado");
    }

    return {
      token,
      clientId,
      scopes: [],
      expiresAt: claims.exp,
      extra: { userId: claims.sub },
    };
  },
};

import "server-only";

/** Caminho do servidor MCP dentro do app. */
export const MCP_PATH = "/api/mcp";

/** Emissor dos tokens: o servidor OAuth do Supabase Auth. */
export function supabaseIssuer(): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, "")}/auth/v1`;
}

/**
 * Único cliente OAuth aceito (o cadastrado para o Claude no Supabase).
 * Sem ele configurado, o MCP recusa tudo.
 */
export function mcpClientId(): string | null {
  return process.env.MCP_OAUTH_CLIENT_ID?.trim() || null;
}

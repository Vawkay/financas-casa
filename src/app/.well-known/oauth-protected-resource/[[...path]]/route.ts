import { MCP_PATH, supabaseIssuer } from "@/lib/mcp/config";

/**
 * Protected Resource Metadata (RFC 9728): diz ao cliente MCP onde fazer login.
 * Atende a raiz e a variante com o caminho do recurso (/api/mcp).
 */
export async function GET(request: Request) {
  return Response.json(
    {
      resource: `${new URL(request.url).origin}${MCP_PATH}`,
      authorization_servers: [supabaseIssuer()],
      bearer_methods_supported: ["header"],
      resource_name: "Finanças da Casa",
    },
    { headers: { "Access-Control-Allow-Origin": "*" } },
  );
}

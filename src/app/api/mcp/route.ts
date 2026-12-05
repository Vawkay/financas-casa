import {
  createMcpHandler,
  requireBearerAuth,
} from "@modelcontextprotocol/server";
import { mcpTokenVerifier } from "@/lib/mcp/auth";
import { MCP_PATH } from "@/lib/mcp/config";
import { buildMcpServer } from "@/lib/mcp/server";

// Uma instância de servidor por requisição, presa ao usuário do token.
const handler = createMcpHandler(({ authInfo }) => {
  const userId = authInfo?.extra?.userId;
  if (typeof userId !== "string") throw new Error("Não autorizado");
  return buildMcpServer(userId);
});

async function handle(request: Request): Promise<Response> {
  const gate = requireBearerAuth({
    verifier: mcpTokenVerifier,
    resourceMetadataUrl: `${new URL(request.url).origin}/.well-known/oauth-protected-resource${MCP_PATH}`,
  });
  const auth = await gate(request);
  if (auth instanceof Response) return auth;
  return handler.fetch(request, { authInfo: auth });
}

export { handle as GET, handle as POST, handle as DELETE };

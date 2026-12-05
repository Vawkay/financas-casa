import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { NEXT_COOKIE } from "@/lib/redirect";

// Repetido aqui porque lib/mcp/config é "server-only".
const MCP_PATH = "/api/mcp";

const PUBLIC_PATHS = ["/login", "/auth"];

/**
 * Atualiza a sessão do Supabase em cada request e protege as rotas do app:
 * usuários não autenticados são redirecionados para /login.
 */
export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // MCP e metadados OAuth não usam cookie de sessão: o MCP valida o token.
  if (pathname === MCP_PATH || pathname.startsWith("/.well-known/")) {
    return NextResponse.next();
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path.startsWith(p));

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    const redirect = NextResponse.redirect(url);
    // Pedido de autorização do MCP: lembrar para voltar depois do login.
    if (path === "/oauth/consent") {
      redirect.cookies.set(NEXT_COOKIE, `${path}${request.nextUrl.search}`, {
        httpOnly: true,
        sameSite: "lax",
        secure: request.nextUrl.protocol === "https:",
        maxAge: 600,
        path: "/",
      });
    }
    return redirect;
  }

  if (user && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

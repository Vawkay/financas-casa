/** Cookie que guarda para onde voltar depois do link mágico. */
export const NEXT_COOKIE = "auth_next";

/**
 * Aceita só caminhos internos. Concatenar `origin + next` sem checar permite
 * sair do app (ex.: next="@outro.site").
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/")) return "/";
  const base = "http://interno.invalid";
  const url = new URL(next, base);
  if (url.origin !== base) return "/";
  return `${url.pathname}${url.search}`;
}

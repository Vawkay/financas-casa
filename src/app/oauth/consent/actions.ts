"use server";

import { redirect } from "next/navigation";
import { loadAuthorization } from "./authorization";

/** Aprova ou nega o pedido. Revalida tudo no servidor antes de decidir. */
export async function decideAuthorization(formData: FormData) {
  const id = String(formData.get("authorization_id") ?? "");
  const approve = formData.get("decision") === "approve";

  const result = await loadAuthorization(id);
  if (result.kind === "redirect") redirect(result.url);
  if (result.kind === "error") {
    redirect(`/oauth/consent?authorization_id=${encodeURIComponent(id)}`);
  }

  const oauth = result.supabase.auth.oauth;
  const { data, error } = approve
    ? await oauth.approveAuthorization(id, { skipBrowserRedirect: true })
    : await oauth.denyAuthorization(id, { skipBrowserRedirect: true });
  if (error || !data) throw new Error("Não foi possível concluir a autorização");

  redirect(data.redirect_url);
}

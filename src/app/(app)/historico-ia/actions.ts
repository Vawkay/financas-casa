"use server";

import { revalidatePath } from "next/cache";
import { ChangeError, undoChange } from "@/lib/ai-changes";
import { requireUser } from "@/lib/auth";

export async function undoAiChange(id: string) {
  const user = await requireUser();
  try {
    await undoChange(user.id, id);
  } catch (error) {
    if (error instanceof ChangeError) return { ok: false, message: error.message };
    console.error("Desfazer:", error);
    return { ok: false, message: "Não foi possível desfazer." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Desfeito." };
}

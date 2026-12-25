"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth";
import { UserFacingError } from "@/server/services/trails";
import { deleteProfilePhoto, saveProfilePhoto } from "@/server/services/profile-photo";

export type RespostaFoto = { ok: true; url: string | null } | { ok: false; error: string };

export async function salvarFotoAction(form: FormData): Promise<RespostaFoto> {
  const user = await requireUser();
  try {
    const url = await saveProfilePhoto(user.id, form.get("foto"));
    revalidatePath("/perfil");
    return { ok: true, url };
  } catch (e) {
    return { ok: false, error: e instanceof UserFacingError ? e.message : "Não foi possível salvar a foto agora." };
  }
}

export async function removerFotoAction(): Promise<RespostaFoto> {
  const user = await requireUser();
  try {
    await deleteProfilePhoto(user.id);
    revalidatePath("/perfil");
    return { ok: true, url: null };
  } catch {
    return { ok: false, error: "Não foi possível remover a foto agora." };
  }
}

import "server-only";
import sharp from "sharp";
import { UserFacingError } from "@/server/services/trails";
import { createAdminClient } from "@/server/supabase";

/**
 * Foto do crachá, enviada pelo aluno. Fica no bucket privado `avatar-personalizado`, na pasta dele, e só é entregue por link temporário na
 * própria página de Perfil. O nome do arquivo já diz que é a foto: não precisa de coluna no banco.
 */
const BUCKET = "avatar-personalizado", PREFIXO = "foto-perfil-", LARGURA = 960, ALTURA = 888;
export const FOTO_MAX = 8 * 1024 * 1024;

async function arquivos(userId: string): Promise<string[]> {
  const { data, error } = await createAdminClient().storage.from(BUCKET).list(userId, { search: PREFIXO, limit: 100, sortBy: { column: "name", order: "desc" } });
  if (error) throw new Error(error.message);
  return (data ?? []).filter((f) => f.name.startsWith(PREFIXO)).map((f) => `${userId}/${f.name}`).sort().reverse();
}
async function link(path: string): Promise<string> {
  const { data, error } = await createAdminClient().storage.from(BUCKET).createSignedUrl(path, 6 * 3600);
  if (error || !data) throw new Error(error?.message ?? "link da foto indisponível");
  return data.signedUrl;
}

export async function getProfilePhoto(userId: string): Promise<string | null> {
  const [path] = await arquivos(userId);
  return path ? link(path) : null;
}

/** Confere que é imagem de verdade e regrava em WebP: o arquivo original (com local e aparelho nos metadados) não é guardado. */
export async function saveProfilePhoto(userId: string, file: unknown): Promise<string> {
  if (!(file instanceof File) || file.size === 0) throw new UserFacingError("Escolha uma foto.", "validation");
  if (file.size > FOTO_MAX) throw new UserFacingError("A foto passa de 8 MB. Escolha uma menor.", "validation");
  let buf: Buffer;
  try {
    buf = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 }).rotate().resize(LARGURA, ALTURA, { fit: "cover" }).webp({ quality: 86 }).toBuffer();
  } catch {
    throw new UserFacingError("Não consegui abrir essa imagem. Use JPG, PNG ou WEBP.", "validation");
  }
  const antigas = await arquivos(userId), path = `${userId}/${PREFIXO}${Date.now()}.webp`, st = createAdminClient().storage.from(BUCKET);
  const up = await st.upload(path, buf, { contentType: "image/webp", upsert: false });
  if (up.error) throw new Error(up.error.message);
  if (antigas.length) await st.remove(antigas);
  return link(path);
}

export async function deleteProfilePhoto(userId: string): Promise<void> {
  const l = await arquivos(userId); if (!l.length) return;
  const { error } = await createAdminClient().storage.from(BUCKET).remove(l);
  if (error) throw new Error(error.message);
}

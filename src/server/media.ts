import "server-only";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { url } from "./session";
const bucket = (post = false) =>
  createClient(
    url,
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  ).storage.from(post ? "discussion-images" : "avatars");
export async function upload(file: File, owner: string, post = false) {
  if (
    file.size > 2097152 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw Error();
  const image = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 16000000,
    failOn: "warning",
  });
  const meta = await image.metadata();
  if ("image/" + meta.format !== file.type || (meta.pages || 1) > 1)
    throw Error();
  const body = await image
    .rotate()
    .resize(
      post
        ? { width: 1280, height: 1280, fit: "inside", withoutEnlargement: true }
        : { width: 384, height: 384 },
    )
    .webp({ quality: 82 })
    .toBuffer();
  const path = owner + "/" + crypto.randomUUID() + ".webp";
  const { error } = await bucket(post).upload(path, body, {
    contentType: "image/webp",
    cacheControl: "0",
  });
  if (error) throw Error();
  return path;
}
export async function discard(path: string, post = false) {
  await bucket(post).remove([path]);
}
export async function signed(photo?: string, post = false) {
  if (!photo) return;
  return (await bucket(post).createSignedUrl(photo, 60)).data?.signedUrl;
}

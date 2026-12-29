import "server-only";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { url } from "./session";
const bucket = () =>
  createClient(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from("avatars");
export async function upload(file: File, owner: string) {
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
    .resize(384, 384)
    .webp({ quality: 82 })
    .toBuffer();
  const path = owner + "/" + crypto.randomUUID() + ".webp";
  const { error } = await bucket().upload(path, body, {
    contentType: "image/webp",
    cacheControl: "0",
  });
  if (error) throw Error();
  return path;
}
export async function discard(path: string) {
  await bucket().remove([path]);
}
export async function signed(photo?: string) {
  if (!photo) return;
  return (await bucket().createSignedUrl(photo, 60)).data?.signedUrl;
}

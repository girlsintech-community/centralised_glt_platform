"use server";
import { member } from "./session";
import { revalidatePath } from "next/cache";
import { opSchema, parseCommand } from "@/domain/community";
import { upload, discard } from "./media";
export async function communityAction(_: string, form: FormData) {
  const { client, user } = await member();
  const op = opSchema.safeParse(form.get("op"));
  if (!op.success) return "Unknown action.";
  const parsed = parseCommand(op.data, Object.fromEntries(form));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return issue.path.length
      ? "Please check " + issue.path[0].toString() + " and try again."
      : issue.message;
  }
  const d = parsed.data as Record<string, unknown>;
  const image = form.get("image");
  let path: string | undefined;
  if (op.data === "post" && image instanceof File && image.size) {
    if ((await client.rpc("community_write", { op: "upload", d: {} })).error)
      return "Try uploading again in a minute.";
    try {
      path = await upload(image, user.id, true);
      d.photo = path;
    } catch {
      return "Use one PNG, JPEG or WebP image under 2 MB and 16 megapixels.";
    }
  }
  const { error } = await client.rpc("community_write", { op: op.data, d });
  if (error) {
    if (path) await discard(path, true);
    if (error.message === "slow_down")
      return "Please wait a minute before trying again.";
    if (error.code === "23505")
      return "That entry already exists. Refresh or use a different slug.";
    if (error.code === "42501")
      return "This action is unavailable. Check membership, visibility or the current status.";
    return "Check the fields and try again.";
  }
  revalidatePath("/", "layout");
  return "Saved.";
}

"use server";
import { member, staff } from "./session";
import {
  change,
  username,
  canChange,
  consent,
  privacySchema,
  profileSchema,
  toggles,
} from "@/domain/member";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { upload, discard } from "./media";
import { z } from "zod";

export async function checkUsername(value: string) {
  const result = username.safeParse(value);
  if (!result.success) return false;
  const { client } = await member(false);
  return (await client.rpc("available", { handle: result.data })).data === true;
}
export async function saveProfile(_: string, form: FormData) {
  const { client, user, access } = await member(false);
  const parsed = profileSchema.safeParse({
    ...Object.fromEntries(form),
    goals: form.getAll("goals"),
    interests: form.getAll("interests"),
  });
  if (!parsed.success)
    return (
      "Check your " +
      parsed.error.issues[0].path[0].toString().replaceAll("_", "") +
      " and try again."
    );
  const accepted = consent.safeParse({
    privacy: form.has("privacy"),
    eligibility: form.has("eligibility"),
    guidelines: form.has("guidelines"),
  });
  if (!access.complete && !accepted.success)
    return "Please review all three confirmations.";
  const { data: old, error: readError } = await client.rpc("my_profile");
  if (readError) return "Unable to load profile.";
  let photo = form.has("remove") ? null : old?.photo;
  const file = form.get("photo");
  if (file instanceof File && file.size) {
    try {
      photo = await upload(file, user.id);
    } catch {
      return "Use a valid PNG, JPEG or WebP under 2 MB and 16 megapixels.";
    }
  }
  const { error } = await client.rpc("save_profile", {
    d: { ...parsed.data, ...accepted.data, photo },
  });
  if (error) {
    if (photo && photo !== old?.photo) await discard(photo);
    if (error.message === "change restricted")
      return "Confirm the old username and wait 30 days between changes.";
    if (error.code === "23505" || error.message === "unavailable")
      return "This username isn’t available.";
    return "Could not save. Review your profile and try again.";
  }
  if (old?.photo && photo !== old.photo) await discard(old.photo);
  revalidatePath("/", "layout");
  redirect(access.complete ? "/profile?saved=1" : "/home");
}
export async function savePrivacy(_: string, form: FormData) {
  const { client } = await member();
  const parsed = privacySchema.safeParse({
    ...Object.fromEntries(form),
    ...Object.fromEntries(Object.keys(toggles).map((k) => [k, form.has(k)])),
  });
  if (
    !parsed.success ||
    (await client.rpc("save_privacy", { d: parsed.data })).error
  )
    return "Could not save your privacy settings.";
  revalidatePath("/privacy");
  return "Settings saved.";
}
export async function saveChecklist(form: FormData) {
  const { client } = await member();
  const items = z
    .array(z.coerce.number().int().min(0).max(5))
    .max(6)
    .parse(form.getAll("item"));
  if ((await client.rpc("save_checklist", { items })).error) throw Error();
  revalidatePath("/home");
}
export async function requestDeletion(form: FormData) {
  const { client } = await member(false);
  if (
    form.get("confirm") !== "DELETE" ||
    (await client.rpc("request_deletion")).error
  )
    redirect("/account?error=1");
  await client.auth.signOut({ scope: "global" });
  redirect("/?requested=1");
}
export async function adminChange(_: string, form: FormData) {
  const { client, access } = await staff();
  const parsed = change.safeParse({
    ...Object.fromEntries(form),
    scope: form.get("scope") || null,
  });
  if (
    !parsed.success ||
    !canChange(access.capabilities, parsed.data.op, parsed.data.val)
  )
    return "Check the action, reason and scope.";
  if ((await client.rpc("admin_change", parsed.data)).error)
    return "Change denied or already applied.";
  revalidatePath("/admin");
  return "Change recorded.";
}

"use server";
import { redirect } from "next/navigation";
import { googleEnabled } from "./google";
import { registrationIssue, googleOptions } from "@/domain/auth";
import { passwordSchema } from "@/domain/password";
import { z } from "zod";
import { db, origin, current, key, url } from "./session";
export async function authenticate(_: string, form: FormData) {
  if (!key || !url) return "Sign-in is unavailable. Please try again later.";
  const client = await db();
  const intent = form.get("intent");
  const email = z.email().max(254).safeParse(form.get("email"));
  const password = passwordSchema.safeParse(form.get("password"));
  const token = z
    .string()
    .regex(/^\d{6}$/)
    .safeParse(form.get("token"));
  const captchaToken = form.get("cf-turnstile-response")?.toString();
  const fail =
    "We couldn’t sign you in. Check your details or try again later.";
  if (intent === "google") {
    if (!googleEnabled())
      return "Google sign-in is unavailable. Please check the site configuration.";
    const result = await client.auth.signInWithOAuth(googleOptions(origin));
    if (result.error)
      console.warn("Google authorization failed", {
        code: result.error.code,
        status: result.error.status,
      });
    if (
      result.data.url &&
      new URL(result.data.url).origin === new URL(url).origin
    )
      redirect(result.data.url);
    return fail;
  }
  if (!email.success) return "Enter a valid email address.";
  if (process.env.TURNSTILE_SITE_KEY && !captchaToken)
    return "Please finish the security check.";
  if (intent === "resend") {
    const { error } = await client.auth.resend({
      type: "signup",
      email: email.data,
      options: { captchaToken, emailRedirectTo: origin + "/auth/callback" },
    });
    if (error?.status === 429)
      return "Please wait before requesting another code.";
    return "If verification is pending, check your inbox for a new code.";
  }
  if (intent === "forgot") {
    await client.auth.resetPasswordForEmail(email.data, { captchaToken });
    redirect("/reset");
  }
  if (intent === "verify" || intent === "reset") {
    if (!token.success) return "Enter the six-digit code.";
    if (intent === "reset" && !password.success)
      return "Use 12–128 characters.";
    const { error } = await client.auth.verifyOtp({
      email: email.data,
      token: token.data,
      type: intent === "verify" ? "signup" : "recovery",
      options: { captchaToken },
    });
    if (error) return "Invalid or expired code. Please try again.";
    if (intent === "reset" && password.success) {
      const result = await client.auth.updateUser({ password: password.data });
      await client.auth.signOut({ scope: "global" });
      if (result.error)
        return "Unable to update your password. Request another code.";
      redirect("/login?reset=1");
    }
    redirect("/home");
  }
  if (!password.success) return "Use 12–128 characters.";
  const args = {
    email: email.data,
    password: password.data,
    options: { captchaToken },
  };
  if (intent === "register") {
    const { data, error } = await client.auth.signUp({
      ...args,
      options: { captchaToken, emailRedirectTo: origin + "/auth/callback" },
    });
    if (error) {
      const issue = registrationIssue(error.code, error.status);
      if (issue) {
        console.warn("Registration rejected", {
          code: error.code,
          status: error.status,
        });
        return issue;
      }
    }
    if (data.session) redirect("/home");
    redirect("/verify");
  }
  if (intent !== "login" || (await client.auth.signInWithPassword(args)).error)
    return fail;
  redirect("/home");
}
export async function signOut(form: FormData) {
  const client = await db();
  const { error } = await client.auth.signOut({
    scope: form.get("all") ? "global" : "local",
  });
  if (error) redirect("/account?error=1");
  redirect("/");
}
export async function mfa(
  _: { message: string; secret?: string; id?: string },
  form: FormData,
) {
  const user = await current();
  if (!user?.access.active) redirect("/login");
  const client = user.client.auth.mfa;
  if (form.get("setup")) {
    const { data, error } = await client.enroll({
      factorType: "totp",
      issuer: "Girls Leading Tech",
    });
    if (!error)
      return {
        message:
          "Enter this secret in your authenticator app, then confirm below.",
        secret: data.totp.secret,
        id: data.id,
      };
  } else {
    const factorId = z.uuid().safeParse(form.get("factor"));
    const code = z
      .string()
      .regex(/^\d{6}$/)
      .safeParse(form.get("code"));
    if (
      factorId.success &&
      code.success &&
      !(
        await client.challengeAndVerify({
          factorId: factorId.data,
          code: code.data,
        })
      ).error
    )
      redirect("/account");
  }
  return {
    message: "Could not verify. Try again.",
    id: form.get("factor")?.toString(),
  };
}

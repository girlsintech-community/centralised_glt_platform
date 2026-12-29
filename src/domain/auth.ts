export function registrationIssue(code?: string, status?: number) {
  if (code === "user_already_exists" || code === "email_exists") return null;
  if (code === "weak_password") return "Please choose a stronger password.";
  if (code === "captcha_failed")
    return "The security check expired. Please try again.";
  if (code === "validation_failed" || code === "email_address_invalid")
    return "Check your email address and password.";
  if (status === 429 || code?.startsWith("over_"))
    return "Please wait before requesting another code.";
  return "Registration is temporarily unavailable. Please try again later.";
}
export function appOrigin(value?: string) {
  if (!value) return "http://localhost:3000";
  const parsed = new URL(value);
  if (
    (parsed.protocol !== "https:" &&
      !(
        parsed.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname)
      )) ||
    parsed.pathname !== "/" ||
    parsed.search ||
    parsed.hash ||
    parsed.username ||
    parsed.password
  )
    throw Error("Invalid APP_URL");
  return parsed.origin;
}

export function googleOptions(origin: string) {
  return {
    provider: "google" as const,
    options: {
      redirectTo: appOrigin(origin) + "/auth/callback",
      skipBrowserRedirect: true,
    },
  };
}

import { headers } from "next/headers";
import Link from "next/link";
import { Challenge } from "./Challenge";
import { Heart } from "./Pixel";
import { authenticate } from "@/server/auth";
import { Action } from "./Forms";
const labels = {
  resend: [
    "Request a new code",
    "Use the email address you registered with.",
    "Resend code",
  ],
  register: [
    "Join Girls Leading Tech",
    "Start with your email. Your profile will be private by default.",
    "Create account",
  ],
  login: ["Welcome back", "Log in to your community.", "Log in"],
  verify: [
    "Check your email",
    "If registration is available, a six-digit code will arrive shortly. Enter it within ten minutes. If you received a verification link instead, open it in this browser.",
    "Verify email",
  ],
  forgot: [
    "Reset your password",
    "Enter your email to request a one-time code.",
    "Send code",
  ],
  reset: [
    "Choose a new password",
    "If your email matches an account, use the six-digit code sent to your inbox.",
    "Reset password",
  ],
};
export async function Auth({ intent }: { intent: keyof typeof labels }) {
  const [title, subtitle, submit] = labels[intent];
  const sitekey = process.env.TURNSTILE_SITE_KEY;
  const nonce = (await headers()).get("x-nonce") || undefined;
  const showGoogle = intent === "register" || intent === "login";
  return (
    <div className="backdrop">
      <section className="panel narrow stack">
        <Heart />
        <h1>{title}</h1>
        <p>{subtitle}</p>
        <Action run={authenticate} submit={submit}>
          <input type="hidden" name="intent" value={intent} />
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          {(intent === "verify" || intent === "reset") && (
            <label>
              Verification code
              <input
                name="token"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                pattern="[0-9]{6}"
              />
            </label>
          )}
          {intent !== "forgot" &&
            intent !== "resend" &&
            intent !== "verify" && (
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  minLength={12}
                  maxLength={128}
                  required
                  autoComplete={
                    intent === "login" ? "current-password" : "new-password"
                  }
                />
                <small>12 to 128 characters</small>
              </label>
            )}
          {intent === "login" && <Link href="/forgot">Forgot password?</Link>}
          {sitekey && <Challenge sitekey={sitekey} nonce={nonce} />}
        </Action>
        {showGoogle && (
          <Action
            secondary
            run={authenticate}
            submit={
              intent === "register"
                ? "Sign up with Google"
                : "Continue with Google"
            }
          >
            <input type="hidden" name="intent" value="google" />
          </Action>
        )}
        {intent === "login" ? (
          <p>
            New here? <Link href="/register">Join the community</Link>
          </p>
        ) : (
          <Link href="/login">Back to log in</Link>
        )}
        {intent === "verify" && (
          <Link href="/resend">Request another code</Link>
        )}
        {intent === "resend" && <Link href="/verify">Enter your code</Link>}
        {intent === "register" && (
          <Link href="/verify">Already have a code?</Link>
        )}
      </section>
    </div>
  );
}

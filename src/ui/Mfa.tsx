"use client";
import { mfa } from "@/server/auth";
import { useActionState } from "react";
export function Mfa({ factor }: { factor?: string }) {
  const [state, action, pending] = useActionState(mfa, {
    message: "",
    id: undefined,
  });
  return (
    <form action={action} className="stack">
      <p role="status">{state.message}</p>
      {state.secret && <code>{state.secret}</code>}
      {factor || state.id ? (
        <>
          <input type="hidden" name="factor" value={factor || state.id} />
          <label>
            Authenticator code
            <input
              name="code"
              required
              pattern="[0-9]{6}"
              autoComplete="one-time-code"
              inputMode="numeric"
            />
          </label>
          <button disabled={pending} className="btn">
            Verify
          </button>
        </>
      ) : (
        <button
          className="btn secondary"
          disabled={pending}
          name="setup"
          value="1"
        >
          Set up authenticator
        </button>
      )}
    </form>
  );
}

"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { passwordAdvice } from "@/domain/password";

export function PasswordInput({
  intent,
}: {
  intent: "register" | "login" | "reset";
}) {
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const hint = intent !== "login";
  return (
    <div className="password-field">
      <label htmlFor="account-password">Password</label>
      <div className="password-control">
        <input
          id="account-password"
          type={visible ? "text" : "password"}
          name="password"
          minLength={intent === "login" ? undefined : 12}
          maxLength={128}
          required
          autoComplete={
            intent === "login" ? "current-password" : "new-password"
          }
          aria-describedby={hint ? "password-advice" : undefined}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <button
          className="password-toggle"
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {visible ? (
            <EyeOff size={19} aria-hidden="true" />
          ) : (
            <Eye size={19} aria-hidden="true" />
          )}
        </button>
      </div>
      {hint && (
        <small id="password-advice" aria-live="polite">
          {passwordAdvice(value)}
        </small>
      )}
    </div>
  );
}

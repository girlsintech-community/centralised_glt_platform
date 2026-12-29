"use client";
import { useActionState, startTransition } from "react";
export function Action({
  run,
  children,
  submit,
  hideSubmit,
  secondary,
}: {
  hideSubmit?: boolean;
  secondary?: boolean;
  run: (prev: string, form: FormData) => Promise<string>;
  children: React.ReactNode;
  submit: string;
}) {
  const [message, action, busy] = useActionState(run, "");
  return (
    <form
      method="post"
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      {children}
      {message && (
        <p
          role="status"
          className={/saved|recorded/.test(message) ? "success" : "error"}
        >
          {message}
        </p>
      )}
      {!hideSubmit && (
        <button className={secondary ? "btn secondary" : "btn"} disabled={busy}>
          {busy ? "Please wait…" : submit}
        </button>
      )}
    </form>
  );
}
export function Field({
  name,
  label,
  initial,
  max = 80,
  optional = false,
  type = "text",
}: {
  name: string;
  label: string;
  initial?: string;
  max?: number;
  optional?: boolean;
  type?: string;
}) {
  return (
    <label>
      {label}
      <input
        type={type}
        name={name}
        required={!optional}
        maxLength={max}
        defaultValue={initial}
      />
    </label>
  );
}
export function Select({
  name,
  label,
  options,
  initial,
}: {
  name: string;
  label: string;
  options: readonly string[];
  initial?: string;
}) {
  return (
    <label>
      {label}
      <select required name={name} defaultValue={initial || ""}>
        {!initial && (
          <option value="" disabled>
            Choose one
          </option>
        )}
        {options.map((item) => (
          <option key={item} value={item}>
            {item.replace("_", " & ")}
          </option>
        ))}
      </select>
    </label>
  );
}

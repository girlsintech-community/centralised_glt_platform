"use client";
import { startTransition, useActionState, useRef, useEffect } from "react";
import { communityAction } from "@/server/community-actions";
import type { Operation } from "@/domain/community";
export function Command({
  op,
  label,
  values = {},
  children,
}: {
  op: Operation;
  label: string;
  values?: Record<string, string>;
  children?: React.ReactNode;
}) {
  const [state, run, busy] = useActionState(
    async (prev: { message: string; count: number }, form: FormData) => ({
      message: await communityAction(prev.message, form),
      count: prev.count + 1,
    }),
    { message: "", count: 0 },
  );
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.message === "Saved.") {
      ref.current?.reset();
    }
  }, [state]);
  return (
    <form
      ref={ref}
      className={children ? "stack command" : "quick"}
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}
    >
      <input type="hidden" name="op" value={op} />
      {Object.entries(values).map(([key, value]) => (
        <input key={key} type="hidden" name={key} value={value} />
      ))}
      {children}
      <button className={children ? "btn" : "small-action"} disabled={busy}>
        {busy ? "Saving…" : label}
      </button>
      {state.message && (
        <small
          role="status"
          className={state.message === "Saved." ? "success" : "error"}
        >
          {state.message}
        </small>
      )}
    </form>
  );
}

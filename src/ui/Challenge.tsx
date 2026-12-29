"use client";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
declare global {
  interface Window {
    turnstile?: {
      render(
        node: HTMLElement,
        options: { sitekey: string; size: string },
      ): string;
      remove(id: string): void;
      reset(id: string): void;
    };
  }
}
export function Challenge({
  sitekey,
  nonce,
}: {
  sitekey: string;
  nonce?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const api = window.turnstile;
    const node = host.current;
    if (!ready || !api || !node) return;
    const widget = api.render(node, { sitekey, size: "flexible" });
    const form = node.closest("form");
    // Snapshot the response into FormData first. A retry requires a fresh token.
    const reset = () => queueMicrotask(() => api.reset(widget));
    form?.addEventListener("submit", reset);
    return () => {
      form?.removeEventListener("submit", reset);
      api.remove(widget);
    };
  }, [sitekey, ready]);
  return (
    <>
      <Script
        nonce={nonce}
        onReady={() => setReady(true)}
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
      />
      <div ref={host} />
    </>
  );
}

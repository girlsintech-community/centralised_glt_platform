"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Monitor, Moon, Sun, Menu, X, ArrowRight } from "lucide-react";
import { useState, useEffect, useRef } from "react";
const themes = ["system", "light", "dark"];
export function Navigation({
  member,
  admin,
  signedIn,
  safety,
}: {
  member: boolean;
  admin: boolean;
  signedIn: boolean;
  safety: boolean;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open) menu.current?.querySelector("a")?.focus();
  }, [open]);
  const [mode, setMode] = useState("system");
  const path = usePathname();
  useEffect(() => {
    const saved = localStorage.getItem("glt-mode");
    if (saved && themes.includes(saved)) queueMicrotask(() => setMode(saved));
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  useEffect(() => {
    document.documentElement.dataset.mode = mode;
  }, [mode]);
  const links = member
    ? [
        ["Home", "/home"],
        ["Connect", "/connect"],
        ["Groups", "/groups"],
        ["Events", "/events"],
        ["Profile", "/profile"],
        ["Feed", "/feed", "mobile"],
        ["Team Finder", "/teams", "mobile"],
        ["My Journey", "/journey", "mobile"],
        ["Notifications", "/notifications", "mobile"],
        ["Privacy", "/privacy", "mobile"],
        ["Account", "/account", "mobile"],
        ...(safety ? [["Safety", "/safety", "mobile"]] : []),
        ...(admin ? [["Admin", "/admin"]] : []),
      ]
    : [
        ["Home", "/"],
        ["Community", "/#community"],
        ["FAQs", "/#faq"],
      ];
  const Icon = mode === "dark" ? Sun : mode === "light" ? Monitor : Moon;
  const next = themes[(themes.indexOf(mode) + 1) % themes.length];
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <div className="wrap bar">
        <Link
          href={member ? "/home" : "/"}
          className="brand"
          onClick={() => setOpen(false)}
        >
          <Image unoptimized src="/glt-192.png" alt="" width={46} height={46} />
          Girls Leading Tech
        </Link>
        <nav
          ref={menu}
          id="menu"
          aria-label="Main"
          className={open ? "shown" : ""}
        >
          {links.map(([title, href, display]) => (
            <Link
              key={title}
              className={display}
              href={href}
              aria-current={path === href ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {title}
            </Link>
          ))}
        </nav>
        <div className="actions">
          <button
            className="icon"
            title={mode + " theme · switch to " + next}
            aria-label={"Theme: " + mode + ". Switch to " + next}
            onClick={() => {
              localStorage.setItem("glt-mode", next);
              setMode(next);
            }}
          >
            <Icon size={21} />
          </button>
          {signedIn ? (
            !member && (
              <Link className="btn" href="/account">
                Account
              </Link>
            )
          ) : (
            <>
              <Link className="signin" href="/login">
                Log in
              </Link>
              <Link className="btn join" href="/register">
                Join now <ArrowRight size={18} />
              </Link>
            </>
          )}
          <button
            ref={trigger}
            className="icon mobile"
            aria-expanded={open}
            aria-controls="menu"
            aria-label="Menu"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { signInWithGoogle, signOut, useUser } from "@/lib/auth";

const links = [
  { href: "/priorities", label: "Priorities" },
  { href: "/subjects", label: "Subjects" },
  { href: "/explore", label: "Questions" },
  { href: "/insights", label: "Insights" },
  { href: "/overlaps", label: "Overlaps" },
  { href: "/drift", label: "Drift" },
  { href: "/packs", label: "Packs" },
];

export function SiteHeader() {
  const { user, loading, configured } = useUser();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-[var(--z-sticky-nav)] border-b border-ink bg-paper">
      <div className="container-page flex min-h-16 items-center justify-between gap-6">
        <Link href="/" className="whitespace-nowrap text-lg font-bold tracking-tight">
          NEET PG Priorities
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              className="rounded-[10px] px-3 py-2 text-[0.9375rem] text-ink-2 transition-colors hover:bg-paper-2 aria-[current=page]:font-semibold aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {configured && !loading && (
            <button
              type="button"
              onClick={() => (user ? signOut() : signInWithGoogle())}
              className="btn btn-quiet max-sm:hidden"
            >
              {user ? "Sign out" : "Sign in"}
            </button>
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((v) => !v)}
            className="btn btn-quiet lg:hidden"
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
      <nav
        id="mobile-nav"
        aria-label="Main"
        hidden={!open}
        className="container-page border-t border-rule pb-4 lg:hidden"
      >
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={isActive(l.href) ? "page" : undefined}
            className="block border-b border-rule-2 py-3 aria-[current=page]:font-semibold aria-[current=page]:text-accent"
          >
            {l.label}
          </Link>
        ))}
        {configured && !loading && (
          <button
            type="button"
            onClick={() => (user ? signOut() : signInWithGoogle())}
            className="btn btn-quiet mt-4 w-full sm:hidden"
          >
            {user ? "Sign out" : "Sign in"}
          </button>
        )}
      </nav>
    </header>
  );
}

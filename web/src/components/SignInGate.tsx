"use client";

import { signInWithGoogle, useUser } from "@/lib/auth";
import type { ReactNode } from "react";

/** Soft gate: shows children always, plus a sign-in nudge when logged out. */
export function SignInGate({
  children,
  soft = false,
  message = "Sign in with Google to see similar questions and download revision packs.",
}: {
  children?: ReactNode;
  soft?: boolean;
  message?: string;
}) {
  const { user, loading, configured } = useUser();

  // Without auth configured there is nothing to sign in to, so nothing is gated.
  if (!configured) return <>{children}</>;

  if (loading) {
    return soft ? <>{children}</> : <p className="text-muted">Checking your sign-in</p>;
  }

  if (!user) {
    return (
      <div className="grid gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-paper-2 p-6">
          <p className="max-w-[44ch] text-ink-2">{message}</p>
          <button type="button" onClick={() => signInWithGoogle()} className="btn btn-primary">
            Sign in with Google
          </button>
        </div>
        {soft ? children : null}
      </div>
    );
  }

  return <>{children}</>;
}

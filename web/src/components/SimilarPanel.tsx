"use client";

import { useEffect, useState } from "react";
import { QuestionBrief } from "@/components/QuestionCard";
import { SignInGate } from "@/components/SignInGate";
import { useUser } from "@/lib/auth";
import type { QuestionRow } from "@/lib/types";

type SimilarRow = QuestionRow & {
  rrf_score?: number;
  same_topic?: boolean;
  dense_rank?: number | null;
  sparse_rank?: number | null;
};

export function SimilarPanel({ qid }: { qid: string }) {
  const { user, configured } = useUser();
  const [rows, setRows] = useState<SimilarRow[]>([]);
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const allowLocal =
      !configured || process.env.NEXT_PUBLIC_ALLOW_LOCAL_EXPLORE === "1";
    if (configured && !user && !allowLocal) return;

    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/similar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ qid, k: 8 }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Similar search failed");
        if (!cancelled) setRows(data.results || []);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Similar search failed");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [qid, user, configured]);

  return (
    <section className="grid gap-4" aria-busy={loading}>
      <h2>Similar past questions</h2>
      <SignInGate message="Sign in to find past questions like this one.">
        {error ? (
          <p className="text-error">{error}. Reload the page to try again.</p>
        ) : loading ? (
          <ul className="ledger" aria-label="Finding similar questions">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="grid gap-2 py-4">
                <span className="block h-4 w-32 bg-paper-3" />
                <span className="block h-4 w-full bg-paper-3" />
                <span className="block h-4 w-2/3 bg-paper-3" />
              </li>
            ))}
          </ul>
        ) : rows.length === 0 ? (
          <p className="text-muted">No similar questions found.</p>
        ) : (
          <ul className="ledger">
            {rows.map((r) => (
              <li key={r.qid}>
                <QuestionBrief
                  q={r}
                  answer
                  meta={
                    r.same_topic ? (
                      <span className="tag tag-in">Same topic</span>
                    ) : (
                      <span className="tag">{r.topic_clean || r.subject_clean}</span>
                    )
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </SignInGate>
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import { QuestionBrief } from "@/components/QuestionCard";
import { useUser } from "@/lib/auth";
import type { QuestionRow } from "@/lib/types";

/** Kept for the visit, so going back to a search does not use up another one. */
const searches = new Map<string, Promise<QuestionRow[]>>();

function search(text: string, subject?: string) {
  const key = JSON.stringify([text, subject]);
  let pending = searches.get(key);
  if (!pending) {
    pending = fetch("/api/similar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, k: 20, filters: { subject } }),
    }).then(async (res) => {
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Related questions could not be loaded");
      return (data?.results ?? []) as QuestionRow[];
    });
    pending.catch(() => searches.delete(key));
    searches.set(key, pending);
  }
  return pending;
}

/** Questions on the same idea as a typed search, whatever words they use. */
export function RelatedResults({
  text,
  subject,
  exclude,
}: {
  text: string;
  subject?: string;
  exclude: string[];
}) {
  const { user } = useUser();
  const [rows, setRows] = useState<QuestionRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    search(text, subject).then(
      (found) => !cancelled && setRows(found),
      (e: Error) => !cancelled && setError(e.message),
    );
    return () => {
      cancelled = true;
    };
  }, [text, subject, user]);

  if (!user) return null;
  const listed = new Set(exclude);
  const extra = rows?.filter((r) => !listed.has(r.qid)).slice(0, 12);

  return (
    <section className="grid gap-3" aria-busy={!rows && !error}>
      <h2>Related in meaning</h2>
      {error ? (
        <p role="alert" className="text-error">{error}</p>
      ) : !extra ? (
        <p className="text-muted">Looking for related questions</p>
      ) : extra.length === 0 ? (
        <p className="text-muted">Nothing beyond the questions above.</p>
      ) : (
        <ul className="ledger">
          {extra.map((r) => (
            <li key={r.qid}>
              <QuestionBrief
                q={r}
                answer
                meta={<span className="tag">{r.topic_clean || r.subject_clean}</span>}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

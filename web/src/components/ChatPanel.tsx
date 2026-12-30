"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { SignInGate } from "@/components/SignInGate";
import { MAX_CHAT_INPUT, type ChatEvent, type ChatSource } from "@/lib/chat-types";

type Turn = {
  question: string;
  answer: string;
  sources: ChatSource[];
  verified: boolean;
  error?: string;
};

const STARTERS = [
  "Give me a hint",
  "Explain the answer",
  "Why are the other options wrong?",
  "How is this topic usually asked?",
];

/** **bold** and [2] citations; [2, 3] becomes two links. */
function inline(text: string, sources: ChatSource[]): ReactNode[] {
  return text.split(/(\*\*.+?\*\*|\[\d+(?:,\s*\d+)*\])/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={i} className="font-semibold">{inline(part.slice(2, -2), sources)}</strong>;
    }
    if (!/^\[[\d,\s]+\]$/.test(part)) return part;
    return part.match(/\d+/g)!.map((n) => {
      const source = sources.find((s) => s.n === Number(n));
      // A number that was never offered is not a source, so it is dropped.
      return source ? (
        <Link
          key={`${i}-${n}`}
          href={`/explore/${source.qid}`}
          title={source.text}
          aria-label={`Past question ${n}${source.year ? `, ${source.year}` : ""}`}
          className="link num mx-0.5 text-sm"
        >
          [{n}]
        </Link>
      ) : null;
    });
  });
}

/** Models sometimes write $\text{K}^+$ even when told not to. */
function plainMaths(text: string) {
  return text.replace(/\$([^$\n]{1,80})\$/g, (_, m: string) =>
    m.replace(/\\(?:text|mathrm)\{([^}]*)\}/g, "$1").replace(/[\^_{}\\]/g, ""),
  );
}

function Answer({ text, sources }: { text: string; sources: ChatSource[] }) {
  const blocks: ReactNode[] = [];
  const lines = plainMaths(text).split("\n");
  for (let i = 0; i < lines.length; ) {
    const bullet = /^\s*(?:[-*•]|\d+[.)])\s+/;
    if (!lines[i].trim()) {
      i++;
    } else if (bullet.test(lines[i])) {
      const start = i;
      const items: string[] = [];
      while (i < lines.length && bullet.test(lines[i])) items.push(lines[i++].replace(bullet, ""));
      blocks.push(
        <ul key={start} className="grid list-disc gap-1 pl-5">
          {items.map((t, n) => <li key={n}>{inline(t, sources)}</li>)}
        </ul>,
      );
    } else {
      blocks.push(<p key={i}>{inline(lines[i].replace(/^#+\s*/, ""), sources)}</p>);
      i++;
    }
  }
  return <div className="grid max-w-[65ch] gap-3">{blocks}</div>;
}

function Sources({ turn }: { turn: Turn }) {
  const cited = new Set(
    [...turn.answer.matchAll(/\[([\d,\s]+)\]/g)].flatMap((m) => m[1].split(",").map(Number)),
  );
  const used = turn.sources.filter((s) => cited.has(s.n));
  if (!used.length) return null;
  return (
    <ul className="grid gap-1 text-sm text-muted" aria-label="Past questions cited">
      {used.map((s) => (
        <li key={s.n} className="grid grid-cols-[1.75rem_2.75rem_minmax(0,1fr)]">
          <span className="num">[{s.n}]</span>
          <span className="num">{s.year}</span>
          <Link href={`/explore/${s.qid}`} className="truncate hover:text-accent">{s.text}</Link>
        </li>
      ))}
    </ul>
  );
}

export function ChatPanel({ qid, hasKey }: { qid: string; hasKey: boolean }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);

  // Leaving the page stops the answer, so nobody pays for text no one reads.
  useEffect(() => () => abort.current?.abort(), []);

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    const history = turns
      .filter((t) => t.answer && !t.error)
      .flatMap((t) => [
        { role: "user" as const, content: t.question },
        { role: "assistant" as const, content: t.answer },
      ]);
    const update = (change: (t: Turn) => Turn) =>
      setTurns((all) => all.map((t, i) => (i === all.length - 1 ? change(t) : t)));

    setTurns((all) => [...all, { question: text, answer: "", sources: [], verified: hasKey }]);
    setDraft("");
    setBusy(true);
    const controller = new AbortController();
    abort.current = controller;
    let finished = false;

    const handle = (event: ChatEvent) => {
      if (event.type === "sources") {
        update((t) => ({ ...t, sources: event.sources, verified: event.verified }));
      } else if (event.type === "text") {
        update((t) => ({ ...t, answer: t.answer + event.text }));
      } else {
        finished = true;
        if (event.type === "error") update((t) => ({ ...t, error: event.message }));
      }
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qid, messages: [...history, { role: "user", content: text }] }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "The study assistant is unavailable right now");
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = (buffer + value).split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) if (line) handle(JSON.parse(line) as ChatEvent);
      }
      if (!finished) throw new Error("The answer stopped early. Try asking again");
    } catch (e) {
      const stopped = controller.signal.aborted;
      update((t) => ({
        ...t,
        error: stopped ? "Stopped" : e instanceof Error ? e.message : "Something went wrong",
      }));
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void ask(draft);
  }

  return (
    <section className="grid gap-6" aria-labelledby="chat-title">
      <h2 id="chat-title">Study this question</h2>
      <SignInGate message="Sign in to ask the study assistant about this question.">
        <div className="grid gap-6">
          {!hasKey && (
            <p className="max-w-[60ch] text-ink-2">
              This paper has no answer key, so any answer here is the AI&apos;s own. Check it in a textbook.
            </p>
          )}
          {turns.length > 0 && (
            <ol className="ledger">
              {turns.map((t, i) => {
                const live = busy && i === turns.length - 1;
                return (
                  <li key={i} className="grid gap-3 py-6" aria-busy={live}>
                    <h3 className="whitespace-pre-line">{t.question}</h3>
                    {t.answer && (
                      <p className="meta">
                        {t.verified ? (
                          <span className="tag">AI answer, uses the recalled key</span>
                        ) : (
                          <span className="tag tag-on">AI answer, not verified</span>
                        )}
                      </p>
                    )}
                    {t.answer ? (
                      <Answer text={t.answer} sources={t.sources} />
                    ) : (
                      !t.error && <p className="text-muted">Reading the question</p>
                    )}
                    {!live && <Sources turn={t} />}
                    {t.error && (
                      <p role="alert" className={t.error === "Stopped" ? "text-muted" : "text-error"}>
                        {t.error}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
          <p className="sr-only" role="status">
            {busy ? "Writing an answer" : turns.length ? "Answer finished" : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            {STARTERS.filter((s) => !turns.some((t) => t.question === s)).map((s) => (
              <button key={s} type="button" disabled={busy} onClick={() => ask(s)} className="btn btn-quiet">
                {s}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <label htmlFor="chat-input" className="sr-only">
              Ask about this question
            </label>
            <input
              id="chat-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={MAX_CHAT_INPUT}
              autoComplete="off"
              placeholder="Ask about this question"
              className="field"
            />
            {busy ? (
              <button type="button" onClick={() => abort.current?.abort()} className="btn btn-quiet min-h-[44px]">
                Stop
              </button>
            ) : (
              <button type="submit" disabled={!draft.trim()} className="btn btn-primary min-h-[44px]">
                Ask
              </button>
            )}
          </form>
        </div>
      </SignInGate>
    </section>
  );
}

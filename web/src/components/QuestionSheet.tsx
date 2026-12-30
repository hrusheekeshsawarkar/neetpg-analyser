"use client";

import { useState } from "react";
import { correctOption, QuestionFigures, questionOptions } from "@/components/QuestionCard";
import type { QuestionRow } from "@/lib/types";

/** The question at reading size, with its answer held back until asked for. */
export function QuestionSheet({ q }: { q: QuestionRow }) {
  const [shown, setShown] = useState(false);
  const options = questionOptions(q);
  const correct = correctOption(q);

  return (
    <article className="grid gap-6">
      <p className="max-w-[60ch] whitespace-pre-line text-xl leading-relaxed">{q.question_text}</p>
      <QuestionFigures q={q} className="max-h-[28rem]" />
      {options.length > 0 && (
        <ol className="ledger">
          {options.map((o) => {
            const isCorrect = shown && correct?.key === o.key;
            return (
              <li
                key={o.key}
                className={`grid grid-cols-[2rem_minmax(0,1fr)_auto] items-start gap-x-2 px-2 py-3 ${
                  isCorrect ? "bg-accent-soft font-semibold text-accent-soft-ink" : ""
                }`}
              >
                <span className={isCorrect ? "" : "text-muted"}>{o.letter}</span>
                <span>{o.text}</span>
                {isCorrect && <span>Correct</span>}
              </li>
            );
          })}
        </ol>
      )}
      {correct ? (
        <button
          type="button"
          aria-pressed={shown}
          onClick={() => setShown((v) => !v)}
          className="btn btn-primary w-fit"
        >
          {shown ? "Hide answer" : "Show answer"}
        </button>
      ) : (
        <p className="text-muted">The source paper has no answer key for this question.</p>
      )}
      {shown && q.answer_note && (
        <div className="max-w-[65ch] rounded-xl bg-paper-2 p-6">
          <h2 className="text-base">Explanation</h2>
          <p className="mt-2 whitespace-pre-line text-ink-2">{q.answer_note}</p>
        </div>
      )}
    </article>
  );
}

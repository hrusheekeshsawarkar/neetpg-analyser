import Link from "next/link";
import type { ReactNode } from "react";
import { questionImageSrc } from "@/lib/question-images";
import type { QuestionRow } from "@/lib/types";

const LETTERS = ["A", "B", "C", "D"];

export function questionOptions(q: QuestionRow) {
  return [q.option_1, q.option_2, q.option_3, q.option_4]
    .map((text, i) => ({ key: String(i + 1), letter: LETTERS[i], text }))
    .filter((o) => o.text);
}

/** The option the source marks correct, or null when the paper has no key. */
export function correctOption(q: QuestionRow) {
  const answer = (q.answer_key || "").trim();
  if (!answer) return null;
  return (
    questionOptions(q).find(
      (o) => answer === o.key || answer.toLowerCase() === (o.text || "").toLowerCase(),
    ) ?? null
  );
}

export function QuestionMeta({ q, children }: { q: QuestionRow; children?: ReactNode }) {
  return (
    <p className="meta">
      <span className="num">{q.year}</span>
      {q.exam && <span>{q.exam}</span>}
      {q.subject_clean && <span>{q.subject_clean}</span>}
      {q.topic_clean && <span>{q.topic_clean}</span>}
      {q.has_image_ref && !q.images?.length && <span className="tag">Image missing</span>}
      {children}
    </p>
  );
}

export function QuestionFigures({ q, className = "" }: { q: QuestionRow; className?: string }) {
  if (!q.images?.length) return null;
  return (
    <div className="flex flex-wrap gap-3">
      {q.images.map((src) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={questionImageSrc(src)}
          alt="Figure for this question"
          loading="lazy"
          className={`max-w-full rounded-xl border border-rule bg-white object-contain ${className}`}
        />
      ))}
    </div>
  );
}

/** One question as a ruled row in a list. The stem is the link. */
export function QuestionListItem({ q, meta }: { q: QuestionRow; meta?: ReactNode }) {
  const options = questionOptions(q);
  return (
    <article className="grid gap-3 py-6">
      <QuestionMeta q={q}>{meta}</QuestionMeta>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:gap-8">
        <div className="grid content-start gap-3">
          <h3 className="max-w-[72ch] whitespace-pre-line leading-normal">
            <Link href={`/explore/${q.qid}`} className="row-link">
              {q.question_text}
            </Link>
          </h3>
          {options.length > 0 && (
            <ul className="grid gap-x-8 gap-y-1 text-[0.9375rem] text-ink-2 sm:grid-cols-2">
              {options.map((o) => (
                <li key={o.key} className="grid grid-cols-[1.25rem_minmax(0,1fr)]">
                  <span className="text-muted">{o.letter}</span>
                  <span>{o.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <QuestionFigures q={q} className="max-h-44" />
      </div>
    </article>
  );
}

/** A short row: year, tags and two lines of the stem. */
export function QuestionBrief({ q, meta, answer }: { q: QuestionRow; meta?: ReactNode; answer?: boolean }) {
  const correct = answer ? correctOption(q) : null;
  return (
    <article className="grid gap-1 py-4">
      <p className="meta">
        <span className="num">{q.year}</span>
        {meta ?? <span>{q.topic_clean}</span>}
      </p>
      <h3 className="line-clamp-3 font-normal leading-normal">
        <Link href={`/explore/${q.qid}`} className="row-link">
          {q.question_text}
        </Link>
      </h3>
      {correct && (
        <p className="text-sm text-ink-2">
          <span className="text-muted">Answer </span>
          {correct.text}
        </p>
      )}
    </article>
  );
}

import Link from "next/link";
import { BandTag } from "@/components/BandTag";
import { YearStrip, YearStripAxis } from "@/components/YearStrip";
import { subjectToSlug } from "@/lib/types";

export type PriorityRow = {
  topic: string;
  primary_subject: string;
  importance_score?: number;
  question_count?: number;
  years_since_last?: number;
  priority_band?: string;
  sparkYears?: number[];
  sparkValues?: number[];
};

function topicHref(topic: string) {
  return `/topics/${encodeURIComponent(topic)}`;
}

/**
 * Ranked topics as a ruled ledger. One markup for every width: on small
 * screens the strip drops under the topic name.
 */
export function PriorityList({
  rows,
  start = 1,
  showSubject = true,
  showBand = false,
}: {
  rows: PriorityRow[];
  start?: number;
  showSubject?: boolean;
  showBand?: boolean;
}) {
  const years = rows.find((r) => r.sparkYears)?.sparkYears ?? [];
  const cols =
    "md:grid-cols-[2.5rem_minmax(0,1fr)_10rem_5.5rem_4rem] md:gap-x-6";

  return (
    <div>
      <div className={`hidden items-end pb-2 text-sm text-muted md:grid ${cols}`} aria-hidden="true">
        <span />
        <span>Topic</span>
        <YearStripAxis years={years} />
        <span className="text-right">Questions</span>
        <span className="text-right">Score</span>
      </div>
      <ol className="ledger" start={start}>
        {rows.map((r, i) => (
          <li
            key={`${r.topic}-${r.primary_subject}`}
            className={`grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 ${cols}`}
          >
            <span className="num self-start pt-0.5 text-sm text-muted">{start + i}</span>
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Link href={topicHref(r.topic)} className="row-link">
                  {r.topic}
                </Link>
                {showBand && <BandTag band={r.priority_band} />}
              </span>
              {showSubject && (
                <Link
                  href={`/subjects/${subjectToSlug(r.primary_subject)}`}
                  className="text-sm text-muted transition-colors hover:text-accent"
                >
                  {r.primary_subject}
                </Link>
              )}
            </span>
            <span className="col-start-2 row-start-2 md:col-start-auto md:row-start-auto">
              {r.sparkYears && r.sparkValues ? (
                <YearStrip years={r.sparkYears} values={r.sparkValues} />
              ) : r.years_since_last ? (
                <span className="text-sm text-muted">Last asked {r.years_since_last}y ago</span>
              ) : null}
            </span>
            <span className="num col-start-3 row-start-1 text-right md:col-start-auto md:row-start-auto">
              {r.question_count ?? "n/a"}
              <span className="sr-only"> questions</span>
            </span>
            <span className="num col-start-3 row-start-2 text-right text-sm text-muted md:col-start-auto md:row-start-auto">
              <span className="sr-only">Score </span>
              {r.importance_score?.toFixed(1) ?? "n/a"}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

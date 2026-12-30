import Link from "next/link";
import type { ReactNode } from "react";
import { subjectToSlug } from "@/lib/types";

/** Title and note above a chart. The chart sits on the page, not in a card. */
function Figure({
  title,
  note,
  children,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="grid min-w-0 content-start gap-6">
      <div className="grid gap-1">
        <h2>{title}</h2>
        {note && <p className="max-w-[60ch] text-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function BarRows({
  rows,
}: {
  rows: Array<{ key: string; label: ReactNode; value: number; text: string }>;
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <li key={r.key} className="grid gap-1">
          <span className="flex items-baseline justify-between gap-4">
            <span className="min-w-0">{r.label}</span>
            <span className="num shrink-0 text-sm text-muted">{r.text}</span>
          </span>
          <span className="bar-track block">
            <span className="bar-fill block" style={{ width: `${(100 * r.value) / max}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

const askLabel = (t: string) => {
  const s = t.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export function SubjectShareChart({
  data,
}: {
  data: Array<{ subject: string; question_count: number; share: number }>;
}) {
  const rows = data
    .filter((d) => d.question_count > 0)
    .sort((a, b) => b.question_count - a.question_count);
  return (
    <Figure title="Questions by subject" note="Count, and share of all labelled questions.">
      <BarRows
        rows={rows.map((d) => ({
          key: d.subject,
          label: (
            <Link href={`/subjects/${subjectToSlug(d.subject)}`} className="row-link">
              {d.subject}
            </Link>
          ),
          value: d.question_count,
          text: `${d.question_count.toLocaleString("en-IN")}  ${(d.share * 100).toFixed(1)}%`,
        }))}
      />
    </Figure>
  );
}

export function AskTypeChart({ data }: { data: Array<{ ask_type: string; count: number }> }) {
  const rows = [...data].sort((a, b) => b.count - a.count).slice(0, 8);
  return (
    <Figure title="What the questions ask for">
      <BarRows
        rows={rows.map((d) => ({
          key: d.ask_type,
          label: askLabel(d.ask_type),
          value: d.count,
          text: d.count.toLocaleString("en-IN"),
        }))}
      />
    </Figure>
  );
}

/** Shared grid for the two heatmaps: one hue, share of the row or column. */
function HeatTable({
  corner,
  columns,
  rows,
}: {
  corner: string;
  columns: Array<{ key: string; label: string }>;
  rows: Array<{
    key: string;
    label: string;
    cells: Array<{ share: number; text: string; title: string }>;
  }>;
}) {
  const max = Math.max(...rows.flatMap((r) => r.cells.map((c) => c.share)), 0.0001);
  return (
    <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Scrollable table">
      <table className="w-full min-w-[46rem] border-separate border-spacing-[2px] text-sm">
        <thead>
          <tr>
            <th className="sticky left-0 bg-paper pr-4 text-left font-normal text-muted">{corner}</th>
            {columns.map((c) => (
              <th key={c.key} className="px-1 pb-1 text-center align-bottom font-normal text-muted">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th className="sticky left-0 whitespace-nowrap bg-paper pr-4 text-left font-normal">
                {r.label}
              </th>
              {r.cells.map((c, i) => {
                const t = Math.sqrt(c.share / max);
                return (
                  <td
                    key={columns[i].key}
                    title={c.title}
                    className={`num px-1 py-1.5 text-center text-xs ${
                      t > 0.72 ? "text-accent-ink" : "text-ink"
                    }`}
                    style={{
                      background: `color-mix(in oklab, var(--color-accent) ${Math.round(
                        t > 0.72 ? 78 + (t - 0.72) * 78 : t * 55,
                      )}%, var(--color-paper-2))`,
                    }}
                  >
                    {c.text}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function YearSubjectHeatmap({
  years,
  subjects,
  matrix,
}: {
  years: number[];
  subjects: string[];
  matrix: Record<string, Record<number, number>>;
}) {
  const ranked = subjects
    .map((s) => ({ s, total: years.reduce((a, y) => a + (matrix[s]?.[y] || 0), 0) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 12)
    .map((x) => x.s);
  const yearTotal = (y: number) => subjects.reduce((a, s) => a + (matrix[s]?.[y] || 0), 0) || 1;

  return (
    <Figure
      title="Subject mix across years"
      note="Question counts for the 12 largest subjects. Shade shows the share of that year’s paper, because some years have far more recalled questions than others."
    >
      <HeatTable
        corner="Subject"
        columns={years.map((y) => ({ key: String(y), label: String(y) }))}
        rows={ranked.map((s) => ({
          key: s,
          label: s,
          cells: years.map((y) => {
            const n = matrix[s]?.[y] || 0;
            const share = n / yearTotal(y);
            return { share, text: String(n), title: `${s} ${y}: ${n} questions, ${(share * 100).toFixed(1)}%` };
          }),
        }))}
      />
    </Figure>
  );
}

export function AskTypeHeatmap({
  data,
}: {
  data: Array<{ subject: string; ask_type: string; count: number }>;
}) {
  const bySubject = new Map<string, Map<string, number>>();
  const typeTotals = new Map<string, number>();
  for (const r of data) {
    const m = bySubject.get(r.subject) ?? new Map<string, number>();
    m.set(r.ask_type, (m.get(r.ask_type) || 0) + r.count);
    bySubject.set(r.subject, m);
    typeTotals.set(r.ask_type, (typeTotals.get(r.ask_type) || 0) + r.count);
  }
  const types = [...typeTotals]
    .sort((a, b) => (a[0] === "other" ? 1 : b[0] === "other" ? -1 : b[1] - a[1]))
    .map(([t]) => t);
  const rows = [...bySubject]
    .map(([subject, counts]) => ({
      subject,
      counts,
      total: [...counts.values()].reduce((a, b) => a + b, 0) || 1,
    }))
    .sort((a, b) => b.total - a.total);

  return (
    <Figure
      title="What each subject asks for"
      note="Percent of the subject’s questions that ask for a diagnosis, a drug, a mechanism and so on."
    >
      <HeatTable
        corner="Subject"
        columns={types.map((t) => ({ key: t, label: askLabel(t) }))}
        rows={rows.map((r) => ({
          key: r.subject,
          label: r.subject,
          cells: types.map((t) => {
            const share = (r.counts.get(t) || 0) / r.total;
            return {
              share,
              text: `${Math.round(share * 100)}`,
              title: `${r.subject}, ${askLabel(t).toLowerCase()}: ${(share * 100).toFixed(1)}%`,
            };
          }),
        }))}
      />
    </Figure>
  );
}

export function ConceptBars({
  groups,
}: {
  groups: Array<{ topic: string; concepts: Array<{ concept: string; count: number }> }>;
}) {
  return (
    <Figure title="Concepts asked most" note="Inside the top topics, with the number of questions on each.">
      <div className="grid gap-x-16 gap-y-10 sm:grid-cols-2">
        {groups.map((g) => (
          <div key={g.topic}>
            <h3 className="pb-2">
              <Link href={`/topics/${encodeURIComponent(g.topic)}`} className="row-link">
                {g.topic}
              </Link>
            </h3>
            <ConceptList concepts={g.concepts} />
          </div>
        ))}
      </div>
    </Figure>
  );
}

export function ConceptList({ concepts }: { concepts: Array<{ concept: string; count: number }> }) {
  return (
    <ul className="ledger">
      {concepts.map((c) => (
        <li key={c.concept} className="flex justify-between gap-4 py-2">
          <span className="min-w-0">{c.concept}</span>
          <span className="num text-muted">{c.count}</span>
        </li>
      ))}
    </ul>
  );
}

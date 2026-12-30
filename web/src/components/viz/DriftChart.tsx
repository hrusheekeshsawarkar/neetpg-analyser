import Link from "next/link";
import type { DriftRow } from "@/lib/types";

const pp = (v: number) => `${v > 0 ? "+" : v < 0 ? "\u2212" : ""}${Math.abs(v * 100).toFixed(2)}`;

/** Change in share on one shared scale: rising to the right, falling to the left. */
export function DriftChart({ rising, falling }: { rising: DriftRow[]; falling: DriftRow[] }) {
  const max = Math.max(...[...rising, ...falling].map((r) => Math.abs(r.delta_share)), 0.0001);
  const column = (title: string, note: string, rows: DriftRow[], up: boolean) => (
    <section className="grid min-w-0 content-start gap-4">
      <div>
        <h2>{title}</h2>
        <p className="text-muted">{note}</p>
      </div>
      <ul className="ledger">
        {rows.map((r) => (
          <li key={r.topic} className="grid gap-2 py-3">
            <span className="flex items-baseline justify-between gap-4">
              <Link href={`/topics/${encodeURIComponent(r.topic)}`} className="row-link min-w-0">
                {r.topic}
              </Link>
              <span className="num shrink-0 text-sm">{pp(r.delta_share)}</span>
            </span>
            <span className="bar-track block">
              <span
                className={`bar-fill block ${up ? "bar-fill-in" : ""}`}
                style={{ width: `${(100 * Math.abs(r.delta_share)) / max}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <div className="grid gap-x-16 gap-y-12 md:grid-cols-2">
      {column("Asked more often now", "Percentage points gained since the older papers", rising, true)}
      {column("Asked less often now", "Percentage points lost since the older papers", falling, false)}
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import type { OverlapRow } from "@/lib/types";
import { subjectMatrix } from "./graphData";

function cellColor(v: number, max: number) {
  if (v <= 0 || max <= 0) return "transparent";
  const t = Math.sqrt(v / max);
  return `color-mix(in oklab, var(--color-accent) ${Math.round(10 + t * 90)}%, var(--color-paper))`;
}

export function OverlapMatrix({ rows }: { rows: OverlapRow[] }) {
  const { subjects, matrix } = useMemo(() => subjectMatrix(rows), [rows]);
  const [cell, setCell] = useState<{ i: number; j: number } | null>(null);
  const max = useMemo(
    () => Math.max(0, ...matrix.flatMap((row) => row)),
    [matrix],
  );

  if (!subjects.length) {
    return (
      <div className="flex h-[400px] items-center justify-center text-muted">
        No subject pairs to show.
      </div>
    );
  }

  const tip =
    cell && cell.i !== cell.j
      ? {
          a: subjects[cell.i],
          b: subjects[cell.j],
          w: matrix[cell.i][cell.j],
        }
      : null;

  return (
    <div className="overflow-hidden rounded-xl border border-rule">
      <div className="overflow-auto p-3 md:p-4">
        <div
          className="inline-grid gap-px"
          style={{
            gridTemplateColumns: `minmax(7.5rem,auto) repeat(${subjects.length}, minmax(1.5rem, 2.25rem))`,
          }}
        >
          <div />
          {subjects.map((s) => (
            <div
              key={`h-${s}`}
              className="relative h-28"
              title={s}
            >
              <span
                className="absolute bottom-1 left-1/2 origin-bottom-left whitespace-nowrap text-xs text-muted"
                style={{ transform: "translateX(4px) rotate(-60deg)" }}
              >
                {s.length > 11 ? s.slice(0, 10) + "…" : s}
              </span>
            </div>
          ))}
          {subjects.map((rowName, i) => (
            <div key={`r-${rowName}`} className="contents">
              <div className="flex items-center pr-2 text-right text-sm text-muted">
                <span className="w-full truncate" title={rowName}>
                  {rowName}
                </span>
              </div>
              {subjects.map((colName, j) => {
                const v = matrix[i][j];
                const active = cell?.i === i && cell?.j === j;
                return (
                  <button
                    key={`${rowName}-${colName}`}
                    type="button"
                    aria-label={
                      i === j
                        ? rowName
                        : `${rowName} and ${colName}: ${v} shared questions`
                    }
                    className={`aspect-square rounded-[3px] border transition-colors ${
                      active
                        ? "border-ink"
                        : "border-transparent hover:border-ink"
                    } ${i === j ? "bg-paper-3" : ""}`}
                    style={{ backgroundColor: i === j ? undefined : cellColor(v, max) }}
                    onMouseEnter={() => setCell({ i, j })}
                    onMouseLeave={() => setCell(null)}
                    onFocus={() => setCell({ i, j })}
                    onBlur={() => setCell(null)}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule px-4 py-3 text-sm text-muted">
        <div>
          {tip ? (
            <span>
              <strong className="text-ink">{tip.a}</strong>
              {" and "}
              <strong className="text-ink">{tip.b}</strong>
{": "}
              <span className="num text-ink">{tip.w}</span> shared questions
            </span>
          ) : (
            <span>Point at a cell to read the pair.</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span>Low</span>
          <div
            className="h-2 w-24 rounded-sm"
            style={{
              background:
                "linear-gradient(90deg, color-mix(in oklab, var(--color-accent) 10%, var(--color-paper)), var(--color-accent))",
            }}
          />
          <span>High</span>
        </div>
      </div>
    </div>
  );
}

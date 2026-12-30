"use client";

import { useMemo, useState } from "react";
import type { OverlapRow } from "@/lib/types";
import { subjectMatrix } from "./graphData";

function cellColor(v: number, max: number) {
  if (v <= 0 || max <= 0) return "transparent";
  const t = Math.sqrt(v / max);
  const a = 0.12 + t * 0.78;
  return `rgba(45, 212, 191, ${a})`;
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
      <div className="flex h-[400px] items-center justify-center text-sm text-[var(--muted)]">
        No subject matrix data.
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
    <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-[#08161b]">
      <div className="overflow-auto p-3 md:p-4">
        <div
          className="inline-grid gap-px"
          style={{
            gridTemplateColumns: `minmax(7.5rem,auto) repeat(${subjects.length}, minmax(1.35rem, 1.75rem))`,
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
                className="absolute bottom-1 left-1/2 origin-bottom-left text-[10px] text-[var(--muted)]"
                style={{ transform: "translateX(4px) rotate(-60deg)" }}
              >
                {s.length > 11 ? s.slice(0, 10) + "…" : s}
              </span>
            </div>
          ))}
          {subjects.map((rowName, i) => (
            <div key={`r-${rowName}`} className="contents">
              <div className="flex items-center pr-2 text-right text-[11px] text-[var(--muted)]">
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
                    title={
                      i === j
                        ? rowName
                        : `${rowName} × ${colName}: ${v}`
                    }
                    className={`aspect-square rounded-[3px] border transition ${
                      active
                        ? "border-[var(--accent2)]"
                        : "border-transparent hover:border-white/25"
                    } ${i === j ? "bg-white/[0.04]" : ""}`}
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] px-4 py-3 text-xs text-[var(--muted)]">
        <div>
          {tip ? (
            <span>
              <strong className="text-[var(--ink)]">{tip.a}</strong>
              {" × "}
              <strong className="text-[var(--ink)]">{tip.b}</strong>
              {" · "}
              <span className="tabular-nums text-[var(--accent)]">{tip.w}</span>{" "}
              co-occurrences
            </span>
          ) : (
            <span>Hover a cell to read pairwise co-occurrence.</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span>Low</span>
          <div
            className="h-2 w-24 rounded-sm"
            style={{
              background:
                "linear-gradient(90deg, rgba(45,212,191,0.12), rgba(45,212,191,0.9))",
            }}
          />
          <span>High</span>
        </div>
      </div>
    </div>
  );
}

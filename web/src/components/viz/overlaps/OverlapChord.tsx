"use client";

import { useMemo, useState } from "react";
import type { OverlapRow } from "@/lib/types";
import { subjectMatrix } from "./graphData";

function polar(cx: number, cy: number, r: number, a: number) {
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
}

function arcPath(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p0 = polar(cx, cy, r, a0);
  const p1 = polar(cx, cy, r, a1);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} 1 ${p1.x} ${p1.y}`;
}

function ribbon(
  cx: number,
  cy: number,
  r: number,
  a0: number,
  a1: number,
  b0: number,
  b1: number,
) {
  const sa0 = polar(cx, cy, r, a0);
  const sa1 = polar(cx, cy, r, a1);
  const sb0 = polar(cx, cy, r, b0);
  const sb1 = polar(cx, cy, r, b1);
  const mid = (a0 + a1 + b0 + b1) / 4;
  const c = polar(cx, cy, r * 0.18, mid);
  return [
    `M ${sa0.x} ${sa0.y}`,
    `Q ${c.x} ${c.y} ${sb1.x} ${sb1.y}`,
    `L ${sb0.x} ${sb0.y}`,
    `Q ${c.x} ${c.y} ${sa1.x} ${sa1.y}`,
    "Z",
  ].join(" ");
}

export function OverlapChord({ rows }: { rows: OverlapRow[] }) {
  const { subjects, matrix } = useMemo(() => subjectMatrix(rows), [rows]);
  const [hover, setHover] = useState<number | null>(null);
  const size = 560;
  const cx = size / 2;
  const cy = size / 2;
  const R = 198;
  const pad = 0.012;

  const totals = subjects.map((_, i) =>
    matrix[i].reduce((s, v) => s + v, 0),
  );
  const sum = totals.reduce((a, b) => a + b, 0) || 1;

  const arcs = useMemo(() => {
    let angle = -Math.PI / 2;
    return subjects.map((name, i) => {
      const span = (totals[i] / sum) * Math.PI * 2;
      const a0 = angle + pad;
      const a1 = angle + span - pad;
      angle += span;
      return { name, i, a0, a1, mid: (a0 + a1) / 2, total: totals[i] };
    });
  }, [subjects, totals, sum]);

  const ribbons = useMemo(() => {
    const out: {
      key: string;
      d: string;
      w: number;
      i: number;
      j: number;
    }[] = [];
    for (let i = 0; i < subjects.length; i++) {
      for (let j = i + 1; j < subjects.length; j++) {
        const w = matrix[i][j];
        if (w <= 0) continue;
        const ai = arcs[i];
        const aj = arcs[j];
        // Place ribbon within each arc proportional to pair weight
        const fi = Math.min(0.85, w / Math.max(totals[i], 1));
        const fj = Math.min(0.85, w / Math.max(totals[j], 1));
        const a0 = ai.mid - ((ai.a1 - ai.a0) * fi) / 2;
        const a1 = ai.mid + ((ai.a1 - ai.a0) * fi) / 2;
        const b0 = aj.mid - ((aj.a1 - aj.a0) * fj) / 2;
        const b1 = aj.mid + ((aj.a1 - aj.a0) * fj) / 2;
        out.push({
          key: `${i}-${j}`,
          d: ribbon(cx, cy, R - 8, a0, a1, b0, b1),
          w,
          i,
          j,
        });
      }
    }
    return out.sort((a, b) => a.w - b.w);
  }, [arcs, matrix, subjects.length, totals, cx, cy]);

  const maxW = Math.max(...ribbons.map((r) => r.w), 1);
  const focus = hover;

  if (!subjects.length) {
    return (
      <div className="flex h-[480px] items-center justify-center text-muted">
        No subject pairs to show.
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-rule">
      <svg
        viewBox={`-50 -50 ${size + 100} ${size + 100}`}
        className="mx-auto block h-[min(70vh,560px)] w-full max-w-[640px]"
        role="img"
        aria-label="Subject co-occurrence chord diagram"
      >
        {ribbons.map((r) => {
          const on =
            focus === null || focus === r.i || focus === r.j;
          return (
            <path
              key={r.key}
              d={r.d}
              fill="var(--color-accent)"
              fillOpacity={on ? 0.08 + 0.28 * (r.w / maxW) : 0.015}
              stroke="var(--color-accent)"
              strokeOpacity={on ? 0.35 * (r.w / maxW) : 0.03}
              strokeWidth={0.6}
              className="transition-opacity duration-200"
            />
          );
        })}
        {arcs.map((a) => {
          const active = focus === null || focus === a.i;
          const labelR = R + 12;
          const p = polar(cx, cy, labelR, a.mid);
          const rot = (a.mid * 180) / Math.PI;
          const flip = rot > 90 && rot < 270;
          return (
            <g key={a.name}>
              <path
                d={arcPath(cx, cy, R, a.a0, a.a1)}
                fill="none"
                stroke={focus === a.i ? "var(--color-accent)" : "var(--color-ink)"}
                strokeWidth={focus === a.i ? 10 : 7}
                strokeLinecap="butt"
                opacity={active ? 1 : 0.2}
                className="cursor-pointer transition-opacity"
                onMouseEnter={() => setHover(a.i)}
                onMouseLeave={() => setHover(null)}
              />
              <text
                x={p.x}
                y={p.y}
                fill={active ? "var(--color-ink)" : "var(--color-muted)"}
                fontSize={12}
                fontWeight={focus === a.i ? 600 : 500}
                textAnchor={flip ? "end" : "start"}
                dominantBaseline="middle"
                transform={`rotate(${flip ? rot + 180 : rot} ${p.x} ${p.y})`}
                className="pointer-events-none select-none"
                style={{ fontFamily: "var(--font-body)" }}
              >
                {a.name.length > 14 ? a.name.slice(0, 13) + "…" : a.name}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="border-t border-rule px-4 py-3 text-sm text-muted">
        {focus === null ? (
          <span>Point at a subject to see only its ribbons.</span>
        ) : (
          <span>
            <strong className="text-ink">{subjects[focus]}</strong>
            {": "}
            {totals[focus]} shared questions across all pairs
          </span>
        )}
      </div>
    </div>
  );
}

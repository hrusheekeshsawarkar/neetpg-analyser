"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { FadeIn } from "@/components/Motion";
import { OverlapChord } from "@/components/viz/overlaps/OverlapChord";
import { OverlapMatrix } from "@/components/viz/overlaps/OverlapMatrix";
import type { OverlapRow } from "@/lib/types";

const OverlapNetwork3D = dynamic(
  () =>
    import("@/components/viz/overlaps/OverlapNetwork3D").then(
      (m) => m.OverlapNetwork3D,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[min(62vh,560px)] items-center justify-center rounded-xl border border-[var(--line)] bg-[#08161b] text-sm text-[var(--muted)]">
        Loading 3D network…
      </div>
    ),
  },
);

const VIEWS = [
  {
    id: "network" as const,
    label: "3D network",
    blurb: "Rotate the subject–topic co-occurrence graph.",
  },
  {
    id: "chord" as const,
    label: "Chord",
    blurb: "Subject-to-subject ribbons sized by shared questions.",
  },
  {
    id: "matrix" as const,
    label: "Matrix",
    blurb: "Pairwise intensity across taught MBBS subjects.",
  },
];

type ViewId = (typeof VIEWS)[number]["id"];

export function OverlapsClient({ rows }: { rows: OverlapRow[] }) {
  const [view, setView] = useState<ViewId>("network");
  const active = VIEWS.find((v) => v.id === view)!;

  return (
    <div className="space-y-6">
      <FadeIn>
        <p className="text-xs uppercase tracking-[0.18em] text-[var(--accent)]">
          Relationships
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold md:text-4xl">
          Topic & subject overlaps
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
          Co-occurrence when multiple topics or secondary subjects appear on the
          same question — useful for integrated revision.
        </p>
      </FadeIn>

      <div
        className="flex flex-wrap gap-1 rounded-lg border border-[var(--line)] bg-[rgba(12,34,41,0.55)] p-1"
        role="tablist"
        aria-label="Overlap visualization"
      >
        {VIEWS.map((v) => {
          const on = view === v.id;
          return (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setView(v.id)}
              className={`rounded-md px-3 py-2 text-sm transition ${
                on
                  ? "bg-[var(--accent)] font-semibold text-[#042f2e]"
                  : "text-[var(--muted)] hover:bg-white/5 hover:text-[var(--ink)]"
              }`}
            >
              {v.label}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-[var(--muted)]">{active.blurb}</p>

      <FadeIn key={view}>
        {view === "network" && <OverlapNetwork3D rows={rows} />}
        {view === "chord" && <OverlapChord rows={rows} />}
        {view === "matrix" && <OverlapMatrix rows={rows} />}
      </FadeIn>

      <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[rgba(12,34,41,0.35)]">
        <div className="border-b border-[var(--line)] px-4 py-3">
          <h2 className="font-display text-sm font-semibold text-[var(--ink)]">
            Top pairs
          </h2>
          <p className="text-xs text-[var(--muted)]">
            Raw co-occurrence table from the current analysis export.
          </p>
        </div>
        <table className="w-full min-w-[480px] text-left text-sm">
          <thead className="border-b border-[var(--line)] text-xs uppercase tracking-wide text-[var(--muted)]">
            <tr>
              <th className="px-4 py-3 font-medium">A</th>
              <th className="px-4 py-3 font-medium">B</th>
              <th className="px-4 py-3 font-medium">Co-occurrence</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={`${r.item_a}-${r.item_b}`}
                className="border-b border-[var(--line)]/40 last:border-0"
              >
                <td className="px-4 py-2.5 text-[var(--ink)]">{r.item_a}</td>
                <td className="px-4 py-2.5 text-[var(--ink)]">{r.item_b}</td>
                <td className="px-4 py-2.5 tabular-nums text-[var(--muted)]">
                  {r.co_occurrence}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

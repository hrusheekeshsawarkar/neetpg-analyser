"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { PageHead } from "@/components/PageHead";
import { OverlapChord } from "@/components/viz/overlaps/OverlapChord";
import { displayName } from "@/components/viz/overlaps/graphData";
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
      <div className="grid h-[min(62vh,560px)] place-items-center rounded-xl border border-rule text-muted">
        Loading the network
      </div>
    ),
  },
);

const VIEWS = [
  {
    id: "network" as const,
    label: "3D network",
    blurb: "Subjects on the inner ring, topics on the outer. A line means they share questions.",
  },
  {
    id: "chord" as const,
    label: "Chord",
    blurb: "Each ribbon joins two subjects. Wider means more shared questions.",
  },
  {
    id: "matrix" as const,
    label: "Matrix",
    blurb: "Every pair of subjects. Stronger color means more shared questions.",
  },
];

type ViewId = (typeof VIEWS)[number]["id"];

export function OverlapsClient({ rows }: { rows: OverlapRow[] }) {
  const [view, setView] = useState<ViewId>("network");
  const active = VIEWS.find((v) => v.id === view)!;

  return (
    <div className="grid gap-16">
      <PageHead title="Where subjects overlap">
        <p>
          Many questions belong to more than one subject or topic. The strongest pairs are worth
          revising together.
        </p>
      </PageHead>

      <section className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <div className="flex gap-1" role="tablist" aria-label="Overlap view">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={view === v.id}
                onClick={() => setView(v.id)}
                className={`btn ${view === v.id ? "btn-primary" : "btn-quiet"}`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <p className="text-muted">{active.blurb}</p>
        </div>
        {view === "network" && <OverlapNetwork3D rows={rows} />}
        {view === "chord" && <OverlapChord rows={rows} />}
        {view === "matrix" && <OverlapMatrix rows={rows} />}
      </section>

      <section className="grid gap-4">
        <h2>Strongest pairs</h2>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>First</th>
                <th>Second</th>
                <th className="text-right">Shared questions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.item_a}-${r.item_b}`}>
                  <td>{displayName(r.item_a)}</td>
                  <td>{displayName(r.item_b)}</td>
                  <td className="num text-right">{r.co_occurrence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

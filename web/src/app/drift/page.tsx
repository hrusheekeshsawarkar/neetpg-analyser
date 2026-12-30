import type { Metadata } from "next";
import { PageHead } from "@/components/PageHead";
import { DriftChart } from "@/components/viz/DriftChart";
import { loadDrift } from "@/lib/data";

export const metadata: Metadata = { title: "Topic drift | NEET PG Priorities" };

export default function DriftPage() {
  const rows = loadDrift();
  const rising = [...rows].sort((a, b) => b.delta_share - a.delta_share).slice(0, 20);
  const falling = [...rows].sort((a, b) => a.delta_share - b.delta_share).slice(0, 20);

  return (
    <div className="grid gap-12">
      <PageHead title="Topics gaining and losing ground">
        <p>Each topic’s share of questions in recent years (about 2021 to 2025) against its share in older papers.</p>
      </PageHead>
      <DriftChart rising={rising} falling={falling} />
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { PriorityList } from "@/components/PriorityList";
import { ScoreMethodology } from "@/components/ScoreMethodology";
import { ShareCardButton } from "@/components/ShareCardButton";
import { loadPriorities, withYearStrip } from "@/lib/data";

export const metadata: Metadata = {
  title: "Next exam priorities | NEET PG Priorities",
  description:
    "Dated must-study and due-for-return topic list from memory-based NEET PG / AIPGMEE past papers.",
  openGraph: {
    title: "Priority list for the next NEET PG",
    description:
      "Must-study and due-for-return topics from ~18k memory-based past questions.",
    images: [{ url: "/api/og/priorities", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/api/og/priorities"],
  },
};

export default function PrioritiesPage() {
  const data = loadPriorities();
  const must = withYearStrip(data.must_study_topics || []);
  const high = withYearStrip(data.high_priority_topics || []);
  const due = withYearStrip(
    (data.due_for_return || []).map((d) => ({
      topic: d.topic,
      primary_subject: String(d.primary_subject || ""),
      years_since_last: d.years_since_last,
      importance_score: d.importance_score as number | undefined,
      question_count: d.question_count as number | undefined,
    })),
  );

  return (
    <div className="grid gap-16">
      <PageHead
        title="Priority list for the next exam"
        actions={
          <>
            <ShareCardButton kind="priorities" />
            <Link href="/insights" className="link ml-2">
              See the charts
            </Link>
          </>
        }
      >
        <p>{data.disclaimer}</p>
      </PageHead>

      <section className="grid gap-6">
        <div className="grid gap-4">
          <h2>Must-study topics</h2>
          <ScoreMethodology />
        </div>
        <PriorityList rows={must} />
      </section>

      <section className="grid gap-6">
        <h2>High priority</h2>
        <PriorityList rows={high} start={must.length + 1} />
      </section>

      <section className="grid gap-6">
        <div className="grid gap-2">
          <h2>Possibly due for return</h2>
          <p className="max-w-[65ch] text-ink-2">
            Topics that come up most years but have been quiet recently. Empty cells at the right
            end of a strip are the quiet years. These are revision candidates, not predictions.
          </p>
        </div>
        <PriorityList rows={due} />
      </section>
    </div>
  );
}

import { PageHead } from "@/components/PageHead";
import { PriorityList } from "@/components/PriorityList";
import { ScoreMethodology } from "@/components/ScoreMethodology";
import { ShareCardButton } from "@/components/ShareCardButton";
import {
  AskTypeHeatmap,
  ConceptBars,
  SubjectShareChart,
  YearSubjectHeatmap,
} from "@/components/viz/Charts";
import {
  loadAskTypeShare,
  loadCleanConcepts,
  loadSubjectTotals,
  loadTopicStats,
  loadYearSubjectMatrix,
  withYearStrip,
} from "@/lib/data";

export const metadata = {
  title: "Insights | NEET PG Priorities",
  description:
    "Interactive charts: subject share, year mix, ask-types, topic importance, and high-yield concepts from memory-based past papers.",
};

export default function InsightsPage() {
  const totals = loadSubjectTotals();
  const yearSubj = loadYearSubjectMatrix();
  const askShare = loadAskTypeShare();
  const topics = loadTopicStats()
    .filter((t) => t.priority_band === "Must" || t.priority_band === "High")
    .sort((a, b) => b.importance_score - a.importance_score);
  const concepts = loadCleanConcepts();
  const topTopicNames = topics.slice(0, 8).map((t) => t.topic);
  const conceptGroups = topTopicNames
    .map((topic) => ({
      topic,
      concepts: concepts
        .filter((c) => c.topic === topic)
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
    }))
    .filter((g) => g.concepts.length > 0)
    .slice(0, 4);

  const nQ = totals.reduce((a, t) => a + t.question_count, 0);

  return (
    <div className="grid gap-20">
      <PageHead
        title={`Patterns in ${nQ > 0 ? nQ.toLocaleString("en-IN") : "18k+"} past questions`}
        actions={<ShareCardButton kind="priorities" />}
      >
        <p>
          Which subjects carry the paper, how the mix has moved since 2010, and what each subject
          tends to ask for. Memory-based sources only.
        </p>
      </PageHead>

      <YearSubjectHeatmap
        years={yearSubj.years}
        subjects={yearSubj.subjects}
        matrix={yearSubj.matrix}
      />

      <div className="grid gap-x-16 gap-y-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <SubjectShareChart data={totals} />
        <section className="grid min-w-0 content-start gap-6">
          <div className="grid gap-4">
            <h2>Highest-importance topics</h2>
            <ScoreMethodology />
          </div>
          <PriorityList rows={withYearStrip(topics.slice(0, 18))} />
        </section>
      </div>

      <AskTypeHeatmap data={askShare} />

      {conceptGroups.length > 0 && <ConceptBars groups={conceptGroups} />}
    </div>
  );
}

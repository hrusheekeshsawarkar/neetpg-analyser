import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/PageHead";
import { PriorityList } from "@/components/PriorityList";
import { QuestionBrief } from "@/components/QuestionCard";
import { ScoreMethodology } from "@/components/ScoreMethodology";
import { AskTypeChart, ConceptBars } from "@/components/viz/Charts";
import { YearStrip } from "@/components/YearStrip";
import {
  loadAskTypeBySubject,
  loadCleanConcepts,
  loadTopicStats,
  questionsForSubject,
  withYearStrip,
} from "@/lib/data";
import { MBBS_SUBJECTS, slugToSubject, subjectToSlug } from "@/lib/types";

export function generateStaticParams() {
  return MBBS_SUBJECTS.map((s) => ({ subject: subjectToSlug(s) }));
}

export default async function SubjectPage({
  params,
}: {
  params: Promise<{ subject: string }>;
}) {
  const { subject: slug } = await params;
  const subject = slugToSubject(slug);
  if (!MBBS_SUBJECTS.includes(subject as (typeof MBBS_SUBJECTS)[number])) {
    notFound();
  }

  const topics = loadTopicStats()
    .filter((t) => t.primary_subject === subject)
    .sort((a, b) => b.importance_score - a.importance_score);
  const due = topics.filter((t) => t.due_for_return);
  const askTypes = loadAskTypeBySubject().filter((a) => a.subject === subject);
  const sampleQs = questionsForSubject(subject, 12);
  const topTopicNames = topics.slice(0, 6).map((t) => t.topic);
  const allConcepts = loadCleanConcepts();
  const conceptGroups = topTopicNames
    .map((topic) => ({
      topic,
      concepts: allConcepts
        .filter((c) => c.topic === topic)
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
    }))
    .filter((g) => g.concepts.length > 0)
    .slice(0, 4);

  const ranked = withYearStrip(topics);
  const first = ranked.slice(0, 40);
  const rest = ranked.slice(40);
  const quiet = withYearStrip(due.slice(0, 12));

  return (
    <div className="grid gap-16">
      <PageHead
        title={subject}
        trail={
          <Link href="/subjects" className="link">
            Subjects
          </Link>
        }
        actions={
          <>
            <Link href={`/packs/${slug}`} className="btn btn-primary">
              Open revision pack
            </Link>
            <Link href={`/explore?subject=${encodeURIComponent(subject)}`} className="btn btn-quiet">
              See its questions
            </Link>
          </>
        }
      >
        <p>
          {topics.length} scored topics, {due.length} possibly due for return.
        </p>
      </PageHead>

      <section className="grid gap-6">
        <div className="grid gap-4">
          <h2>Topics in priority order</h2>
          <ScoreMethodology />
        </div>
        <PriorityList rows={first} showSubject={false} showBand />
        {rest.length > 0 && (
          <details>
            <summary className="link w-fit list-none [&::-webkit-details-marker]:hidden">
              Show the other {rest.length} topics
            </summary>
            <div className="mt-6">
              <PriorityList rows={rest} start={first.length + 1} showSubject={false} showBand />
            </div>
          </details>
        )}
      </section>

      {quiet.length > 0 && (
        <section className="grid gap-6">
          <h2>Possibly due for return</h2>
          <ul className="grid border-t border-ink md:grid-cols-2 md:gap-x-16">
            {quiet.map((t) => (
              <li
                key={t.topic}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b border-rule py-3"
              >
                <span className="min-w-0">
                  <Link href={`/topics/${encodeURIComponent(t.topic)}`} className="row-link">
                    {t.topic}
                  </Link>
                  <span className="block text-sm text-muted">
                    Last asked {t.years_since_last} {t.years_since_last === 1 ? "year" : "years"} ago
                  </span>
                </span>
                {t.sparkYears && t.sparkValues && (
                  <YearStrip years={t.sparkYears} values={t.sparkValues} className="w-28" />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <AskTypeChart data={askTypes} />
        {conceptGroups.length > 0 && <ConceptBars groups={conceptGroups} />}
      </div>

      <section className="grid gap-4">
        <h2>Sample questions</h2>
        <ul className="ledger">
          {sampleQs.map((q) => (
            <li key={q.qid}>
              <QuestionBrief q={q} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

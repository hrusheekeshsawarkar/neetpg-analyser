import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BandTag } from "@/components/BandTag";
import { PageHead } from "@/components/PageHead";
import { QuestionBrief } from "@/components/QuestionCard";
import { ScoreMethodology } from "@/components/ScoreMethodology";
import { ShareCardButton } from "@/components/ShareCardButton";
import { TopicYearBars } from "@/components/TopicYearBars";
import { ConceptList } from "@/components/viz/Charts";
import { WatchlistButton } from "@/components/WatchlistButton";
import {
  getTopicYearSeries,
  loadCleanConcepts,
  loadTopicStats,
  questionsForTopic,
} from "@/lib/data";
import { subjectToSlug } from "@/lib/types";

type Props = { params: Promise<{ topic: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const topic = decodeURIComponent((await params).topic);
  const row = loadTopicStats().find((t) => t.topic === topic);
  const subject = row?.primary_subject || "MBBS";
  const score = row?.importance_score ?? 0;
  const n = row?.question_count ?? 0;
  const band = row?.priority_band || "";
  const q = new URLSearchParams({
    topic,
    subject,
    score: String(score),
    n: String(n),
    band,
  });
  return {
    title: `${topic} | NEET PG Priorities`,
    description: `${topic} (${subject}): importance ${score.toFixed(1)}, n=${n}. Frequency × recurrence × recency from memory-based past papers.`,
    openGraph: {
      title: `${topic}, ${subject}`,
      description: `Importance ${score.toFixed(1)} · n=${n} · ${band}`,
      images: [{ url: `/api/og/topic?${q.toString()}`, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      images: [`/api/og/topic?${q.toString()}`],
    },
  };
}

export function generateStaticParams() {
  return loadTopicStats()
    .filter((t) => t.priority_band === "Must" || t.priority_band === "High")
    .slice(0, 80)
    .map((t) => ({ topic: t.topic }));
}

export default async function TopicPage({ params }: Props) {
  const topic = decodeURIComponent((await params).topic);
  const row = loadTopicStats().find((t) => t.topic === topic);
  if (!row) notFound();

  const series = getTopicYearSeries(topic);
  const concepts = loadCleanConcepts()
    .filter((c) => c.topic === topic)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
  const sampleQs = questionsForTopic(topic, 10);
  const slug = subjectToSlug(row.primary_subject);

  const facts = [
    { label: "Questions", value: String(row.question_count) },
    { label: "Importance score", value: row.importance_score.toFixed(1) },
    { label: "Years asked", value: `${row.years_seen}${series ? ` of ${series.years.length}` : ""}` },
    ...(row.years_since_last > 0
      ? [{ label: "Years since last asked", value: String(row.years_since_last) }]
      : []),
  ];

  return (
    <div className="grid gap-16">
      <PageHead
        title={topic}
        trail={
          <>
            <Link href="/priorities" className="link">
              Priorities
            </Link>
            <Link href={`/subjects/${slug}`} className="link">
              {row.primary_subject}
            </Link>
            <BandTag band={row.priority_band} />
          </>
        }
        actions={
          <>
            <Link
              href={`/explore?topic=${encodeURIComponent(topic)}&subject=${encodeURIComponent(row.primary_subject)}`}
              className="btn btn-primary"
            >
              See all questions
            </Link>
            <WatchlistButton topic={topic} primarySubject={row.primary_subject} />
          </>
        }
      />

      <section className="grid gap-8">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-6 border-t border-ink pt-4 md:grid-cols-4">
          {facts.map((f) => (
            <div key={f.label} className="flex flex-col-reverse justify-end">
              <dt className="text-sm text-muted">{f.label}</dt>
              <dd className="text-[2rem] font-bold leading-tight tracking-tight">{f.value}</dd>
            </div>
          ))}
        </dl>
        <ScoreMethodology />
      </section>

      {series && (
        <section className="grid gap-6">
          <h2>Questions per year</h2>
          <TopicYearBars years={series.years} values={series.values} />
        </section>
      )}

      <div className="grid gap-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {sampleQs.length > 0 && (
          <section className="grid content-start gap-4">
            <h2>Sample questions</h2>
            <ul className="ledger">
              {sampleQs.map((q) => (
                <li key={q.qid}>
                  <QuestionBrief q={q} meta={<span>{q.concept || q.subject_clean}</span>} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {concepts.length > 0 && (
          <section className="grid content-start gap-4">
            <h2>Concepts asked most</h2>
            <ConceptList concepts={concepts} />
          </section>
        )}
      </div>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-paper-2 p-6">
        <h2 className="text-lg">Share this topic as a card</h2>
        <ShareCardButton
          kind="topic"
          topic={topic}
          subject={row.primary_subject}
          score={row.importance_score}
          count={row.question_count}
          band={row.priority_band}
        />
      </section>
    </div>
  );
}

import Link from "next/link";
import { YearStrip, YearStripAxis } from "@/components/YearStrip";
import { loadPriorities, loadSubjectTotals, loadTopicStats, withYearStrip } from "@/lib/data";
import { MBBS_SUBJECTS, subjectToSlug } from "@/lib/types";

export default function HomePage() {
  const priorities = loadPriorities();
  const stats = loadTopicStats();
  const totals = loadSubjectTotals();
  const total = totals.reduce((a, t) => a + t.question_count, 0);
  const due = stats.filter((t) => t.due_for_return).length;
  const must = priorities.must_study_topics?.length ?? 0;
  const top = withYearStrip((priorities.must_study_topics || []).slice(0, 8));
  const years = top.find((t) => t.sparkYears)?.sparkYears ?? [];

  const subjects = MBBS_SUBJECTS.map((s) => ({
    name: s,
    count: totals.find((t) => t.subject === s)?.question_count ?? 0,
  })).sort((a, b) => b.count - a.count);
  const maxCount = Math.max(...subjects.map((s) => s.count), 1);

  return (
    <div className="grid gap-24">
      <section className="grid items-center gap-x-16 gap-y-12 lg:min-h-[34rem] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="grid gap-6">
          <h1 className="text-[2.75rem] leading-none md:text-[4rem]">What NEET PG keeps asking</h1>
          <p className="max-w-[36ch] text-lg text-ink-2">
            {total.toLocaleString("en-IN")} recalled questions, sorted into topics and ranked for revision.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/priorities" className="btn btn-primary">
              See the priority list
            </Link>
            <Link href="/explore" className="btn btn-quiet">
              Search questions
            </Link>
          </div>
        </div>

        <div>
          <div className="flex items-end justify-between gap-4 pb-2 text-sm text-muted">
            <span>Top of the list, by year asked</span>
            <YearStripAxis years={years} className="hidden sm:flex" />
          </div>
          <ol className="ledger">
            {top.map((t) => (
              <li
                key={t.topic}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 py-3"
              >
                <span className="min-w-0">
                  <Link href={`/topics/${encodeURIComponent(t.topic)}`} className="row-link">
                    {t.topic}
                  </Link>
                  <span className="block text-sm text-muted">{t.primary_subject}</span>
                </span>
                {t.sparkYears && t.sparkValues && (
                  <YearStrip years={t.sparkYears} values={t.sparkValues} className="w-28 sm:w-40" />
                )}
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-muted">
            A filled cell means the topic was asked that year. Stronger color means more often.
          </p>
        </div>
      </section>

      <section className="grid gap-8">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
          <h2 className="text-[2rem]">19 subjects, by questions asked</h2>
          <p className="max-w-[44ch] text-ink-2">
            {must} topics are on the must-study list and {due} are flagged as possibly due for return.
          </p>
        </div>
        <ul className="grid border-t border-ink md:grid-cols-2 md:gap-x-16">
          {subjects.map((s) => (
            <li key={s.name} className="border-b border-rule py-3">
              <Link href={`/subjects/${subjectToSlug(s.name)}`} className="group grid gap-2">
                <span className="flex items-baseline justify-between gap-4">
                  <span className="font-semibold transition-colors group-hover:text-accent">{s.name}</span>
                  <span className="num text-sm text-muted">{s.count.toLocaleString("en-IN")}</span>
                </span>
                <span className="bar-track block">
                  <span className="bar-fill block" style={{ width: `${(100 * s.count) / maxCount}%` }} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/insights" className="link w-fit">
          Compare subjects year by year
        </Link>
      </section>
    </div>
  );
}

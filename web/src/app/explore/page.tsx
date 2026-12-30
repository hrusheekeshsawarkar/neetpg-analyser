import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { QuestionListItem } from "@/components/QuestionCard";
import { RelatedResults } from "@/components/RelatedResults";
import { SignInGate } from "@/components/SignInGate";
import { loadQuestions } from "@/lib/data";
import { MBBS_SUBJECTS } from "@/lib/types";

export const metadata: Metadata = { title: "Questions | NEET PG Priorities" };

const PAGE = 40;

export default async function ExploreIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; subject?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const needle = sp.q?.trim().toLowerCase();
  const filtered = Boolean(needle || sp.subject || sp.topic);
  const matches = loadQuestions().filter(
    (x) =>
      (!sp.topic || x.topic_clean === sp.topic) &&
      // a topic can sit under several subjects, so the topic wins when both are set
      (!sp.subject || Boolean(sp.topic) || x.subject_clean === sp.subject) &&
      (!needle || (x.question_text || "").toLowerCase().includes(needle)),
  );
  const list = matches.slice(0, filtered ? PAGE : 24);

  return (
    <div className="grid gap-10">
      <PageHead title={sp.topic ? `${sp.topic} questions` : "Questions"}>
        <p>Search the recalled papers, then open a question to check the answer and see similar ones.</p>
      </PageHead>

      <SignInGate soft>
        <form
          action="/explore"
          method="get"
          className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_14rem_auto]"
        >
          <label className="grid gap-1 text-sm">
            Words in the question
            <input name="q" type="search" defaultValue={sp.q} placeholder="absence seizure" className="field" />
          </label>
          <label className="grid gap-1 text-sm">
            Subject
            <select name="subject" defaultValue={sp.subject ?? ""} className="field">
              <option value="">All subjects</option>
              {MBBS_SUBJECTS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-primary min-h-11">
            Search
          </button>
        </form>
      </SignInGate>

      <section className="grid gap-3">
        <div className="meta" aria-live="polite">
          <span>
            {matches.length > list.length
              ? `Showing ${list.length} of ${matches.length.toLocaleString("en-IN")}`
              : `${matches.length} ${matches.length === 1 ? "question" : "questions"}`}
          </span>
          {filtered && (
            <Link href="/explore" className="link">
              Clear search
            </Link>
          )}
        </div>
        {list.length > 0 ? (
          <ul className="ledger">
            {list.map((q) => (
              <li key={q.qid}>
                <QuestionListItem q={q} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="ledger">
            <p className="py-6 text-ink-2">
              {filtered
                ? "No question contains those exact words."
                : "Questions could not be loaded."}
            </p>
          </div>
        )}
      </section>
      {needle && !sp.topic && (
        <RelatedResults
          key={`${needle}|${sp.subject ?? ""}`}
          text={sp.q!.trim()}
          subject={sp.subject || undefined}
          exclude={list.map((q) => q.qid)}
        />
      )}
      <Link href="/subjects" className="link w-fit">
        Browse by subject
      </Link>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { loadSubjectTotals, loadTopicStats } from "@/lib/data";
import { MBBS_SUBJECTS, subjectToSlug } from "@/lib/types";

export const metadata: Metadata = { title: "Subjects | NEET PG Priorities" };

export default function SubjectsIndexPage() {
  const stats = loadTopicStats();
  const totals = loadSubjectTotals();
  const rows = MBBS_SUBJECTS.map((s) => {
    const topics = stats.filter((t) => t.primary_subject === s);
    return {
      name: s,
      questions: totals.find((t) => t.subject === s)?.question_count ?? 0,
      topics: topics.length,
      must: topics.filter((t) => t.priority_band === "Must").length,
      due: topics.filter((t) => t.due_for_return).length,
    };
  });

  return (
    <div className="grid gap-10">
      <PageHead title="Subjects">
        <p>Open a subject for its ranked topics, what its questions ask for, and topics that may be due.</p>
      </PageHead>
      <table className="data-table">
        <thead>
          <tr>
            <th>Subject</th>
            <th className="text-right">Questions</th>
            <th className="hidden text-right sm:table-cell">Scored topics</th>
            <th className="text-right">Must-study</th>
            <th className="hidden text-right sm:table-cell">Possibly due</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <th scope="row">
                <Link href={`/subjects/${subjectToSlug(r.name)}`} className="row-link text-lg">
                  {r.name}
                </Link>
              </th>
              <td className="num text-right">{r.questions.toLocaleString("en-IN")}</td>
              <td className="num hidden text-right text-muted sm:table-cell">{r.topics}</td>
              <td className="num text-right">{r.must}</td>
              <td className="num hidden text-right text-muted sm:table-cell">{r.due}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

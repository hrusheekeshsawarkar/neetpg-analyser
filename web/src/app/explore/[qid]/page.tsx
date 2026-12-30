import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/PageHead";
import { QuestionSheet } from "@/components/QuestionSheet";
import { SimilarPanel } from "@/components/SimilarPanel";
import { getQuestion } from "@/lib/data";
import { subjectToSlug } from "@/lib/types";

export default async function ExploreQuestionPage({
  params,
}: {
  params: Promise<{ qid: string }>;
}) {
  const { qid } = await params;
  const q = getQuestion(qid);
  if (!q) notFound();

  return (
    <div className="grid gap-10">
      <PageHead
        title={q.topic_clean || q.subject_clean || "Question"}
        trail={
          <>
            <Link href="/explore" className="link">
              Questions
            </Link>
            {q.subject_clean && (
              <Link href={`/subjects/${subjectToSlug(q.subject_clean)}`} className="link">
                {q.subject_clean}
              </Link>
            )}
          </>
        }
      >
        <p className="meta">
          <span>
            {q.exam} {q.year}
          </span>
          {q.ask_type && q.ask_type !== "other" && <span>Asks for {q.ask_type.replace(/_/g, " ")}</span>}
          {q.has_image_ref && !q.images?.length && <span className="tag">Image missing</span>}
        </p>
      </PageHead>
      <div className="grid items-start gap-x-16 gap-y-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <QuestionSheet key={qid} q={q} />
        <SimilarPanel qid={qid} />
      </div>
    </div>
  );
}

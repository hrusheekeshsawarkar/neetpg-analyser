import Link from "next/link";
import { notFound } from "next/navigation";
import { PackDocument } from "@/components/PackDocument";
import { PackDownload } from "@/components/PackDownload";
import { PageHead } from "@/components/PageHead";
import { loadPackMarkdown } from "@/lib/data";
import { MBBS_SUBJECTS, slugToSubject, subjectToSlug } from "@/lib/types";

export function generateStaticParams() {
  return MBBS_SUBJECTS.map((s) => ({ subject: subjectToSlug(s) }));
}

export default async function PackPage({
  params,
}: {
  params: Promise<{ subject: string }>;
}) {
  const { subject: slug } = await params;
  const name = slugToSubject(slug);
  if (!MBBS_SUBJECTS.includes(name as (typeof MBBS_SUBJECTS)[number])) {
    notFound();
  }
  const md = loadPackMarkdown(slug);
  if (!md) notFound();

  return (
    <div className="grid gap-12">
      <PageHead
        title={`${name} revision pack`}
        trail={
          <>
            <Link href="/packs" className="link">
              Packs
            </Link>
            <Link href={`/subjects/${slug}`} className="link">
              {name}
            </Link>
          </>
        }
        actions={<PackDownload slug={slug} />}
      >
        <p>Generated from past-paper frequency and syllabus map. Memory-based sources only.</p>
      </PageHead>
      <PackDocument markdown={md} />
    </div>
  );
}

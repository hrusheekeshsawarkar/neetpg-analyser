import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { MBBS_SUBJECTS, subjectToSlug } from "@/lib/types";

export const metadata: Metadata = { title: "Revision packs | NEET PG Priorities" };

export default function PacksIndexPage() {
  return (
    <div className="grid gap-10">
      <PageHead title="Revision packs">
        <p>
          One sheet per subject: the syllabus map, must-study topics, and the concepts asked most.
          Read it here or download it.
        </p>
      </PageHead>
      <ul className="grid border-t border-ink sm:grid-cols-2 sm:gap-x-16">
        {MBBS_SUBJECTS.map((s) => (
          <li key={s} className="border-b border-rule">
            <Link href={`/packs/${subjectToSlug(s)}`} className="row-link block py-3 text-lg">
              {s}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

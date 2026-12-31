import "server-only";
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { questionOptions } from "@/lib/question-options";
import type { QuestionRow } from "@/lib/types";

export type SimilarQuestion = QuestionRow & {
  rrf_score: number;
  dense_rank: number | null;
  sparse_rank: number | null;
  same_topic: boolean;
};

export const SIMILAR_COUNT = 8;
/** Extra matches to choose from, since some are dropped as damaged or weak. */
const CANDIDATES = 24;

/**
 * Rows missing options are mostly pages the PDF extraction scrambled, where one
 * question's stem carries another's options. A match with no dense rank shares
 * only a few rare words.
 */
const usable = (r: SimilarQuestion) => questionOptions(r).length === 4 && r.dense_rank !== null;

/**
 * Past questions like a stored one. The answer only changes when the data is
 * seeded again, so it is kept for a day to spare the database.
 */
export const similarToQuestion = unstable_cache(
  async (qid: string): Promise<SimilarQuestion[]> => {
    const admin = createAdminClient();
    if (!admin) throw new Error("Supabase is not configured");
    const { data, error } = await admin.rpc("match_questions_hybrid", {
      source_qid: qid,
      match_count: CANDIDATES,
    });
    // Thrown, not returned, so a failure is never cached.
    if (error) throw new Error(`Similar search failed: ${error.message}`);
    return ((data ?? []) as SimilarQuestion[]).filter(usable);
  },
  ["similar-to-question", "whole-questions"],
  { revalidate: 86_400 },
);

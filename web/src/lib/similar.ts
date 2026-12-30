import "server-only";
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import type { QuestionRow } from "@/lib/types";

export type SimilarQuestion = QuestionRow & {
  rrf_score: number;
  dense_rank: number | null;
  sparse_rank: number | null;
  same_topic: boolean;
};

export const SIMILAR_COUNT = 8;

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
      match_count: SIMILAR_COUNT,
    });
    // Thrown, not returned, so a failure is never cached.
    if (error) throw new Error(`Similar search failed: ${error.message}`);
    return data ?? [];
  },
  ["similar-to-question"],
  { revalidate: 86_400 },
);

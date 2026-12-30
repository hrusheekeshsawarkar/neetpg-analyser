import { after, NextResponse } from "next/server";
import { AI_REFUSAL_MESSAGE, embedQuery } from "@/lib/ai";
import { getQuestion } from "@/lib/data";
import { localSimilar } from "@/lib/local-similar";
import { SIMILAR_COUNT, similarToQuestion, type SimilarQuestion } from "@/lib/similar";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MAX_QUERY_CHARS = 1000;

function supabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const qid = typeof body.qid === "string" ? body.qid : undefined;
    const text =
      typeof body.text === "string"
        ? body.text.trim().slice(0, MAX_QUERY_CHARS) || undefined
        : undefined;
    const k = Math.min(Math.max(Math.trunc(Number(body.k)) || 10, 1), 20);
    const filters = body.filters || {};

    if (!text && !qid) {
      return NextResponse.json({ error: "qid or text required" }, { status: 400 });
    }

    const allowLocal =
      process.env.ALLOW_LOCAL_EXPLORE === "1" || !supabaseConfigured();
    const user = await getSessionUser();
    if (!user && !allowLocal) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }

    const admin = createAdminClient();
    if (admin && user) {
      let embedding: number[] | null = null;
      if (text && process.env.OPENROUTER_API_KEY) {
        const result = await embedQuery(admin, user.id, text);
        if ("refused" in result) {
          return NextResponse.json(
            { error: AI_REFUSAL_MESSAGE[result.refused] },
            { status: 429 },
          );
        }
        embedding = result.embedding;
      }

      const plain =
        qid && !text && !filters.subject && filters.year_min == null && filters.year_max == null;
      let data: SimilarQuestion[] = [];
      try {
        if (plain && k <= SIMILAR_COUNT) {
          data = (await similarToQuestion(qid)).slice(0, k);
        } else {
          const result = await admin.rpc("match_questions_hybrid", {
            query_text: text ?? null,
            query_embedding: embedding ? JSON.stringify(embedding) : null,
            source_qid: qid ?? null,
            match_count: k,
            filter_subject: filters.subject || null,
            year_min: filters.year_min ?? null,
            year_max: filters.year_max ?? null,
          });
          if (result.error) throw new Error(result.error.message);
          data = result.data ?? [];
        }
      } catch (e) {
        console.error("Hybrid search failed", e);
      }

      if (data.length) {
        // Logged once the response is sent, so it adds no waiting time.
        after(async () => {
          const { error: logError } = await admin.from("explore_events").insert({
            user_id: user.id,
            qid: qid ?? null,
            query_text: text?.slice(0, 500) ?? null,
            result_count: data.length,
          });
          if (logError) console.error("Could not log the search", logError);
        });
        return NextResponse.json({ mode: "hybrid", results: data });
      }
    }

    // Keyword search over the bundled questions
    if (!text && qid && !getQuestion(qid)) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }
    return NextResponse.json({
      mode: "local-bm25",
      results: localSimilar({
        qid,
        text,
        k,
        subject: filters.subject,
        topic: null,
        year_min: filters.year_min,
        year_max: filters.year_max,
      }),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}

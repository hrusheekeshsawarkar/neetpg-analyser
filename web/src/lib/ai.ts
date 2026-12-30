import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const EMBED_MODEL = process.env.EMBED_MODEL || "openai/text-embedding-3-small";
/** Generous upper bound for one embedded query. */
const EMBED_ESTIMATE_USD = 0.0001;

export type AiRefusal = "user_limit" | "daily_budget";

export const AI_REFUSAL_MESSAGE: Record<AiRefusal, string> = {
  user_limit: "You have used today's searches. They reset at midnight India time",
  daily_budget: "Search has reached its limit for today. Try again tomorrow",
};

function numberFromEnv(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return process.env[name] && Number.isFinite(value) ? value : fallback;
}

/** Count one AI request against the user and the site's daily budget. */
export async function reserveAi(
  admin: SupabaseClient,
  userId: string,
  kind: string,
  estimateUsd: number,
): Promise<AiRefusal | null> {
  const { data, error } = await admin.rpc("ai_reserve", {
    p_user_id: userId,
    p_kind: kind,
    p_user_limit: numberFromEnv("AI_DAILY_LIMIT_PER_USER", 30),
    p_estimate_usd: estimateUsd,
    p_daily_budget_usd: numberFromEnv("AI_DAILY_BUDGET_USD", 1),
  });
  // Refuse when the limit cannot be checked, so a fault never means free use.
  if (error) throw new Error(`Could not check the AI limit: ${error.message}`);
  return data === "ok" ? null : (data as AiRefusal);
}

/** Embed a typed query, or report which limit stopped it. */
export async function embedQuery(
  admin: SupabaseClient,
  userId: string,
  text: string,
): Promise<{ embedding: number[] } | { refused: AiRefusal }> {
  const refused = await reserveAi(admin, userId, "search", EMBED_ESTIMATE_USD);
  if (refused) return { refused };

  const OpenAI = (await import("openai")).default;
  const client = new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY,
  });
  const response = await client.embeddings.create({
    model: EMBED_MODEL,
    input: text,
    encoding_format: "float",
  });
  return { embedding: response.data[0].embedding };
}

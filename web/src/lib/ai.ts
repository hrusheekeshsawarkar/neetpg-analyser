import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const EMBED_MODEL = process.env.EMBED_MODEL || "openai/text-embedding-3-small";
/** Generous upper bound for one embedded query. */
const EMBED_ESTIMATE_USD = 0.0001;

export type AiRefusal = "user_limit" | "daily_budget";

export const AI_REFUSAL_MESSAGE: Record<AiRefusal, string> = {
  user_limit: "You have reached today's limit. It resets at midnight India time",
  daily_budget: "The site has reached its AI limit for today. Try again tomorrow",
};

export function numberFromEnv(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return process.env[name] && Number.isFinite(value) ? value : fallback;
}

/** Count one AI request against the user and the site's daily budget. */
export async function reserveAi(
  admin: SupabaseClient,
  userId: string,
  kind: string,
  estimateUsd: number,
  userLimit = numberFromEnv("AI_DAILY_LIMIT_PER_USER", 30),
): Promise<AiRefusal | null> {
  const { data, error } = await admin.rpc("ai_reserve", {
    p_user_id: userId,
    p_kind: kind,
    p_user_limit: userLimit,
    p_estimate_usd: estimateUsd,
    p_daily_budget_usd: numberFromEnv("AI_DAILY_BUDGET_USD", 1),
  });
  // Refuse when the limit cannot be checked, so a fault never means free use.
  if (error) throw new Error(`Could not check the AI limit: ${error.message}`);
  return data === "ok" ? null : (data as AiRefusal);
}

/** Replace a reserved estimate with what the request really cost. */
export async function settleAi(admin: SupabaseClient, estimateUsd: number, actualUsd: number) {
  const { error } = await admin.rpc("ai_settle", {
    p_estimate_usd: estimateUsd,
    p_actual_usd: actualUsd,
  });
  if (error) console.error("Could not record the AI cost", error);
}

export async function openRouter() {
  const OpenAI = (await import("openai")).default;
  return new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY,
  });
}

/** Embed a typed query, or report which limit stopped it. */
export async function embedQuery(
  admin: SupabaseClient,
  userId: string,
  text: string,
): Promise<{ embedding: number[] } | { refused: AiRefusal }> {
  const refused = await reserveAi(admin, userId, "search", EMBED_ESTIMATE_USD);
  if (refused) return { refused };

  const client = await openRouter();
  const response = await client.embeddings.create({
    model: EMBED_MODEL,
    input: text,
    encoding_format: "float",
  });
  return { embedding: response.data[0].embedding };
}

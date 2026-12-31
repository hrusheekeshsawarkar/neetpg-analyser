import { NextResponse } from "next/server";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { AI_REFUSAL_MESSAGE, numberFromEnv, openRouter, reserveAi, settleAi } from "@/lib/ai";
import { buildChatContext, loadFigures } from "@/lib/chat";
import { MAX_CHAT_INPUT, type ChatEvent, type ChatMessage } from "@/lib/chat-types";
import { getQuestion } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = process.env.CHAT_MODEL || "anthropic/claude-haiku-5.5";
/** Above the usual cost of one reply; the real cost replaces it afterwards. */
const ESTIMATE_USD = 0.005;
/** Includes the model's hidden thinking, which can use up a smaller limit and leave no answer. */
const MAX_REPLY_TOKENS = 3000;
const MAX_HISTORY = 10;
const MAX_REPLY_CHARS = 6000;

/** Keep recent well-formed turns, ending with the student's message. */
function readMessages(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value)) return null;
  const messages: ChatMessage[] = [];
  for (const m of value.slice(-MAX_HISTORY)) {
    if (m?.role !== "user" && m?.role !== "assistant") return null;
    if (typeof m.content !== "string" || !m.content.trim()) return null;
    const limit = m.role === "user" ? MAX_CHAT_INPUT : MAX_REPLY_CHARS;
    messages.push({ role: m.role, content: m.content.trim().slice(0, limit) });
  }
  return messages.at(-1)?.role === "user" ? messages : null;
}

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const messages = readMessages(body?.messages);
  if (typeof body?.qid !== "string" || !messages) return fail("Ask a question first", 400);

  const user = await getSessionUser();
  if (!user) return fail("Sign in required", 401);
  const question = getQuestion(body.qid);
  if (!question) return fail("Question not found", 404);
  const admin = createAdminClient();
  if (!admin || !process.env.OPENROUTER_API_KEY) {
    return fail("The study assistant is not set up yet", 503);
  }

  try {
    const refused = await reserveAi(
      admin,
      user.id,
      "chat",
      ESTIMATE_USD,
      numberFromEnv("AI_CHAT_DAILY_LIMIT", 20),
    );
    if (refused) return fail(AI_REFUSAL_MESSAGE[refused], 429);
  } catch (e) {
    console.error(e);
    return fail("The study assistant is unavailable right now", 503);
  }

  const upstream = new AbortController();
  request.signal.addEventListener("abort", () => upstream.abort());

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (event: ChatEvent) => {
        // The reader may already be gone; the cost still has to be settled.
        if (!upstream.signal.aborted) {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        }
      };
      let called = false;
      let cost: number | undefined;
      try {
        const [context, figures, client] = await Promise.all([
          buildChatContext(admin, question, messages[messages.length - 1].content),
          loadFigures(question, new URL(request.url).origin),
          openRouter(),
        ]);
        send({ type: "sources", sources: context.sources, verified: context.verified });

        const history: ChatCompletionMessageParam[] = messages.map((m) => ({ ...m }));
        if (figures.length) {
          history.unshift({
            role: "user",
            content: [
              { type: "text", text: "Figure attached to the question:" },
              ...figures.map((url) => ({ type: "image_url" as const, image_url: { url } })),
            ],
          });
        }
        called = true;
        const completion = await client.chat.completions.create(
          {
            model: MODEL,
            max_tokens: MAX_REPLY_TOKENS,
            temperature: 0.2,
            stream: true,
            stream_options: { include_usage: true },
            messages: [{ role: "system", content: context.system }, ...history],
          },
          { signal: upstream.signal },
        );
        let wrote = false;
        let cutOff = false;
        for await (const chunk of completion) {
          const choice = chunk.choices[0];
          if (choice?.delta?.content) {
            wrote = true;
            send({ type: "text", text: choice.delta.content });
          }
          if (choice?.finish_reason === "length") cutOff = true;
          // OpenRouter adds the price in dollars to the usage block.
          const usage = chunk.usage as { cost?: number } | null | undefined;
          if (typeof usage?.cost === "number") cost = usage.cost;
        }
        if (!wrote) send({ type: "error", message: "No answer came back. Try asking again" });
        else if (cutOff) send({ type: "error", message: "The answer was too long and got cut off" });
        else send({ type: "done" });
      } catch (e) {
        if (!upstream.signal.aborted) {
          console.error("Chat failed", e);
          send({ type: "error", message: "The answer stopped early. Try asking again" });
        }
      } finally {
        // An interrupted reply has no price, so its estimate stands.
        if (!called) await settleAi(admin, ESTIMATE_USD, 0);
        else if (cost !== undefined) await settleAi(admin, ESTIMATE_USD, cost);
        if (!upstream.signal.aborted) controller.close();
      }
    },
    cancel() {
      upstream.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

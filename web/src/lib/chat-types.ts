/** A past question the assistant was given, numbered as it is cited. */
export type ChatSource = { n: number; qid: string; year: number | null; text: string };

export type ChatMessage = { role: "user" | "assistant"; content: string };

/** One line of the /api/chat response stream. */
export type ChatEvent =
  | { type: "sources"; sources: ChatSource[]; verified: boolean }
  | { type: "text"; text: string }
  | { type: "done" }
  | { type: "error"; message: string };

export const MAX_CHAT_INPUT = 800;

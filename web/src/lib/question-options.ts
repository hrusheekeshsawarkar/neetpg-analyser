import type { QuestionRow } from "@/lib/types";

const LETTERS = ["A", "B", "C", "D"];

export function questionOptions(q: QuestionRow) {
  return [q.option_1, q.option_2, q.option_3, q.option_4]
    .map((text, i) => ({ key: String(i + 1), letter: LETTERS[i], text }))
    .filter((o) => o.text);
}

/** The option the source marks correct, or null when the paper has no key. */
export function correctOption(q: QuestionRow) {
  const answer = (q.answer_key || "").trim();
  if (!answer) return null;
  return (
    questionOptions(q).find(
      (o) => answer === o.key || answer.toLowerCase() === (o.text || "").toLowerCase(),
    ) ?? null
  );
}

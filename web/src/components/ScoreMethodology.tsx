import { SCORE_BANDS, SCORE_BLURB, SCORE_WEIGHTS } from "@/lib/scoring";

/** How the importance score is built, as a plain disclosure. */
export function ScoreMethodology() {
  return (
    <details className="group w-full max-w-[65ch]">
      <summary className="link w-fit list-none [&::-webkit-details-marker]:hidden">
        How topics are scored
      </summary>
      <div className="mt-4 rounded-xl bg-paper-2 p-6">
        <p className="text-ink-2">{SCORE_BLURB}</p>
        <dl className="mt-4 grid gap-3">
          {SCORE_WEIGHTS.map((w) => (
            <div key={w.key} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3">
              <dt className="num row-span-2">{w.weight}%</dt>
              <dd className="font-semibold">{w.label}</dd>
              <dd className="text-sm text-muted">{w.detail}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-muted">
          Bands by score: {SCORE_BANDS.map((b) => `${b.band} from ${b.min}`).join(", ")}
        </p>
      </div>
    </details>
  );
}

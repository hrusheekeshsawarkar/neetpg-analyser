import Link from "next/link";
import { DISCLAIMER } from "@/lib/types";

export function DisclaimerBanner({ extra }: { extra?: string }) {
  return (
    <div className="bg-paper-2 py-2 text-sm text-ink-2">
      <p className="container-page">
        <strong className="font-semibold">Disclaimer:</strong> {extra || DISCLAIMER}
      </p>
    </div>
  );
}

export function DisclaimerFooter() {
  return (
    <footer className="mt-24 bg-paper-2 py-12 text-sm text-ink-2">
      <div className="container-page grid gap-6 md:grid-cols-[1fr_2fr]">
        <div>
          <p className="text-lg font-bold tracking-tight text-ink">NEET PG Priorities</p>
          <Link href="/privacy" className="link mt-3 inline-block">
            Privacy
          </Link>
        </div>
        <div className="grid max-w-[65ch] gap-3">
          <p>{DISCLAIMER}</p>
          <p>Educational / practice use only. ~18k memory-based questions, 2010–2025.</p>
        </div>
      </div>
    </footer>
  );
}

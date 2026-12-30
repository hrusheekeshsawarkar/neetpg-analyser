import { ImageResponse } from "next/og";

export const runtime = "edge";

/* The image renderer has no CSS variables: these mirror app/tokens.css. */
const PAPER = "#fdfdfb";
const INK = "#141414";
const MUTED = "#555555";
const TEAL = "#0f766e";

/** Branded OG card for the priorities brief — query params optional overrides. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const asOf = searchParams.get("asOf") || new Date().toISOString().slice(0, 10);
  const must = searchParams.get("must") || "Must-study topics from 15+ years of papers";
  const due = searchParams.get("due") || "Due-for-return watchlist included";

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: PAPER,
          padding: 56,
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          color: INK,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div
            style={{
              display: "flex",
              fontSize: 22,
              color: TEAL,
              fontWeight: 600,
            }}
          >
            {asOf}
          </div>
          <div style={{ display: "flex", fontSize: 58, fontWeight: 700, lineHeight: 1.1, maxWidth: 980 }}>
            Priority list for the next NEET PG
          </div>
          <div style={{ display: "flex", fontSize: 26, color: MUTED, maxWidth: 900 }}>
            {must}
          </div>
          <div style={{ display: "flex", fontSize: 24, color: TEAL }}>{due}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: TEAL }}>
            NEET PG Priorities
          </div>
          <div style={{ display: "flex", fontSize: 18, color: MUTED, maxWidth: 420, textAlign: "right" }}>
            Memory-based sources only. Not official NBE papers. Forecasts, not guarantees.
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}

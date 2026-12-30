import { ImageResponse } from "next/og";

export const runtime = "edge";

/* The image renderer has no CSS variables: these mirror app/tokens.css. */
const PAPER = "#fdfdfb";
const INK = "#141414";
const MUTED = "#555555";
const TEAL = "#0f766e";
const SOFT = "#cdf3ef";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const topic = searchParams.get("topic") || "Topic";
  const subject = searchParams.get("subject") || "MBBS";
  const scoreNum = Number(searchParams.get("score") || 0);
  const count = searchParams.get("n") || "";
  const band = searchParams.get("band") || "";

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
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div
            style={{
              display: "flex",
              fontSize: 22,
              color: TEAL,
              fontWeight: 600,
            }}
          >
            NEET PG Priorities
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 54,
              fontWeight: 700,
              lineHeight: 1.15,
              maxWidth: 960,
            }}
          >
            {topic.slice(0, 80)}
          </div>
          <div style={{ display: "flex", fontSize: 28, color: MUTED }}>{subject}</div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
              <span style={{ fontSize: 72, fontWeight: 700, color: INK }}>
                {scoreNum ? scoreNum.toFixed(1) : "n/a"}
              </span>
              <span style={{ fontSize: 28, color: MUTED }}>importance</span>
            </div>
            <div style={{ display: "flex", gap: 16, fontSize: 24, color: MUTED }}>
              {count ? <span>{count} questions</span> : null}
              {band ? (
                <span
                  style={{
                    background: SOFT,
                    padding: "4px 14px",
                    borderRadius: 8,
                    color: INK,
                    fontWeight: 600,
                  }}
                >
                  {band}
                </span>
              ) : null}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              fontSize: 18,
              color: MUTED,
              maxWidth: 320,
              textAlign: "right",
            }}
          >
            Scored on frequency, recurrence and recency
            <span style={{ marginTop: 6 }}>Memory-based, not official NBE papers</span>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}

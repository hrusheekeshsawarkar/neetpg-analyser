import type { ReactNode } from "react";

/** Inline **bold** only: the packs use nothing else inside a line. */
function inline(text: string): ReactNode[] {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i} className="font-semibold">{part}</strong> : part));
}

const cells = (line: string) => line.replace(/^\||\|\s*$/g, "").split("|").map((c) => c.trim());

/** "2010,2011,2012,2014" reads better as "2010–2012, 2014". */
function yearRanges(text: string) {
  if (!/^\d{4}(,\d{4})+$/.test(text)) return text;
  const ys = text.split(",").map(Number);
  const out: string[] = [];
  for (let i = 0; i < ys.length; ) {
    let j = i;
    while (ys[j + 1] === ys[j] + 1) j++;
    out.push(i === j ? `${ys[i]}` : `${ys[i]}–${ys[j]}`);
    i = j + 1;
  }
  return out.join(", ");
}

/**
 * Renders the revision packs written by analysis/generate_subject_packs.py.
 * Covers what that script emits: headings, quotes, bullet lists and tables.
 */
export function PackDocument({ markdown }: { markdown: string }) {
  const lines = markdown.split(/\r?\n/);
  const out: ReactNode[] = [];

  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    if (!line.trim() || line.startsWith("# ")) {
      i++; // the page already shows the pack title
    } else if (line.startsWith("## ")) {
      out.push(<h2 key={i} className="mt-12 first:mt-0">{inline(line.slice(3))}</h2>);
      i++;
    } else if (line.startsWith("> ")) {
      out.push(<p key={i} className="text-muted">{inline(line.slice(2).replace(" · ", ", "))}</p>);
      i++;
    } else if (line.startsWith("- ")) {
      const key = i;
      const items: string[] = [];
      while (lines[i]?.startsWith("- ")) items.push(lines[i++].slice(2));
      out.push(
        <ul key={key} className="ledger mt-4">
          {items.map((t, n) => (
            <li key={n} className="py-2">{inline(t.replace(" — ", ", "))}</li>
          ))}
        </ul>,
      );
    } else if (line.startsWith("|")) {
      const key = i;
      const rows: string[][] = [];
      while (lines[i]?.startsWith("|")) rows.push(cells(lines[i++]));
      const [head, , ...body] = rows;
      out.push(
        <div key={key} className="mt-4 overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>{head.map((h) => <th key={h}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {body.map((r, n) => (
                <tr key={n}>
                  {r.map((c, k) => (
                    <td key={k} className={k === 0 ? "font-semibold!" : "num"}>{inline(yearRanges(c))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else {
      out.push(<p key={i}>{inline(line)}</p>);
      i++;
    }
  }
  return <article className="max-w-[56rem]">{out}</article>;
}

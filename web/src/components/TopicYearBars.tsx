/** Yearly question counts for one topic. Empty years keep a baseline tick. */
export function TopicYearBars({ years, values }: { years: number[]; values: number[] }) {
  if (!years.length || values.length !== years.length) return null;
  const max = Math.max(...values, 1);

  return (
    <ol
      className="grid gap-1 sm:gap-3"
      style={{ gridTemplateColumns: `repeat(${years.length}, minmax(0, 1fr))` }}
    >
      {years.map((y, i) => (
        <li key={y} className="grid gap-1 text-center">
          <span className="flex h-52 flex-col justify-end gap-1 border-b border-ink">
            <span className="num text-xs text-ink-2 sm:text-sm">{values[i] || ""}</span>
            <span
              className="block bg-accent"
              style={{ height: `${(values[i] / max) * 86}%` }}
            />
          </span>
          <span className={`num text-xs ${values[i] ? "text-ink-2" : "text-muted"}`}>
            <span className="hidden sm:inline">{y}</span>
            <span className="sm:hidden">{String(y).slice(2)}</span>
          </span>
          {!values[i] && <span className="sr-only">not asked</span>}
        </li>
      ))}
    </ol>
  );
}

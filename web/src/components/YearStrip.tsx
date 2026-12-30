/**
 * The sixteen-year strip: one cell per exam year, filled when the topic was
 * asked and darker the more often it was. Used on every topic row.
 */
export function YearStrip({
  years,
  values,
  className = "",
}: {
  years: number[];
  values: number[];
  className?: string;
}) {
  if (!years.length || values.length !== years.length) return null;
  const max = Math.max(...values, 1);
  const missed = years.filter((_, i) => !values[i]);

  return (
    <span
      role="img"
      aria-label={`Asked in ${years.length - missed.length} of ${years.length} years, ${years[0]} to ${years[years.length - 1]}${
        missed.length && missed.length <= 6 ? `. Not in ${missed.join(", ")}` : ""
      }`}
      className={`grid h-5 w-40 shrink-0 gap-[2px] ${className}`}
      style={{ gridTemplateColumns: `repeat(${years.length}, minmax(0, 1fr))` }}
    >
      {years.map((y, i) => (
        <span
          key={y}
          title={`${y}: ${values[i]}`}
          style={{
            background: values[i]
              ? `color-mix(in oklab, var(--color-accent) ${Math.round(30 + 70 * Math.sqrt(values[i] / max))}%, var(--color-paper))`
              : "var(--color-rule-2)",
          }}
        />
      ))}
    </span>
  );
}

/** First and last year, sized to sit above a column of strips. */
export function YearStripAxis({ years, className = "" }: { years: number[]; className?: string }) {
  if (!years.length) return null;
  return (
    <span className={`num flex w-40 shrink-0 justify-between text-xs text-muted ${className}`}>
      <span>{years[0]}</span>
      <span>{years[years.length - 1]}</span>
    </span>
  );
}

/** Priority band. Only the two bands worth acting on get a tag. */
export function BandTag({ band }: { band?: string }) {
  if (!band) return null;
  if (band === "Must") return <span className="tag tag-on">Must</span>;
  if (band === "High") return <span className="tag">High</span>;
  return <span className="text-sm text-muted">{band}</span>;
}

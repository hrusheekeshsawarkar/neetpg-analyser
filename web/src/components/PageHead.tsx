import type { ReactNode } from "react";

export function PageHead({
  title,
  children,
  actions,
  trail,
}: {
  title: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  trail?: ReactNode;
}) {
  return (
    <header className="grid gap-4">
      {trail && <nav aria-label="Breadcrumb" className="meta">{trail}</nav>}
      <h1 className="max-w-[24ch]">{title}</h1>
      {children && <div className="max-w-[65ch] text-ink-2">{children}</div>}
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}

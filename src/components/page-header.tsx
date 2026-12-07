import type { ReactNode } from "react";
import { cx } from "./cx";

// The top of a page: a small label, the title with its status beside it (a
// Badge: Active, Paused), a line of explanation, and actions on the right.
// A record's page puts its main actions here, as outline IconButtons. "display" sets the title in Instrument Serif: keep it
// for the one headline of a landmark moment, such as a welcome page.
export function PageHeader({
  eyebrow,
  title,
  status,
  description,
  actions,
  display = false,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  status?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  display?: boolean;
  className?: string;
}) {
  return (
    <header className={cx("flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="flex max-w-2xl flex-col gap-2">
        {eyebrow && <p className="text-sm font-medium text-brand-ink">{eyebrow}</p>}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className={cx(display ? "font-serif text-5xl leading-[1.02] sm:text-6xl" : "text-3xl font-semibold tracking-tight sm:text-[34px]", "text-ink")}>{title}</h1>
          {status && <div className="flex">{status}</div>}
        </div>
        {description && <p className="text-[17px] leading-relaxed text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

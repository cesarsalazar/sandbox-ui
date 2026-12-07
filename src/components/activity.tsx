import type { ReactNode } from "react";
import { cx } from "./cx";

// What happened to a record, newest first: the date, then one plain line
// saying who did what ("Paused by César Salazar"). Goes in a Card under a
// Section titled Activity, at the end of the record's page.
export function ActivityList({ items, empty = "Nothing yet.", className }: { items: { when: ReactNode; text: ReactNode }[]; empty?: ReactNode; className?: string }) {
  if (items.length === 0) return <p className={cx("text-[15px] text-ink-muted", className)}>{empty}</p>;
  return (
    <ol className={cx("flex flex-col gap-2.5 text-sm", className)}>
      {items.map((it, i) => (
        <li key={i} className="flex gap-3">
          <span className="tabular w-24 shrink-0 whitespace-nowrap text-ink-faint">{it.when}</span>
          <span className="min-w-0 text-ink">{it.text}</span>
        </li>
      ))}
    </ol>
  );
}

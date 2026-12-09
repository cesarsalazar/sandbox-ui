"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button, type ButtonSize } from "./button";
import { Logo } from "./logo";
import { cx } from "./cx";

// Printing part of a page: a receipt, a confirmation, a record.
//
// PrintPage says what goes on paper. It is invisible on screen, and while one
// is on the page, printing prints it and nothing else: no top bar, no buttons,
// no colour wash. It is drawn straight into <body>, outside any card or
// dialog, so a dialog's scrolling can't cut it short and a sheet's position
// can't move it. It is always in the light theme, since paper is white
// whatever the screen shows. One per page.
//
// PrintButton opens the browser's print dialog, which also offers Save as PDF.
export function PrintPage({
  appName,
  title,
  description,
  footer,
  children,
}: {
  appName: string; // under the logo, as in the top bar: "Vote"
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode; // a closing line, such as who may see this
  children?: ReactNode;
}) {
  const [body, setBody] = useState<HTMLElement | null>(null);
  useEffect(() => setBody(document.body), []);
  if (!body) return null;
  return createPortal(
    <div data-theme="light" className="sbx-print flex-col gap-6 bg-surface p-8 text-ink">
      <div className="flex items-center gap-3 text-ink">
        <Logo className="h-5 w-auto" />
        <span className="text-[15px] font-semibold">{appName}</span>
      </div>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-[15px] text-ink-muted">{description}</p>}
      </div>
      {children}
      {footer && <p className="border-t border-line pt-4 text-sm text-ink-muted">{footer}</p>}
    </div>,
    body,
  );
}

export function PrintButton({
  label = "Print",
  variant = "secondary",
  size = "sm",
  className,
}: {
  label?: string;
  variant?: "primary" | "secondary" | "ghost";
  size?: ButtonSize;
  className?: string;
}) {
  return (
    <Button variant={variant} size={size} className={cx("print:hidden", className)} onClick={() => window.print()}>
      {label}
    </Button>
  );
}

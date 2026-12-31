"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ElementType, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "./icons";
import { cx } from "./cx";
import type { Platform } from "../pwa";

// ---------------------------------------------------------------- tab bar

// The tabs at the bottom of a phone screen: the three or four places people go
// most. It takes each platform's own form: on iPhone a capsule floating over
// the page (the page shows through), on Android a full-width bar with a pill
// behind the current tab's icon. Choose with `platform` (see
// platformFromUserAgent in pwa.ts). Phones only; desktop has the SideNav.
export function TabBar({ platform, children, className }: { platform: Platform; children: ReactNode; className?: string }) {
  if (platform === "ios") return <GlassTabBar className={className}>{children}</GlassTabBar>;
  return (
    <nav
      data-platform={platform}
      className={cx("group/tabs fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface/95 pb-safe backdrop-blur-xl md:hidden", className)}
    >
      {children}
    </nav>
  );
}

// How far a finger moves on the bar before it's dragging the lens, not
// tapping a tab; and how far the page scrolls before the bar shrinks.
const DRAG_PX = 8;
const SHRINK_AFTER_PX = 120;
const SCROLL_STEP_PX = 8;

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// iPhone's tab bar as iOS 26 draws it, in Liquid Glass, and as it behaves:
// - The current tab sits in a lens of brighter glass that slides with a
//   spring to the next tab, stretching as it goes.
// - Touching the bar swells the lens; sliding along it carries the lens from
//   tab to tab, and letting go opens the tab under it.
// - Scrolling down shrinks the bar to the current tab's icon in a small
//   capsule; scrolling up, or tapping it, brings it back.
// - Tapping the tab you're on takes its screen back to the top.
// The tabs are TabBarItems; the current one is the one marked active.
function GlassTabBar({ children, className }: { children: ReactNode; className?: string }) {
  const nav = useRef<HTMLElement>(null);
  const stretch = useRef<HTMLSpanElement>(null);
  // The current tab's place on the bar, and which tab it is (its address).
  const [lens, setLens] = useState<{ x: number; w: number; tab: string } | null>(null);
  const [pressed, setPressed] = useState(false);
  // Where the finger is along the bar while dragging, in the bar's pixels.
  const [dragX, setDragX] = useState<number | null>(null);
  const [minimized, setMinimized] = useState(false);
  const touch = useRef<{ id: number; x: number; dragging: boolean } | null>(null);
  const over = useRef<HTMLElement | null>(null);
  // A drag's own click on the tab it ended on goes through; the browser's
  // click that follows a drag doesn't.
  const passClick = useRef(false);
  const afterDrag = useRef(false);

  const tabs = () => Array.from(nav.current?.querySelectorAll<HTMLElement>(":scope > a, :scope > [data-tab]") ?? []);

  // Where the current tab is, for the lens. Measured after every render (the
  // current tab may have changed) and whenever the bar changes size.
  const measure = useCallback(() => {
    const current = nav.current?.querySelector<HTMLElement>(':scope > [aria-current="page"]');
    const next = current ? { x: current.offsetLeft, w: current.offsetWidth, tab: current.getAttribute("href") ?? "" } : null;
    setLens((was) => (was?.x === next?.x && was?.w === next?.w && was?.tab === next?.tab ? was : next));
  }, []);
  useLayoutEffect(measure);
  useEffect(() => {
    if (!nav.current || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(nav.current);
    return () => watch.disconnect();
  }, [measure]);

  // Another tab opened: the lens stretches on its way there, and a shrunk
  // bar opens again.
  const tab = lens?.tab ?? null;
  const lastTab = useRef(tab);
  useEffect(() => {
    if (tab === lastTab.current) return;
    const from = lastTab.current;
    lastTab.current = tab;
    setMinimized(false);
    if (from !== null && tab !== null && !reducedMotion()) {
      stretch.current?.animate(
        [{ transform: "scale(1, 1)" }, { transform: "scale(1.22, 0.88)", offset: 0.35 }, { transform: "scale(1, 1)" }],
        { duration: 460, easing: "ease-out" }
      );
    }
  }, [tab]);

  // Scrolling down shrinks the bar; scrolling up brings it back.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const moved = y - last;
      if (Math.abs(moved) < SCROLL_STEP_PX) return;
      last = y;
      if (moved > 0 && y > SHRINK_AFTER_PX) setMinimized(!!nav.current?.querySelector(':scope > [aria-current="page"]'));
      else if (moved < 0) setMinimized(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const tabAt = (clientX: number) =>
    tabs().find((t) => {
      const r = t.getBoundingClientRect();
      return clientX >= r.left && clientX < r.right;
    }) ?? null;
  const markOver = (tab: HTMLElement | null) => {
    if (over.current === tab) return;
    over.current?.removeAttribute("data-over");
    tab?.setAttribute("data-over", "");
    over.current = tab;
  };
  const endTouch = () => {
    touch.current = null;
    markOver(null);
    setPressed(false);
    setDragX(null);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (minimized || !e.isPrimary || e.button !== 0) return;
    touch.current = { id: e.pointerId, x: e.clientX, dragging: false };
    setPressed(true);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const t = touch.current;
    if (!t || t.id !== e.pointerId || !nav.current) return;
    if (!t.dragging) {
      if (Math.abs(e.clientX - t.x) < DRAG_PX) return;
      t.dragging = true;
      nav.current.setPointerCapture(e.pointerId);
    }
    setDragX(e.clientX - nav.current.getBoundingClientRect().left);
    markOver(tabAt(e.clientX));
  };
  const onPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    const target = t.dragging ? tabAt(e.clientX) : null;
    const dragged = t.dragging;
    endTouch();
    if (!dragged) return;
    afterDrag.current = true;
    setTimeout(() => (afterDrag.current = false), 400);
    if (target) {
      passClick.current = true;
      target.click();
      passClick.current = false;
    }
  };

  const onClickCapture = (e: React.MouseEvent<HTMLElement>) => {
    if (passClick.current) return;
    const stop = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (afterDrag.current) return stop();
    if (minimized) {
      stop();
      setMinimized(false);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    // The tab you're on: back to the top of its screen. On a screen further
    // in (someone's page under Members), the tab goes to its first screen.
    const link = (e.target as Element).closest("a");
    if (link?.getAttribute("aria-current") === "page" && new URL(link.href, location.href).pathname === location.pathname) {
      stop();
      window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
    }
  };

  // While dragging, the lens is centred under the finger, inside the bar.
  const width = nav.current?.clientWidth ?? 0;
  const lensX =
    lens && dragX !== null ? Math.max(4, Math.min(width - lens.w - 4, dragX - lens.w / 2)) : (lens?.x ?? 0);
  return (
    <nav
      ref={nav}
      data-platform="ios"
      data-own-drag
      data-minimized={minimized || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={endTouch}
      onClickCapture={onClickCapture}
      className={cx(
        "sbx-glass sbx-tabs group/tabs fixed left-5 z-40 flex touch-none select-none rounded-[34px] p-1 md:hidden",
        "bottom-[max(10px,calc(env(safe-area-inset-bottom,0px)-10px))]",
        className
      )}
    >
      {lens && (
        <span
          aria-hidden
          className="sbx-tabs-lens pointer-events-none absolute top-1 left-0 h-[54px]"
          data-dragging={dragX !== null || undefined}
          style={{ width: lens.w, transform: `translateX(${lensX}px)` }}
        >
          <span className={cx("block size-full transition-transform duration-200", pressed && "scale-[1.12]")}>
            <span ref={stretch} className="sbx-glass-lens block size-full rounded-[27px]" />
          </span>
        </span>
      )}
      {children}
    </nav>
  );
}

// One tab: an icon (22px; an avatar for the person's own tab) and a label.
export function TabBarItem({
  href,
  icon,
  active = false,
  onClick,
  as: LinkComponent = "a",
  children,
}: {
  href: string;
  icon: ReactNode;
  active?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  as?: ElementType;
  children: ReactNode;
}) {
  return (
    <LinkComponent
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      draggable={false}
      className={cx(
        "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 transition-colors",
        "group-data-[platform=ios]/tabs:h-[54px] group-data-[platform=ios]/tabs:rounded-[27px] group-data-[platform=ios]/tabs:text-[10px]",
        "group-data-[platform=android]/tabs:h-16 group-data-[platform=android]/tabs:text-xs",
        active ? "font-semibold text-brand-ink" : "text-ink-muted",
      )}
    >
      <span
        className={cx(
          "flex h-[26px] items-center justify-center",
          "group-data-[platform=android]/tabs:h-[30px] group-data-[platform=android]/tabs:w-14 group-data-[platform=android]/tabs:rounded-full",
          active && "group-data-[platform=android]/tabs:bg-brand-soft",
        )}
      >
        {icon}
      </span>
      <span className="sbx-tab-label">{children}</span>
    </LinkComponent>
  );
}

// ---------------------------------------------------------------- top bar

// The top of a phone screen that isn't a tab's first screen: one way out on
// the left (back or close), the title, and the screen's one action on the
// right. It stays at the top as the page scrolls, under the status bar.
// `below` holds what must stay in view under the bar, like a failed save.
export function PhoneBar({
  left,
  title,
  right,
  below,
  className,
}: {
  left?: ReactNode;
  title: ReactNode;
  right?: ReactNode;
  below?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cx("sticky top-0 z-30 border-b border-line bg-paper/90 pt-safe backdrop-blur-xl md:hidden", className)}>
      <div className="flex h-14 items-center gap-1 px-2">
        <div className="flex min-w-10 justify-start">{left}</div>
        <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-semibold text-ink">{title}</h1>
        <div className="flex min-w-10 justify-end">{right}</div>
      </div>
      {below}
    </header>
  );
}

const barControl = "inline-flex size-10 items-center justify-center rounded-full text-ink active:bg-sunken";

export function PhoneBarBack({
  href,
  label,
  onClick,
  as: LinkComponent = "a",
}: {
  href: string;
  /** Where it goes, for screen readers: "Members". */
  label: string;
  onClick?: (e: React.MouseEvent) => void;
  as?: ElementType;
}) {
  return (
    <LinkComponent href={href} onClick={onClick} aria-label={`Back to ${label}`} className={barControl}>
      <ChevronLeftIcon size={26} strokeWidth={2} />
    </LinkComponent>
  );
}

export function PhoneBarClose({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Close" className={barControl}>
      <XIcon size={22} strokeWidth={2} />
    </button>
  );
}

// The bar's one action, as a small pill: Send, Save, Done.
export function PhoneBarAction({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="h-9 rounded-full bg-brand px-4 text-[15px] font-semibold text-on-brand disabled:opacity-40"
    >
      {children}
    </button>
  );
}

// The first screen of a tab starts with its name in large type, instead of a
// bar: "Members", "Postcards". Clears the status bar in an installed app.
export function LargeTitle({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx("flex items-center justify-between gap-3 pt-safe md:hidden", className)}>
      <h1 className="pt-4 text-[32px] leading-tight font-semibold tracking-tight text-ink">{children}</h1>
      {action && <div className="pt-4">{action}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- rows

// A phone's list of settings or choices: full-width rows between hairlines,
// straight on the page, with a small heading above each group.
export function RowGroup({ title, footer, children, className }: { title?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("flex flex-col", className)}>
      {title && <h2 className="pb-1 text-[13px] font-semibold tracking-wide text-ink-muted uppercase">{title}</h2>}
      <div className="divide-y divide-line">{children}</div>
      {footer && <p className="pt-2 text-sm text-ink-muted">{footer}</p>}
    </section>
  );
}

const rowBase = "flex min-h-14 w-full items-center gap-3 py-3 text-left text-[17px]";

// A row that opens another screen (with an arrow), or does something (a
// button, like Log out; `danger` for one that removes or ends something).
// `value` is what it's set to now, in grey before the arrow.
export function Row({
  href,
  onClick,
  icon,
  label,
  value,
  danger = false,
  as: LinkComponent = "a",
}: {
  href?: string;
  onClick?: () => void;
  icon?: ReactNode;
  label: ReactNode;
  value?: ReactNode;
  danger?: boolean;
  as?: ElementType;
}) {
  const inner = (
    <>
      {icon && <span className={cx("flex w-7 shrink-0 justify-center", danger ? "text-danger" : "text-ink-muted")}>{icon}</span>}
      <span className={cx("shrink-0", danger ? "text-danger" : "text-ink")}>{label}</span>
      {value && <span className="ml-auto min-w-0 truncate text-[15px] text-ink-muted">{value}</span>}
      {href && <ChevronRightIcon size={18} className={cx("shrink-0 text-ink-faint", !value && "ml-auto")} />}
    </>
  );
  if (href) {
    return (
      <LinkComponent href={href} className={rowBase}>
        {inner}
      </LinkComponent>
    );
  }
  return (
    <button type="button" onClick={onClick} className={rowBase}>
      {inner}
    </button>
  );
}

// A row with a Switch at the end: a setting that's on or off. The whole row
// toggles it. Pass the Switch as `control`. Phone-sized on a phone, desktop-
// sized on desktop, so the same settings list serves both.
export function SwitchRow({ label, description, control }: { label: ReactNode; description?: ReactNode; control: ReactNode }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center gap-4 py-3 md:min-h-12 md:py-2.5">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[17px] text-ink md:text-[15px]">{label}</span>
        {description && <span className="text-sm text-ink-muted">{description}</span>}
      </span>
      {control}
    </label>
  );
}

// ---------------------------------------------------------------- photo viewer

// A photo shown whole, on black, over everything: a profile photo tapped to
// see it properly. Tap anywhere, Escape, or the close button to go back.
export function PhotoViewer({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      root.style.overflow = overflow;
    };
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={alt} onClick={onClose} className="sbx-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-black">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="max-h-full max-w-full object-contain" />
      <button
        type="button"
        onClick={onClose}
        aria-label="Close photo"
        className="absolute top-[calc(env(safe-area-inset-top,0px)+12px)] right-4 inline-flex size-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur"
      >
        <XIcon size={20} strokeWidth={2} />
      </button>
    </div>
  );
}

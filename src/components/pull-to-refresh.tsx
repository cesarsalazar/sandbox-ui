"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { RefreshIcon } from "./icons";
import { cx } from "./cx";

// How far the page is pulled, in pixels, before letting go refreshes it.
const THRESHOLD = 72;
// The page follows the finger at less than its speed, and stops here.
const RESISTANCE = 0.5;
const MAX = 120;

// Pulling a phone's page down from the top to refresh it, as in a native
// app: a refresh icon comes down with the page and turns as it's pulled, and
// letting go past the mark calls onRefresh, the icon spinning until it's
// done. Wrap a screen's content in it. Touch only; a mouse or a keyboard
// never sees it, so a screen needs no other way in for that reason alone.
// The browser's own pull-to-refresh is turned off while it's on the page.
// A touch that starts on an element marked data-own-drag (the tab bar) is
// left to it.
export function PullToRefresh({
  onRefresh,
  children,
  className,
}: {
  onRefresh: () => Promise<unknown> | void;
  children: ReactNode;
  className?: string;
}) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  // A finger is on the page and pulling: the page follows it with no easing.
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const pulled = useRef(0);
  const busy = useRef(false);
  const refresh = useRef(onRefresh);
  useEffect(() => {
    refresh.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    const root = document.documentElement;
    const before = root.style.overscrollBehaviorY;
    root.style.overscrollBehaviorY = "contain";

    const down = (e: TouchEvent) => {
      // Not from a control that takes its own drags, like the tab bar.
      const own = (e.target as Element | null)?.closest?.("[data-own-drag]");
      const t = e.touches[0];
      start.current = !busy.current && !own && window.scrollY <= 0 && e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY } : null;
    };
    const move = (e: TouchEvent) => {
      if (start.current === null) return;
      const touch = e.touches[0];
      if (!touch) return;
      const dy = touch.clientY - start.current.y;
      const dx = touch.clientX - start.current.x;
      // Down, more than sideways, from the top of the page.
      if (dy <= 0 || Math.abs(dx) > dy || window.scrollY > 0) {
        if (pulled.current) setPull((pulled.current = 0));
        return;
      }
      // The page is ours to move now, not the browser's to bounce.
      e.preventDefault();
      setDragging(true);
      setPull((pulled.current = Math.min(MAX, dy * RESISTANCE)));
    };
    const up = () => {
      if (start.current === null) return;
      start.current = null;
      setDragging(false);
      const far = pulled.current >= THRESHOLD;
      if (!far) {
        setPull((pulled.current = 0));
        return;
      }
      busy.current = true;
      setRefreshing(true);
      setPull((pulled.current = THRESHOLD));
      Promise.resolve()
        .then(() => refresh.current())
        .catch(() => {})
        .finally(() => {
          busy.current = false;
          setRefreshing(false);
          setPull((pulled.current = 0));
        });
    };

    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: false });
    window.addEventListener("touchend", up);
    window.addEventListener("touchcancel", up);
    return () => {
      root.style.overscrollBehaviorY = before;
      window.removeEventListener("touchstart", down);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
      window.removeEventListener("touchcancel", up);
    };
  }, []);

  const moving = dragging && !refreshing;
  const ready = pull >= THRESHOLD;
  return (
    <div className={className}>
      <div
        aria-hidden={!refreshing}
        role="status"
        aria-label={refreshing ? "Refreshing" : undefined}
        className="pointer-events-none fixed inset-x-0 top-0 z-30 flex justify-center pt-safe"
        style={{
          transform: `translateY(${pull - 44}px)`,
          opacity: Math.min(1, pull / THRESHOLD),
          transition: moving ? "none" : "transform 200ms ease, opacity 200ms ease",
        }}
      >
        <span
          className={cx(
            "mt-2 flex size-9 items-center justify-center rounded-full bg-surface shadow-card",
            ready || refreshing ? "text-brand" : "text-ink-muted"
          )}
        >
          <RefreshIcon
            size={18}
            className={refreshing ? "animate-spin" : undefined}
            style={refreshing ? undefined : { transform: `rotate(${(pull / THRESHOLD) * 270}deg)` }}
          />
        </span>
      </div>
      <div
        style={{
          transform: pull ? `translateY(${pull}px)` : undefined,
          transition: moving ? "none" : "transform 200ms ease",
        }}
      >
        {children}
      </div>
    </div>
  );
}

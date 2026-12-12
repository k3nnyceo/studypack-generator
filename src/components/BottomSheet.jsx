import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// A sheet that slides up from the bottom of the screen, where a thumb can
// reach it (a centred card on wider screens). Swipe it down to close (from
// anywhere on it while it's scrolled to the top), tap outside, or press
// Escape. `label` (or `labelledBy`) names it for screen readers.
export default function BottomSheet({
  onClose,
  label,
  labelledBy,
  children,
  className = "",
}) {
  const panel = useRef(null);
  const [dy, setDy] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Slides away, then closes. Straight away when animations are off.
  const close = useCallback(() => {
    const calm =
      document.documentElement.hasAttribute("data-calm") ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (calm) return onCloseRef.current();
    setLeaving(true);
    setTimeout(() => onCloseRef.current(), 200);
  }, []);

  // Focus moves into the sheet and back after; the page behind doesn't scroll.
  useEffect(() => {
    const before = document.activeElement;
    panel.current?.focus({ preventScroll: true });
    const onKey = (e) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, [close]);

  // Swipe down to close. Touch events (not pointer) so the drag can stop the
  // page scrolling; a tap never starts a drag, so buttons inside still work.
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    let start = null;
    const onStart = (e) => {
      start =
        e.touches.length === 1
          ? { y: e.touches[0].clientY, t: Date.now(), dy: 0, dragging: false }
          : null;
    };
    const onMove = (e) => {
      if (!start) return;
      const d = e.touches[0].clientY - start.y;
      if (!start.dragging) {
        if (d > 6 && el.scrollTop <= 0) start.dragging = true;
        else if (Math.abs(d) > 6) start = null;
        if (!start?.dragging) return;
      }
      e.preventDefault();
      start.dy = Math.max(0, d);
      setDy(start.dy);
    };
    const onEnd = () => {
      if (!start?.dragging) return (start = null);
      const fast =
        start.dy / Math.max(1, Date.now() - start.t) > 0.5 && start.dy > 30;
      if (start.dy > 90 || fast) close();
      else setDy(0);
      start = null;
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [close]);

  const shift = leaving ? "100%" : `${dy}px`;
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="presentation"
    >
      <div
        className="sheet-fade absolute inset-0 bg-black/50"
        style={{
          opacity: leaving ? 0 : 1 - Math.min(dy / 400, 0.6),
          transition: dy && !leaving ? "none" : "opacity 200ms ease-out",
        }}
        onClick={close}
        aria-hidden
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={labelledBy ? undefined : label}
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={`sheet-up relative max-h-[85dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-left shadow-elevated outline-none sm:max-w-sm sm:rounded-3xl sm:pt-5 ${className}`}
        style={{
          transform: shift === "0px" ? undefined : `translateY(${shift})`,
          transition:
            dy && !leaving
              ? "none"
              : "transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)",
        }}
      >
        <div
          className="sticky top-0 z-10 -mx-5 flex justify-center bg-inherit pt-2.5 pb-3 sm:hidden"
          aria-hidden
        >
          <span className="h-1.5 w-10 rounded-full bg-stone-300" />
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

import { useLayoutEffect, type RefObject } from "react";

const GAP = 10;

/** How far a box has to slide sideways to be whole on a screen `width` wide. */
export function slideInside(left: number, right: number, width: number): number {
  if (left < GAP) return GAP - left;
  if (right > width - GAP) return Math.max(GAP - left, width - GAP - right);
  return 0;
}

/** A menu hangs from its button, and on a phone that can leave half of it outside: it slides until it is all there. */
export function useInsideScreen(ref: RefObject<HTMLElement | null>, open: boolean) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !el) return;
    const place = () => {
      el.style.translate = "";
      const r = el.getBoundingClientRect();
      const by = slideInside(r.left, r.right, document.documentElement.clientWidth);
      if (by) el.style.translate = `${Math.round(by)}px 0`;
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [ref, open]);
}

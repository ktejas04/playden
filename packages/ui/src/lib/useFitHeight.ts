import { type RefObject, useLayoutEffect, useRef, useState } from "react";

/**
 * The height from the element's top to the bottom of the window, less `reserve` px, for a game
 * board sized by the height it has left (D67). Null until measured.
 */
export function useFitHeight<T extends HTMLElement>(
  reserve = 0,
): [RefObject<T | null>, number | null] {
  const ref = useRef<T>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const next = Math.max(0, Math.round(window.innerHeight - top - reserve));
      setHeight((now) => (now === next ? now : next));
    };
    measure();
    // Content above the board can change height (a banner, the title), not just the window.
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [reserve]);
  return [ref, height];
}

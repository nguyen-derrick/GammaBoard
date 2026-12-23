"use client";

import { useEffect, useRef, useState } from "react";

/** Measured width, so chart text stays the same size on every screen. */
export function useWidth(initial = 1080) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = new ResizeObserver(() => setWidth(Math.max(240, el.clientWidth)));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return [ref, width] as const;
}

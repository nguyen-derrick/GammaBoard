import { direction, formatPct, pctFrom } from "@/lib/levels";

/** "▲ +1.5%": how far a level is from the price now. */
export function Pct({ price, level, color }: { price: number; level: number; color: string }) {
  const pct = pctFrom(price, level);
  const dir = direction(pct);
  return (
    <span className="gb-pct num" style={{ color }}>
      {dir !== "level" && (
        <svg viewBox="0 0 10 10" aria-hidden="true">
          <path d={dir === "up" ? "M5 1l4.5 8h-9z" : "M5 9L.5 1h9z"} fill="currentColor" />
        </svg>
      )}
      {formatPct(pct)}
    </span>
  );
}

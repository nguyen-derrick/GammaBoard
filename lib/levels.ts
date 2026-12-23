/**
 * Turns a calculated profile into what the page says and draws: percentages,
 * the one-sentence reading, axis ticks and label positions.
 * Pure functions, tested in levels.test.ts.
 */

import { formatDollars, type GexProfile } from "./gex";

/** Which way the pull leans when every price is added up. */
export type Lean = "slow" | "fast";

/** Distance from the price now to a level, in percent of the price now. */
export function pctFrom(price: number, level: number): number {
  return price > 0 ? (level / price - 1) * 100 : 0;
}

/** "+1.5%", "−4.4%", "+0.25%", "0.0%": two decimals only for the small ones. */
export function formatPct(pct: number): string {
  const size = Math.abs(pct);
  if (size < 0.005) return "0.0%";
  return `${pct > 0 ? "+" : "−"}${size < 0.995 ? size.toFixed(2) : size.toFixed(1)}%`;
}

/** "up", "down", or "level" once rounded to what we print. */
export function direction(pct: number): "up" | "down" | "level" {
  if (Math.abs(pct) < 0.005) return "level";
  return pct > 0 ? "up" : "down";
}

/** Whole numbers for index prices, one decimal for smaller prices. */
export function formatLevel(value: number): string {
  const digits = Math.abs(value) >= 1000 || Number.isInteger(value) ? 0 : 1;
  return value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function leanOf(profile: GexProfile): Lean {
  return profile.netGex >= 0 ? "slow" : "fast";
}

/** One sentence that adds the whole picture up. */
export function readPicture(profile: GexProfile): { lean: Lean; name: string; text: string } {
  const { flip, spot, netGex } = profile;
  const lean = leanOf(profile);
  const away = flip === null ? 0 : pctFrom(spot, flip);
  const tip =
    flip === null ? "There is no tipping point in range."
    : Math.abs(away) < 0.15 ? "The price is right by its tipping point."
    : `The tipping point is ${formatPct(Math.abs(away)).slice(1)} ${away > 0 ? "higher" : "lower"}.`;
  return {
    lean,
    name: lean === "slow" ? "Leans Slow" : "Leans Fast",
    text: `overall, firms may trade about ${formatDollars(Math.abs(netGex))} ${lean === "slow" ? "against" : "along with"} a 1% move. ${tip}`,
  };
}

/** Nearest "round" step (1, 2, 2.5, 5 or 10 times a power of ten). */
export function niceStep(raw: number): number {
  if (!(raw > 0)) return 1;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const options = [1, 2, 2.5, 5, 10].map((m) => m * pow);
  return options.reduce((best, o) =>
    Math.abs(o - raw) < Math.abs(best - raw) ? o : best
  );
}

/** Round tick values inside [min, max]. */
export function niceTicks(min: number, max: number, count: number): number[] {
  if (!(max > min)) return [min];
  const step = niceStep((max - min) / count);
  const ticks: number[] = [];
  for (let i = Math.ceil(min / step); i * step <= max + step * 1e-9; i++) {
    ticks.push(Number((i * step).toPrecision(12)));
  }
  return ticks;
}

/** Axis labels: "$4B", "$500M". */
export function shortDollars(v: number): string {
  return formatDollars(v).replace(".0B", "B");
}

/**
 * Move label positions apart so they never overlap, keeping their order and
 * staying inside [min, max]. Close labels fan out evenly around their middle,
 * so each stays near its own level. Returned in the order they were given.
 */
export function spread(
  positions: number[],
  gap: number,
  min: number,
  max: number
): number[] {
  const order = positions
    .map((y, i) => ({ y, i }))
    .sort((a, b) => a.y - b.y || a.i - b.i);
  // Take the gap out, average any labels that would then be out of order,
  // and put the gap back.
  const groups: { sum: number; count: number }[] = [];
  order.forEach((o, rank) => {
    groups.push({ sum: o.y - rank * gap, count: 1 });
    while (groups.length > 1) {
      const b = groups[groups.length - 1];
      const a = groups[groups.length - 2];
      if (a.sum / a.count <= b.sum / b.count) break;
      a.sum += b.sum;
      a.count += b.count;
      groups.pop();
    }
  });
  const top = max - (positions.length - 1) * gap;
  const out = new Array<number>(positions.length);
  let rank = 0;
  for (const g of groups) {
    const base = Math.max(min, Math.min(top, g.sum / g.count));
    for (let k = 0; k < g.count; k++, rank++) out[order[rank].i] = base + rank * gap;
  }
  return out;
}

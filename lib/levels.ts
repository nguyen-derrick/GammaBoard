/**
 * Turns a calculated profile into what the page says and draws: percentages,
 * the one-sentence reading, the slider range and label positions.
 * Pure functions, tested in levels.test.ts.
 */

import type { GexProfile } from "./gex";

export type Zone = "calm" | "jumpy";

/** Distance from the price now to a level, in percent of the price now. */
export function pctFrom(price: number, level: number): number {
  return price > 0 ? (level / price - 1) * 100 : 0;
}

/** "+1.5%", "−4.4%", "0.0%" */
export function formatPct(pct: number): string {
  const abs = Math.abs(pct).toFixed(1);
  if (abs === "0.0") return "0.0%";
  return `${pct > 0 ? "+" : "−"}${abs}%`;
}

/** "up", "down", or "level" once rounded to the one decimal we print. */
export function direction(pct: number): "up" | "down" | "level" {
  if (Math.abs(pct).toFixed(1) === "0.0") return "level";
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

export function zoneOf(profile: GexProfile): Zone {
  return profile.netGex >= 0 ? "calm" : "jumpy";
}

/** Is the calm side the one above the tipping point? */
export function calmIsAbove(profile: GexProfile): boolean {
  const { flip, spot } = profile;
  if (flip === null) return true;
  return (zoneOf(profile) === "calm") === (spot >= flip);
}

/** One sentence that reads the whole picture. */
export function readPicture(profile: GexProfile): {
  zone: Zone;
  name: string;
  text: string;
} {
  const zone = zoneOf(profile);
  const calm = zone === "calm";
  const name = calm ? "Calm zone" : "Jumpy zone";
  const size = calm ? "smaller" : "bigger";
  const { flip, spot } = profile;

  if (flip === null) {
    return {
      zone,
      name,
      text: `moves tend to be ${size} here, and there is no tipping point in range.`,
    };
  }

  const pct = pctFrom(spot, flip);
  const away = `${Math.abs(pct).toFixed(1)}%`;
  if (Math.abs(pct) < 1) {
    return {
      zone,
      name,
      text: `moves tend to be ${size} here, but the tipping point is only ${away} away.`,
    };
  }
  return {
    zone,
    name,
    text: calm
      ? `moves tend to be smaller here, with ${away} of room before the market may turn jumpy.`
      : `moves tend to be bigger here, and calm may return about ${away} ${pct > 0 ? "higher" : "lower"}.`,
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

/**
 * Slider range of about 5% either side. The ends sit a whole number of steps
 * from the starting price, so the starting price is always a real slider stop.
 */
export function sliderRange(base: number, step: number) {
  const half = Math.max(1, Math.floor((base * 0.05) / step + 1e-9)) * step;
  return { min: base - half, max: base + half, step };
}

/** Where the "play" button takes the price: just past the tipping point. */
export function playTarget(
  base: number,
  flip: number | null,
  range: { min: number; max: number; step: number }
): number {
  if (flip === null || flip <= range.min || flip >= range.max) return range.min;
  const past = flip < base ? flip - base * 0.015 : flip + base * 0.015;
  const snapped = base + Math.round((past - base) / range.step) * range.step;
  return Math.min(range.max, Math.max(range.min, snapped));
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

/**
 * Pull over time. The same contracts are priced again at each candle's price
 * and with the time they had left then, so the trail shows levels building up
 * as the price comes near and as contracts get close to their end.
 * Tested in trail.test.ts.
 */

import { HISTORY, PER_DAY, type Candle } from "./candles";
import type { ExpiryFilter } from "./chain";
import { rowGex, type ChainRow } from "./gex";
import { heatStep } from "./field";
import { buildHeat, movePrice, type MarketView } from "./heatmap";

/** Pull at each strike, one map per candle. `from` is the first candle's number. */
export function trailOf(rows: ChainRow[], base: number, candles: Candle[], from: number, filter: ExpiryFilter): Map<number, number>[] {
  const counted = filter === "all" ? rows : rows.filter((r) => r.expiry === filter);
  return candles.map((c, i) => {
    const age = Math.max(0, HISTORY - 1 - from - i) / PER_DAY / 365;
    const spot = base * (1 + c.close / 100);
    const out = new Map<number, number>();
    for (const r of counted) out.set(r.strike, (out.get(r.strike) ?? 0) + rowGex(age > 0 ? { ...r, t: r.t + age } : r, spot));
    return out;
  });
}

/** Dots weaker than this share of the strongest are left out. */
const FAINT = 0.05;
export const STEPS = 5;
/** Size of a dot, 0 (not drawn) to 5. */
export function dotStep(gex: number, max: number): number {
  const share = max > 0 ? Math.abs(gex) / max : 0;
  return share < FAINT ? 0 : Math.min(STEPS, 1 + Math.floor(share ** 0.6 * STEPS));
}

/** Four 15-minute candles make an hour. */
export const HOUR = 4;

/**
 * How much stronger or weaker each strike's pull is than an hour ago, in
 * percent. Blank strikes and small changes are left out.
 */
export function hourChange(view: MarketView, rows: ChainRow[], candles: Candle[], filter: ExpiryFilter): Map<number, number> {
  const out = new Map<number, number>();
  const ago = candles[candles.length - 1 - HOUR]?.close;
  if (ago === undefined) return out;
  const before = new Map(buildHeat(rows, movePrice(view.base, ago), filter).map((r) => [r.strike, r.total.gex]));
  const max = Math.max(0, ...view.heat.map((r) => Math.abs(r.total.gex)));
  for (const { strike, total } of view.heat) {
    const was = before.get(strike) ?? 0;
    if (heatStep(total.gex, max) === 0 || was === 0 || was > 0 !== total.gex > 0) continue;
    const change = (total.gex / was - 1) * 100;
    if (Math.abs(change) >= 5) out.set(strike, Math.min(999, Math.round(change)));
  }
  return out;
}

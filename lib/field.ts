/**
 * The scale the price chart and the three boards share: percent from the last
 * real price. Tested in field.test.ts.
 */

import type { Candle } from "./candles";
import type { Range } from "./drawing";
import { BUCKETS, type Column, type HeatRow, type MarketView } from "./heatmap";
import { formatLevel, pctFrom } from "./levels";

/** The furthest the chart and boards can be moved, in percent from the starting price. */
export const REACH = 2.5;
/** Levels this close together, in percent points, count as agreeing. */
export const AGREE_WITHIN = 0.3;

/** Distance from the top, 0 to 1, for a percent from the starting price. */
export const place = (pct: number, y: Range) => (y.hi - pct) / (y.hi - y.lo);

/** The opening view: every marked level the markets have nearby, with some room. */
export function frame(views: MarketView[], candles: Candle[]): Range {
  const marks = views.flatMap((v) =>
    [v.profile.callWall, v.profile.putWall].flatMap((l) => {
      const pct = l === null ? Infinity : pctFrom(v.base, l);
      return Math.abs(pct) <= 1.4 ? [pct] : [];
    })
  );
  return {
    lo: Math.min(-0.55, ...marks, ...candles.map((c) => c.low)) - 0.12,
    hi: Math.max(0.55, ...marks, ...candles.map((c) => c.high)) + 0.12,
  };
}

export interface Band {
  row: HeatRow;
  /** 0 to 1 from the top of the field */
  top: number;
  height: number;
}

/** Every strike in reach, highest first, each filling the space to its neighbours. */
export function bands(view: MarketView, y: Range): Band[] {
  const { heat, base } = view;
  const out: Band[] = [];
  for (let i = heat.length - 1; i >= 0; i--) {
    const here = heat[i].strike;
    const up = heat[i + 1]?.strike ?? here + (here - (heat[i - 1]?.strike ?? here));
    const down = heat[i - 1]?.strike ?? here - (up - here);
    const top = Math.max(0, place(pctFrom(base, (here + up) / 2), y));
    const bottom = Math.min(1, place(pctFrom(base, (here + down) / 2), y));
    if (bottom - top > 1e-6) out.push({ row: heat[i], top, height: bottom - top });
  }
  return out;
}

/** The biggest single cell in a market, so its colours use the full range. */
export function peak(view: MarketView, counted: Column[] = BUCKETS): number {
  return Math.max(0, ...view.heat.flatMap((r) => counted.map((c) => Math.abs(r[c].gex))));
}

const BLANK = 0.02;
const CURVE = 0.5;

/** Colour step 0 (hardly any pull) to 8 (the strongest cell). */
export function heatStep(value: number, max: number): number {
  const share = max > 0 ? Math.abs(value) / max : 0;
  if (share < BLANK) return 0;
  const floor = BLANK ** CURVE;
  return Math.min(8, 1 + Math.floor(((Math.min(1, share) ** CURVE - floor) / (1 - floor)) * 8));
}

export type LevelKind = "slow" | "speed";
export interface SharedLevel {
  kind: LevelKind;
  /** the level in each market, or null when it has none */
  levels: (number | null)[];
  /** percent from the starting price, averaged over the markets that have one */
  pct: number | null;
  agree: boolean;
}

/** Do the markets have this level at the same distance from their own starting price? */
export function sharedLevels(views: MarketView[]): Record<LevelKind, SharedLevel> {
  const read = (kind: LevelKind, pick: (v: MarketView) => number | null): SharedLevel => {
    const levels = views.map(pick);
    const pcts = views.flatMap((v, i) => (levels[i] === null ? [] : [pctFrom(v.base, levels[i] as number)]));
    const gap = pcts.length > 0 ? Math.max(...pcts) - Math.min(...pcts) : 0;
    return {
      kind,
      levels,
      pct: pcts.length > 0 ? pcts.reduce((a, b) => a + b, 0) / pcts.length : null,
      agree: pcts.length === views.length && gap <= AGREE_WITHIN,
    };
  };
  return {
    slow: read("slow", (v) => v.profile.callWall),
    speed: read("speed", (v) => v.profile.putWall),
  };
}

/** What the agreement means, in one sentence that holds still while the price moves. */
export function agreementText(views: MarketView[]): string {
  const { slow, speed } = sharedLevels(views);
  const near = [slow, speed].filter((l) => l.agree).sort((a, b) => Math.abs(a.pct ?? 0) - Math.abs(b.pct ?? 0))[0];
  if (!near) return "The three markets disagree here, which is a weaker signal.";
  return `All three agree: ${near.kind === "slow" ? "calls" : "puts"} are strongest near ${formatLevel(near.levels[0] as number)} on the ${views[0].name}.`;
}

/** The smallest label step that leaves room for the numbers, given pixels per point. */
export function labelStep(base: number, pxPerPoint: number): number {
  const steps = base >= 1000 ? [5, 10, 20, 50, 100, 200] : [1, 2, 5, 10, 20];
  return steps.find((s) => s * pxPerPoint >= 24) ?? steps[steps.length - 1];
}

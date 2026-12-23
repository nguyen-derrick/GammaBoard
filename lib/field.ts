/**
 * The scale the price chart and the three boards share: percent from where the
 * day started. Tested in field.test.ts.
 */

import type { Candle } from "./candles";
import type { Range } from "./drawing";
import { BUCKETS, type Column, type HeatRow, type MarketView } from "./heatmap";
import { formatPct, pctFrom, zoneOf } from "./levels";

/** The furthest the chart and boards can be moved, in percent from the starting price. */
export const REACH = 9;
/** Levels this close together, in percent points, count as agreeing. */
export const AGREE_WITHIN = 0.6;

/** Distance from the top, 0 to 1, for a percent from the starting price. */
export const place = (pct: number, y: Range) => (y.hi - pct) / (y.hi - y.lo);

/** The opening view: every marked level the markets have nearby, with some room. */
export function frame(views: MarketView[], candles: Candle[]): Range {
  const marks = views.flatMap((v) =>
    [v.profile.callWall, v.profile.putWall, v.profile.flip].flatMap((l) => {
      const pct = l === null ? Infinity : pctFrom(v.base, l);
      return Math.abs(pct) <= 5.2 ? [pct] : [];
    })
  );
  return {
    lo: Math.min(-2.2, ...marks, ...candles.map((c) => c.low)) - 0.6,
    hi: Math.max(2.2, ...marks, ...candles.map((c) => c.high)) + 0.6,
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

/** Rows closer than this, as a share of the board's height, cannot both hold text. */
const LINE = 0.031;

/**
 * The strikes that get their numbers written out. When rows are thin or cut off
 * at the edge, the ones that matter most go first.
 */
export function labelled(list: Band[], first: (number | null)[]): Set<number> {
  const rank = (b: Band) => (first.includes(b.row.strike) ? Infinity : Math.abs(b.row.total.gex));
  const taken: number[] = [];
  const out = new Set<number>();
  for (const b of [...list].sort((a, c) => rank(c) - rank(a) || a.top - c.top)) {
    const mid = b.top + b.height / 2;
    if (mid < LINE / 2 || mid > 1 - LINE / 2 || taken.some((t) => Math.abs(t - mid) < LINE)) continue;
    taken.push(mid);
    out.add(b.row.strike);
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

export type LevelKind = "slow" | "tip" | "speed";
export interface SharedLevel {
  kind: LevelKind;
  /** the level in each market, or null when it has none */
  levels: (number | null)[];
  /** percent from the price now, averaged over the markets that have one */
  pct: number | null;
  agree: boolean;
}

/** Do the markets have this level at the same distance from their own price? */
export function sharedLevels(views: MarketView[]): Record<LevelKind, SharedLevel> {
  const read = (kind: LevelKind, pick: (v: MarketView) => number | null): SharedLevel => {
    const levels = views.map(pick);
    const pcts = views.flatMap((v, i) => (levels[i] === null ? [] : [pctFrom(v.spot, levels[i] as number)]));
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
    tip: read("tip", (v) => v.profile.flip),
    speed: read("speed", (v) => v.profile.putWall),
  };
}

/** The live headline. */
export function verdict(views: MarketView[]): { title: string; mood: "calm" | "jumpy" | "split" } {
  const calm = views.filter((v) => zoneOf(v.profile) === "calm").length;
  const n = views.length;
  if (n === 1) return { title: `${views[0].name} Looks ${calm ? "Calm" : "Jumpy"}`, mood: calm ? "calm" : "jumpy" };
  if (calm === n) return { title: "All Three Markets Look Calm", mood: "calm" };
  if (calm === 0) return { title: "All Three Markets Look Jumpy", mood: "jumpy" };
  return { title: calm === 1 ? "1 of 3 Markets Looks Calm" : `${calm} of ${n} Markets Look Calm`, mood: "split" };
}

/** What the agreement means, in one sentence about the nearest level they share. */
export function agreementText({ slow, speed }: Record<LevelKind, SharedLevel>): string {
  const near = [slow, speed]
    .filter((l) => l.agree)
    .sort((a, b) => Math.abs(a.pct ?? 0) - Math.abs(b.pct ?? 0))[0];
  if (!near) return "The markets disagree on these levels, which is a weaker signal.";
  const verb = near.kind === "slow" ? "slow" : "speed up";
  const pct = near.pct ?? 0;
  return formatPct(pct) === "0.0%"
    ? `All three agree: moves may ${verb} right at the current price.`
    : `All three agree: moves may ${verb} about ${Math.abs(pct).toFixed(1)}% ${pct > 0 ? "above" : "below"} the current price.`;
}

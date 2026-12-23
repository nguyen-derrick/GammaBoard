/**
 * The shared field on the home page: three markets on one scale, measured in
 * percent from where the day started. Tested in field.test.ts.
 */

import { BUCKETS, type Column, type HeatRow, type MarketView } from "./heatmap";
import { formatPct, pctFrom, zoneOf } from "./levels";

/** The field reaches this many percent above and below the starting price. */
export const REACH = 6.2;
/** Levels this close together, in percent points, count as agreeing. */
export const AGREE_WITHIN = 0.6;

/** Distance from the top, 0 to 1, for a percent from the starting price. */
export const place = (pct: number) => (REACH - pct) / (2 * REACH);

export interface Band {
  row: HeatRow;
  /** 0 to 1 from the top of the field */
  top: number;
  height: number;
}

/** Every strike in reach, highest first, each filling the space to its neighbours. */
export function bands(view: MarketView): Band[] {
  const { heat, base } = view;
  const out: Band[] = [];
  for (let i = heat.length - 1; i >= 0; i--) {
    const here = heat[i].strike;
    const up = heat[i + 1]?.strike ?? here + (here - (heat[i - 1]?.strike ?? here));
    const down = heat[i - 1]?.strike ?? here - (up - here);
    const top = Math.max(0, place(pctFrom(base, (here + up) / 2)));
    const bottom = Math.min(1, place(pctFrom(base, (here + down) / 2)));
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

/** What the agreement means, in one sentence. The nearer danger comes first on a jumpy day. */
export function agreementText(levels: Record<LevelKind, SharedLevel>, mood: "calm" | "jumpy" | "split" = "calm"): string {
  const say = (l: SharedLevel, verb: string) =>
    formatPct(l.pct ?? 0) === "0.0%"
      ? `All three agree: moves may ${verb} right at the current price.`
      : `All three agree: moves may ${verb} about ${Math.abs(l.pct ?? 0).toFixed(1)}% ${(l.pct ?? 0) > 0 ? "above" : "below"} the current price.`;
  const { slow, speed } = levels;
  const order = [slow.agree && say(slow, "slow"), speed.agree && say(speed, "speed up")];
  if (mood === "jumpy") order.reverse();
  return order.find(Boolean) || "The markets disagree on where moves may slow or speed up, which is a weaker signal.";
}

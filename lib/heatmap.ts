/**
 * Data and wording for the three heatmaps: pull per strike and time left,
 * which rows to show, the shared percent move and the comparison sentence.
 * The option maths itself lives in gex.ts. Tested in heatmap.test.ts.
 */

import { EXPIRY_META, type ExpiryFilter } from "./chain";
import { buildProfile, rowGex, type ChainRow, type ExpiryBucket, type GexProfile } from "./gex";
import { formatLevel, pctFrom, zoneOf } from "./levels";

export const BUCKETS = Object.keys(EXPIRY_META) as ExpiryBucket[];
export type Column = ExpiryBucket | "total";
export const COLUMNS: Column[] = [...BUCKETS, "total"];
export const COLUMN_LABEL: Record<Column, string> = {
  ...(Object.fromEntries(BUCKETS.map((b) => [b, EXPIRY_META[b].label])) as Record<ExpiryBucket, string>),
  total: "Total",
};

/** The price can move this many percent either way, in steps of 0.1%. */
export const MOVE_LIMIT = 6;
export const MOVE_STEP = 0.1;

export interface Cell {
  gex: number;
  callOi: number;
  putOi: number;
}
export type HeatRow = { strike: number } & Record<Column, Cell>;

export interface MarketView {
  id: string;
  /** "S&P 500" */
  name: string;
  /** price before any move */
  base: number;
  spot: number;
  profile: GexProfile;
  /** ascending by strike */
  heat: HeatRow[];
  /** distance between the rows shown on the home page; 0 shows every strike */
  rowStep: number;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/** Every market moves by the same percent. */
export function movePrice(base: number, pct: number): number {
  const moved = base * (1 + pct / 100);
  if (pct === 0) return base;
  return base >= 1000 ? Math.round(moved) : base >= 10 ? round1(moved) : Number(moved.toFixed(4));
}

/** Pull and open contracts for every strike, by time left and in total. */
export function buildHeat(rows: ChainRow[], spot: number, filter: ExpiryFilter): HeatRow[] {
  const map = new Map<number, HeatRow>();
  const empty = (): Cell => ({ gex: 0, callOi: 0, putOi: 0 });
  for (const row of rows) {
    let entry = map.get(row.strike);
    if (!entry) {
      entry = { strike: row.strike, "0dte": empty(), weekly: empty(), monthly: empty(), quarterly: empty(), total: empty() };
      map.set(row.strike, entry);
    }
    const gex = rowGex(row, spot);
    const cells = filter === "all" || filter === row.expiry ? [entry[row.expiry], entry.total] : [entry[row.expiry]];
    for (const cell of cells) {
      cell.gex += gex;
      if (row.side === "call") cell.callOi += row.openInterest;
      else cell.putOi += row.openInterest;
    }
  }
  return [...map.values()].sort((a, b) => a.strike - b.strike);
}

export function buildView(
  market: { id: string; name: string; base: number; rows: ChainRow[]; rowStep: number },
  pct: number,
  filter: ExpiryFilter
): MarketView {
  const { rows, ...rest } = market;
  const spot = movePrice(market.base, pct);
  const kept = filter === "all" ? rows : rows.filter((r) => r.expiry === filter);
  return { ...rest, spot, profile: buildProfile(kept, spot), heat: buildHeat(rows, spot, filter) };
}

/** The strike with the biggest total pull, in either direction. */
export function strongest(view: MarketView): HeatRow | null {
  return view.heat.reduce<HeatRow | null>(
    (best, r) => (Math.abs(r.total.gex) > Math.abs(best?.total.gex ?? 0) ? r : best),
    null
  );
}

/**
 * The strikes to show, highest first. The window is set by the starting price
 * and stays put while the price moves through it; it only slides when the
 * price gets to an edge. Slow-Down and Speed-Up strikes inside the window are
 * always kept, even when they fall between two of the regular rows.
 */
export function visibleRows(view: MarketView, count: number, step = view.rowStep): HeatRow[] {
  const { base, spot, heat } = view;
  const { flip, callWall, putWall } = view.profile;
  const list = step > 0 ? heat.filter((r) => Math.abs(r.strike / step - Math.round(r.strike / step)) < 1e-9) : heat;
  if (list.length <= count) return [...list].reverse();

  const above = flip !== null && flip > base ? Math.ceil(count * 0.55) : Math.floor(count * 0.42);
  const firstAbove = (price: number) => {
    const i = list.findIndex((r) => r.strike > price);
    return i === -1 ? list.length : i;
  };
  let start = firstAbove(base) + above - count;
  const at = firstAbove(spot);
  start = Math.min(start, at - 1);
  start = Math.max(start, at + 1 - count);
  start = Math.max(0, Math.min(list.length - count, start));
  const shown = list.slice(start, start + count);

  for (const wall of [callWall, putWall]) {
    const lo = shown[0].strike;
    const hi = shown[shown.length - 1].strike;
    if (wall === null || wall < lo || wall > hi || shown.some((r) => r.strike === wall)) continue;
    const row = heat.find((r) => r.strike === wall);
    if (!row) continue;
    shown.push(row);
    // Keep the row count steady: drop the end that is further from the price.
    shown.sort((a, b) => a.strike - b.strike);
    const lowIsFurther = spot - shown[0].strike > shown[shown.length - 1].strike - spot;
    const canDrop = (low: boolean) => {
      const [end, next] = low ? [shown[0], shown[1]] : [shown[shown.length - 1], shown[shown.length - 2]];
      return end.strike !== callWall && end.strike !== putWall && (low ? next.strike <= spot : next.strike > spot);
    };
    const low = canDrop(lowIsFurther) ? lowIsFurther : !lowIsFurther;
    if (canDrop(low)) {
      if (low) shown.shift();
      else shown.pop();
    } else {
      // Both ends are needed, so drop the regular row next to the new one.
      const i = shown.indexOf(row);
      const near = shown[i + 1].strike === callWall || shown[i + 1].strike === putWall || i + 1 === shown.length - 1 ? i - 1 : i + 1;
      shown.splice(near, 1);
    }
  }
  return shown.reverse();
}

export type GridItem =
  | { kind: "strike"; row: HeatRow }
  | { kind: "price" }
  /** where: the tipping point sits in view, or beyond the top or bottom row */
  | { kind: "tip"; where: "in" | "above" | "below" | "none" };

/** Rows plus the Price Now and Tipping Point lines, in price order. */
export function gridItems(rows: HeatRow[], spot: number, flip: number | null): GridItem[] {
  const lines: { value: number; item: GridItem }[] = [{ value: spot, item: { kind: "price" } }];
  if (flip !== null && rows.length > 0) {
    const where = flip > rows[0].strike ? "above" : flip < rows[rows.length - 1].strike ? "below" : "in";
    lines.push({ value: flip, item: { kind: "tip", where } });
  }
  lines.sort((a, b) => b.value - a.value);
  const items: GridItem[] = [];
  for (const row of rows) {
    while (lines.length > 0 && lines[0].value >= row.strike) items.push(lines.shift()!.item);
    items.push({ kind: "strike", row });
  }
  items.push(...lines.map((l) => l.item));
  if (flip === null) items.push({ kind: "tip", where: "none" });
  return items;
}

/** Colour strength 0 (barely any) to 5 (strongest), on one scale per market. */
export function heatLevel(value: number, max: number): number {
  const share = max > 0 ? Math.abs(value) / max : 0;
  return [0.015, 0.07, 0.18, 0.38, 0.7].filter((edge) => share >= edge).length;
}

/** One unit for a whole panel, so cells stay short and comparable. */
export function heatUnit(max: number): { size: number; word: string } {
  if (max >= 5e8) return { size: 1e9, word: "billions" };
  if (max >= 5e5) return { size: 1e6, word: "millions" };
  return { size: 1e3, word: "thousands" };
}

/** "+4.38", "−0.42", "+152": always a sign, unless it rounds to zero. */
export function formatCell(value: number, unit: number): string {
  const n = Math.abs(value) / unit;
  const text = n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2);
  return text === "0.00" ? text : `${value > 0 ? "+" : "−"}${text}`;
}

/** "$4.4 billion", "$420 million" */
export function moneyWords(value: number): string {
  const v = Math.abs(value);
  if (v >= 9.995e8) return `$${(v / 1e9).toFixed(1)} billion`;
  if (v >= 9.995e5) return `$${(v / 1e6).toFixed(0)} million`;
  return `$${Math.round(v).toLocaleString("en-US")}`;
}

/** One plain sentence for a cell. */
export function explainCell(cell: Cell, strike: number, max: number): string {
  const at = formatLevel(strike);
  if (heatLevel(cell.gex, max) === 0) return `Very little pull at ${at}, so moves tend to pass straight through.`;
  const money = moneyWords(cell.gex);
  return cell.gex > 0
    ? `Near ${at}, firms may trade about ${money} against a 1% move, which tends to slow it.`
    : `Near ${at}, firms may trade about ${money} along with a 1% move, which may speed it up.`;
}

/** The row in another market at the same distance from its own price. */
export function sameDistance(view: MarketView, pct: number, count: number): HeatRow | null {
  const target = view.spot * (1 + pct / 100);
  return visibleRows(view, count).reduce<HeatRow | null>(
    (best, r) => (best === null || Math.abs(r.strike - target) < Math.abs(best.strike - target) ? r : best),
    null
  );
}

const NUMBERS = ["None", "One", "Two", "Three"];
const the = (view: MarketView) => `the ${view.name}`;
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** The headline and sentence that compare the markets. */
export function compareMarkets(views: MarketView[]): { headline: string; text: string; calm: number } {
  const calmOnes = views.filter((v) => zoneOf(v.profile) === "calm");
  const jumpyOnes = views.filter((v) => zoneOf(v.profile) === "jumpy");
  const calm = calmOnes.length;
  const n = views.length;

  const nearest = views
    .filter((v) => v.profile.flip !== null)
    .map((v) => ({ v, pct: pctFrom(v.spot, v.profile.flip as number) }))
    .sort((a, b) => Math.abs(a.pct) - Math.abs(b.pct))[0];
  const away = nearest ? `${Math.abs(nearest.pct).toFixed(1)}%` : "";

  if (n === 1) {
    const size = calm ? "smaller" : "bigger";
    return {
      calm,
      headline: `${views[0].name} in the ${calm ? "Calm" : "Jumpy"} Zone`,
      text: nearest
        ? `Moves tend to be ${size} here. The tipping point is ${away} away.`
        : `Moves tend to be ${size} here, and there is no tipping point in range.`,
    };
  }
  if (calm === n || calm === 0) {
    const size = calm ? "smaller" : "bigger";
    const zone = calm ? "Calm" : "Jumpy";
    return {
      calm,
      headline: `All ${NUMBERS[n] ?? n} in the ${zone} Zone`,
      text: nearest
        ? `Moves tend to be ${size}. ${capital(the(nearest.v))} is closest to ${calm ? "turning jumpy" : "calming down"}, ${away} away.`
        : `Moves tend to be ${size}, with no tipping point in range.`,
    };
  }
  const few = calm === 1 ? calmOnes[0] : jumpyOnes[0];
  return {
    calm,
    headline: `${calm} of ${n} in the Calm Zone`,
    text: `The markets are split. Moves tend to be ${calm === 1 ? "smaller" : "bigger"} in ${the(few)} and ${calm === 1 ? "bigger" : "smaller"} in the other two.`,
  };
}

/**
 * How far the play button moves the prices: just past the last tipping point
 * it can reach, in the direction where most of them are.
 */
export function playTarget(views: MarketView[]): number {
  const flips = views
    .filter((v) => v.profile.flip !== null)
    .map((v) => pctFrom(v.base, v.profile.flip as number));
  const up = flips.filter((p) => p > 0).length;
  const sign = up > flips.length - up ? 1 : -1;
  const inReach = flips.map((p) => p * sign).filter((p) => p > 0 && p < MOVE_LIMIT);
  const far = inReach.length > 0 ? Math.max(...inReach) + 0.5 : MOVE_LIMIT;
  return sign * Math.min(MOVE_LIMIT, round1(far));
}

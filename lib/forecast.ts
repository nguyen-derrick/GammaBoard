/**
 * Where the S&P 500 could be on each monthly options expiry through 2028.
 *
 * No single path is predicted. For every month since 1990 we know how far the
 * price moved next, and what the VIX expected at the time. Dividing one by the
 * other gives moves that can be compared across calm and nervous years. Today's
 * price and VIX turn them back into prices. Tested in forecast.test.ts.
 */

import { expiries } from "./expiry";
import { FIRST_YEAR, PRICES, VIX } from "./history";

/** The day the forecast starts from, and that day's S&P 500 close. */
export const START = "2026-12-24";
export const START_LABEL = "December 24, 2026";
export const TODAY = 7430.93;
/** The VIX that day was 14.82. */
export const VIX_NOW = 15;
/** January 2027 to December 2028. */
export const EXPIRIES = expiries([2027, 2028], START);
const FURTHEST = Math.ceil(EXPIRIES[EXPIRIES.length - 1].months);

/** The size of move the VIX expects over some months. */
const expected = (vix: number, months: number) => (vix / 100) * Math.sqrt(months / 12);

/** One past move, in units of what the VIX expected. */
const past = (i: number, months: number) => Math.log(PRICES[i + months] / PRICES[i]) / expected(VIX[i], months);

const sorted = (months: number, before = PRICES.length) =>
  Array.from({ length: before - months }, (_, i) => past(i, months)).sort((a, b) => a - b);
const MOVES = Array.from({ length: FURTHEST }, (_, i) => sorted(i + 1));

function share(list: number[], part: number): number {
  const at = part * (list.length - 1);
  const i = Math.floor(at);
  return list[i] + ((list[i + 1] ?? list[i]) - list[i]) * (at - i);
}

export interface Outlook {
  /** 8 in 10 past moves ended between these two */
  low: number;
  high: number;
  /** half of them ended between these two */
  innerLow: number;
  innerHigh: number;
  middle: number;
}

/** The past moves for a length of time between two whole months, and how to mix them. */
function around(months: number): { near: number[]; far: number[]; mix: number } {
  const whole = Math.max(1, Math.min(FURTHEST, Math.floor(months)));
  const near = MOVES[whole - 1];
  return { near, far: MOVES[whole] ?? near, mix: Math.max(0, Math.min(1, months - whole)) };
}

/** The spread of prices some months after today. Parts of a month count. */
export function outlook(months: number, vix = VIX_NOW): Outlook {
  if (months === 0) return { low: TODAY, high: TODAY, innerLow: TODAY, innerHigh: TODAY, middle: TODAY };
  const { near, far, mix } = around(months);
  const at = (part: number) => TODAY * Math.exp((share(near, part) * (1 - mix) + share(far, part) * mix) * expected(vix, months));
  return { low: at(0.1), high: at(0.9), innerLow: at(0.25), innerHigh: at(0.75), middle: at(0.5) };
}

/** The chance of being above a price that many months from now, 0 to 1. */
export function chanceAbove(price: number, months: number, vix = VIX_NOW): number {
  const { near, far, mix } = around(months);
  const need = Math.log(price / TODAY) / expected(vix, months);
  const above = (list: number[]) => list.filter((m) => m > need).length / list.length;
  return above(near) * (1 - mix) + above(far) * mix;
}

/**
 * The round price nearest the middle path. Contracts gather at round prices,
 * so that is where the pull is likely to be on expiry day. An estimate only.
 */
export const target = (o: Outlook) => Math.round(o.middle / 100) * 100;

/**
 * How often the price landed in the likely range, using only what was known at
 * the time of each check. The first ten years are kept for learning.
 */
export function backtest(months: number): { checks: number; inside: number } {
  let checks = 0;
  let inside = 0;
  for (let i = 120; i + months < PRICES.length; i++) {
    const known = sorted(months, i + 1);
    const move = past(i, months);
    checks++;
    if (move >= share(known, 0.1) && move <= share(known, 0.9)) inside++;
  }
  return { checks, inside: inside / checks };
}
/**
 * What the page says about the past, kept as numbers so it does not redo the work.
 * range: backtest() lands near 8 in 10 at every length up to two years. Those are
 * monthly averages. Checked on single days, one month out was nearer 7 in 10.
 * turned: how often the five trading days after a monthly expiry went the other way
 * from the five before, in percent, against all other weeks, on daily closes from
 * January 1990 to December 2026. The gap is too small to rule out chance (p = 0.4).
 */
export const PAST = { range: 8, monthOut: 7, expiries: 443, turned: 53, otherWeeks: 51 };

/** "Nov 2026" and its price, for the months before December 2026. */
export function pastMonths(count: number): { label: string; year: number; price: number }[] {
  return PRICES.slice(-count).map((price, k) => {
    const i = PRICES.length - count + k;
    return { label: new Date(Date.UTC(2000, i % 12, 1)).toLocaleString("en-US", { month: "short", timeZone: "UTC" }), year: FIRST_YEAR + Math.floor(i / 12), price };
  });
}

/** Estimates are shown to the nearest 10, so they do not look more exact than they are. */
export const about = (price: number) => (Math.round(price / 10) * 10).toLocaleString("en-US");

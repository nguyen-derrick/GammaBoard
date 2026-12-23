/**
 * Where the S&P 500 could be from January to June 2027.
 *
 * No single path is predicted. For every month since 1990 we know how far the
 * price moved next, and what the VIX expected at the time. Dividing one by the
 * other gives moves that can be compared across calm and nervous years. Today's
 * price and VIX turn them back into prices. Tested in forecast.test.ts.
 */

import { TICKERS } from "./chain";
import { FIRST_YEAR, PRICES, VIX } from "./history";

export const TODAY = TICKERS.SPX.spot;
/** The last VIX close on file, from December 21, 2026. */
export const VIX_NOW = 17;
export const MONTHS = ["January", "February", "March", "April", "May", "June"];

/** The size of move the VIX expects over some months. */
const expected = (vix: number, months: number) => (vix / 100) * Math.sqrt(months / 12);

/** One past move, in units of what the VIX expected. */
const past = (i: number, months: number) => Math.log(PRICES[i + months] / PRICES[i]) / expected(VIX[i], months);

const sorted = (months: number, before = PRICES.length) =>
  Array.from({ length: before - months }, (_, i) => past(i, months)).sort((a, b) => a - b);
const MOVES = MONTHS.map((_, i) => sorted(i + 1));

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

/** The spread of prices some months after today. 1 is January, 6 is June. */
export function outlook(months: number, vix = VIX_NOW): Outlook {
  if (months === 0) return { low: TODAY, high: TODAY, innerLow: TODAY, innerHigh: TODAY, middle: TODAY };
  const at = (part: number) => TODAY * Math.exp(share(MOVES[months - 1], part) * expected(vix, months));
  return { low: at(0.1), high: at(0.9), innerLow: at(0.25), innerHigh: at(0.75), middle: at(0.5) };
}

/** The chance of being above a price in that month, 0 to 1. */
export function chanceAbove(price: number, months: number, vix = VIX_NOW): number {
  const list = MOVES[months - 1];
  const need = Math.log(price / TODAY) / expected(vix, months);
  return list.filter((m) => m > need).length / list.length;
}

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
/** The six-month result of backtest(6), kept as a number so the page does not redo it. */
export const CHECKED = { checks: 317, inside: 79 };

/** "Nov 2026" and its price, for the months before December 2026. */
export function pastMonths(count: number): { label: string; year: number; price: number }[] {
  return PRICES.slice(-count).map((price, k) => {
    const i = PRICES.length - count + k;
    return { label: new Date(Date.UTC(2000, i % 12, 1)).toLocaleString("en-US", { month: "short", timeZone: "UTC" }), year: FIRST_YEAR + Math.floor(i / 12), price };
  });
}

/** Estimates are shown to the nearest 10, so they do not look more exact than they are. */
export const about = (price: number) => (Math.round(price / 10) * 10).toLocaleString("en-US");

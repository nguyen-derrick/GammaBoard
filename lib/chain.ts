/**
 * The opening data: December 23, 2026, at the 4 PM close in New York.
 *
 * Prices are the real closes. The contracts are modelled: the STRENGTH tables
 * say which prices stood out at 10:08 that morning, rounded to a scale of 10,
 * and modelChain works back to a set of option contracts that gives that pattern. Full contract data is paywalled, so none of it is stored here.
 * Real data can be pasted in as CSV (see csv.ts). Tested in chain.test.ts.
 */

import { bsGamma, type ChainRow, type ExpiryBucket } from "./gex";

export type TickerId = "SPX" | "SPY" | "QQQ";

/** When the prices were read. */
export const AS_OF = "December 23, 2026";

export interface TickerConfig {
  id: TickerId;
  /** short label for the market picker */
  short: string;
  name: string;
  /** the close */
  spot: number;
  /** the price at 10:08 AM, when STRENGTH was read */
  read: number;
  /** percent from the day before's close */
  day: number;
  strikeStep: number;
  /** strikes divisible by this carry more contracts */
  round: number;
  /** average implied volatility */
  iv: number;
  /** dollars of pull at a strength of 10 */
  peak: number;
  /** the highest price in STRENGTH; the rest follow one step apart */
  from: number;
}

export const TICKERS: Record<TickerId, TickerConfig> = {
  SPX: { id: "SPX", short: "S&P 500", name: "S&P 500 Index", spot: 7378.44, read: 7334.2, day: 0.825, strikeStep: 5, round: 25, iv: 0.125, peak: 2.4e9, from: 7395 },
  SPY: { id: "SPY", short: "SPY Fund", name: "SPDR S&P 500 ETF", spot: 734.44, read: 730.36, day: 0.788, strikeStep: 1, round: 5, iv: 0.125, peak: 1.6e9, from: 742 },
  QQQ: { id: "QQQ", short: "QQQ Fund", name: "Invesco QQQ Trust", spot: 677.26, read: 672.73, day: 1.206, strikeStep: 1, round: 5, iv: 0.17, peak: 9e8, from: 685 },
};

/** Highest price first. Above zero slows moves, below zero speeds them up. */
const STRENGTH: Record<TickerId, number[]> = {
  SPX: [4, 5, 0.1, 0.1, -3, -4.5, 0.1, 0, -1.5, 0.5, -8, 1, -0.5, 10, 0.5, 2, -1, 0.2, -0.5, -1.5, -1, 1.5, -1.5, -3, -1],
  SPY: [0.5, 0.1, 1.5, 0.5, 0.1, 0.2, 0.1, -0.2, -1, -0.5, 1.5, 10, -0.1, -3.5, 1.5, 3.5, 1, 0.5, -0.2, 0.5, -0.1, -0.2, 0, -0.1, 0.2],
  QQQ: [0.5, 0.2, 0.5, 1, 0.5, 0.1, 1.5, 0.5, -1, -0.1, 8, 10, 8.5, 6.5, -5.5, -4, -5, -0.1, -0.1, -0.5, 0.5, 0.5, 0.5, 0.2, 0.1],
};

export const EXPIRY_META: Record<ExpiryBucket, { label: string; t: number; ivBump: number }> = {
  "0dte": { label: "1 Day", t: 0.75 / 365, ivBump: 0.02 },
  weekly: { label: "1 Week", t: 7 / 365, ivBump: 0.01 },
  monthly: { label: "1 Month", t: 30 / 365, ivBump: 0 },
  quarterly: { label: "1 Quarter", t: 75 / 365, ivBump: -0.005 },
};
/** How the pull at one price splits by time left. Near dates carry the most. */
const SPLIT: Record<ExpiryBucket, number> = { "0dte": 0.46, weekly: 0.27, monthly: 0.18, quarterly: 0.09 };

/** Strikes are modelled this far from the price, in percent. */
const SPAN = 3.5;

/** Deterministic dice (mulberry32), so the page is the same on every visit. */
function dice(seed: string): () => number {
  let a = [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Contracts that add up to the morning's pattern at the morning's price. They hold for the whole day. */
export function modelChain(id: TickerId): { rows: ChainRow[]; spot: number; ticker: TickerConfig } {
  const ticker = TICKERS[id];
  const { spot, read, strikeStep: step, round, iv, peak, from } = ticker;
  const rand = dice(id);
  const rows: ChainRow[] = [];
  const top = Math.floor((read * (1 + SPAN / 100)) / step) * step;
  for (let strike = top; strike >= read * (1 - SPAN / 100); strike -= step) {
    const away = ((strike - read) / read) * 100;
    const known = STRENGTH[id][(from - strike) / step];
    // Further out there is no reading, so calls sit above and puts below, thinning with distance.
    const guess = Math.sign(away) * (strike % round === 0 ? 2.2 : 0.5) * (0.6 + rand() * 0.8) * Math.exp(-Math.abs(away) / 2);
    const dollars = ((known ?? guess) / 10) * peak;

    // A contract with a day left hardly reacts to a price it cannot get to.
    const share = (b: ExpiryBucket) => SPLIT[b] * (0.65 + rand() * 0.7) * (b === "0dte" ? Math.exp(-((away / 1.1) ** 2)) : 1);
    const buckets = (Object.keys(SPLIT) as ExpiryBucket[]).map((b) => ({ b, share: share(b) }));
    const whole = buckets.reduce((sum, x) => sum + x.share, 0);
    for (const { b, share: part } of buckets) {
      const { t, ivBump } = EXPIRY_META[b];
      const vol = iv + ivBump + Math.max(0, -away) * 0.004;
      const perContract = bsGamma(read, strike, vol, t) * 100 * read * read * 0.01;
      const net = (dollars * part) / whole / perContract;
      // Every price has buyers of both sides. The matching part cancels out.
      const both = Math.abs(net) * (0.25 + rand() * 0.4) + (peak * 0.004 * SPLIT[b]) / perContract;
      const add = (side: "call" | "put", count: number) => {
        if (count >= 1) rows.push({ strike, side, expiry: b, t, iv: vol, openInterest: Math.round(count) });
      };
      add("call", both + Math.max(0, net));
      add("put", both + Math.max(0, -net));
    }
  }
  return { rows, spot, ticker };
}

export type ExpiryFilter = "all" | ExpiryBucket;

export function filterByExpiry(rows: ChainRow[], filter: ExpiryFilter): ChainRow[] {
  return filter === "all" ? rows : rows.filter((r) => r.expiry === filter);
}

/**
 * Sample options chain generator.
 *
 * Live chain data (OPRA) is paywalled, so the app ships with a generator that
 * produces realistically shaped open interest: heavy OI at round strikes,
 * put skew below spot, call walls above, several expirations including 0DTE.
 * Everything is seeded so a given ticker + scenario always renders the same
 * chain. Real data can be pasted in as CSV (see csv.ts).
 */

import type { ChainRow, ExpiryBucket } from "./gex";

export type TickerId = "SPX" | "SPY" | "QQQ";
export type ScenarioId = "baseline" | "pin" | "trend" | "opex";

export interface TickerConfig {
  id: TickerId;
  /** short label for the market picker */
  short: string;
  name: string;
  spot: number;
  strikeStep: number;
  /** strikes divisible by this get the biggest OI boost */
  majorRound: number;
  minorRound: number;
  /** quieter strikes between the regular ones: this many dollars above each */
  between: number;
  /** overall OI scale so GEX magnitudes look right for the product */
  oiScale: number;
}

export const TICKERS: Record<TickerId, TickerConfig> = {
  SPX: {
    id: "SPX",
    short: "S&P 500",
    name: "S&P 500 Index",
    spot: 6800,
    strikeStep: 25,
    majorRound: 100,
    minorRound: 50,
    between: 0,
    oiScale: 2300,
  },
  SPY: {
    id: "SPY",
    short: "SPY Fund",
    name: "SPDR S&P 500 ETF",
    spot: 680,
    strikeStep: 5,
    majorRound: 10,
    minorRound: 5,
    between: 2,
    oiScale: 42000,
  },
  QQQ: {
    id: "QQQ",
    short: "QQQ Fund",
    name: "Invesco QQQ Trust",
    spot: 610,
    strikeStep: 5,
    majorRound: 10,
    minorRound: 5,
    between: 2,
    oiScale: 26000,
  },
};

export interface ScenarioConfig {
  id: ScenarioId;
  name: string;
  blurb: string;
  /** multiplies put / call OI globally */
  putMult: number;
  callMult: number;
  /** width of the OI bell around spot, as a fraction of spot */
  clusterWidth: number;
  /** added to base IV */
  ivShift: number;
  /** relative weight per expiry bucket */
  expiryWeights: Record<ExpiryBucket, number>;
  /** extra OI spike at the round strike nearest spot (the "pin") */
  pinBoost: number;
  /** how much of that spike is puts */
  pinPuts: number;
}

export const SCENARIOS: Record<ScenarioId, ScenarioConfig> = {
  baseline: {
    id: "baseline",
    name: "Normal",
    blurb:
      "A typical mix, with contracts spread across many end dates.",
    putMult: 1,
    callMult: 1,
    clusterWidth: 0.045,
    ivShift: 0,
    expiryWeights: { "0dte": 0.9, weekly: 1, monthly: 1.15, quarterly: 0.55 },
    pinBoost: 1,
    pinPuts: 0.9,
  },
  pin: {
    id: "pin",
    name: "Quiet",
    blurb:
      "Lots of contracts sit close to today's price, which tends to hold it in place.",
    putMult: 1.05,
    callMult: 1.35,
    clusterWidth: 0.022,
    ivShift: -0.02,
    expiryWeights: { "0dte": 1.9, weekly: 1.3, monthly: 0.8, quarterly: 0.3 },
    pinBoost: 3.4,
    pinPuts: 0.45,
  },
  trend: {
    id: "trend",
    name: "Jumpy",
    blurb:
      "Traders hold a lot of protection against a fall, and the day opens lower.",
    putMult: 1.85,
    callMult: 0.78,
    clusterWidth: 0.06,
    ivShift: 0.09,
    expiryWeights: { "0dte": 1.6, weekly: 1.4, monthly: 1, quarterly: 0.6 },
    pinBoost: 0.6,
    pinPuts: 0.9,
  },
  opex: {
    id: "opex",
    name: "Big Expiry",
    blurb:
      "Most contracts end on the same monthly date. Once they end, the levels can shift.",
    putMult: 0.95,
    callMult: 1.1,
    clusterWidth: 0.05,
    ivShift: 0.01,
    expiryWeights: { "0dte": 0.5, weekly: 0.5, monthly: 3.6, quarterly: 0.4 },
    pinBoost: 1.4,
    pinPuts: 0.9,
  },
};

export const EXPIRY_META: Record<
  ExpiryBucket,
  { label: string; t: number; ivBump: number }
> = {
  "0dte": { label: "1 Day", t: 0.75 / 365, ivBump: 0.03 },
  weekly: { label: "1 Week", t: 7 / 365, ivBump: 0.01 },
  monthly: { label: "1 Month", t: 30 / 365, ivBump: 0 },
  quarterly: { label: "1 Quarter", t: 75 / 365, ivBump: -0.01 },
};

/** Deterministic PRNG (mulberry32) so chains are stable per ticker+scenario */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Base IV with a put-skew smile: higher IV below spot, mild lift far above */
function smileIv(
  strike: number,
  spot: number,
  base: number,
  bump: number
): number {
  const m = Math.log(strike / spot);
  const skew = m < 0 ? -1.1 * m : 0.25 * m; // puts richer than calls
  const iv = base + bump + skew * base * 2.2;
  return Math.min(1.6, Math.max(0.07, iv));
}

export interface GeneratedChain {
  rows: ChainRow[];
  spot: number;
  ticker: TickerConfig;
  scenario: ScenarioConfig;
}

export function generateChain(
  tickerId: TickerId,
  scenarioId: ScenarioId
): GeneratedChain {
  const ticker = TICKERS[tickerId];
  const scenario = SCENARIOS[scenarioId];
  const rand = mulberry32(hashString(`${tickerId}:${scenarioId}`));

  const { spot, strikeStep, majorRound, minorRound, oiScale } = ticker;
  const baseIv = tickerId === "QQQ" ? 0.19 : 0.145;

  // Strikes across +/-10% of spot, snapped to the ticker's step
  const lo = Math.ceil((spot * 0.9) / strikeStep) * strikeStep;
  const hi = Math.floor((spot * 1.1) / strikeStep) * strikeStep;

  // The pin: round strike nearest spot
  const pinStrike = Math.round(spot / majorRound) * majorRound;
  // Call walls above, put shelves below (round levels, deterministic)
  const callWallStrike =
    Math.round((spot * 1.02) / majorRound) * majorRound;
  const putShelfStrike =
    Math.round((spot * 0.955) / majorRound) * majorRound;

  const rows: ChainRow[] = [];

  // The in-between strikes have their own dice, so the main ones never change.
  const list: number[] = [];
  for (let k = lo; k <= hi; k += strikeStep) list.push(k);
  if (ticker.between > 0) for (let k = lo; k < hi; k += strikeStep) list.push(k + ticker.between);

  for (const strike of list) {
    const dist = (strike - spot) / spot;

    // Bell-shaped base OI around spot, with a floor so the far wings are
    // never completely empty (they never are in a real chain)
    const bell = Math.max(
      Math.exp(-((dist / scenario.clusterWidth) ** 2)),
      0.04
    );

    // Round-number magnetism
    let round = 1;
    if (strike % majorRound === 0) round = 2.3;
    else if (strike % minorRound === 0) round = 1.45;
    else if (ticker.between > 0) round = 0.7;

    for (const bucket of Object.keys(EXPIRY_META) as ExpiryBucket[]) {
      const meta = EXPIRY_META[bucket];
      const w = scenario.expiryWeights[bucket];
      if (w <= 0) continue;

      // Calls concentrate at and above spot, puts below. Near-the-money
      // calls just under spot stay meaningful (overwrites gone ITM), which
      // is what keeps the flip under spot on a normal positive-gamma day.
      const callTilt =
        dist >= 0
          ? 1 + Math.min(dist / 0.05, 1.6)
          : Math.max(0.5, 1.05 + dist * 8);
      const putTilt = dist <= 0 ? 1 + Math.min(-dist / 0.06, 1.6) : 0.4;

      let callOi =
        oiScale * bell * round * w * callTilt * scenario.callMult;
      let putOi = oiScale * bell * round * w * putTilt * scenario.putMult;

      // Structural features
      if (strike === callWallStrike) callOi *= 3.1;
      if (strike === putShelfStrike) putOi *= 2.7;
      // Covered calls written at round levels earlier in the rally, now ITM
      if (dist < 0 && dist > -0.045) {
        if (strike % majorRound === 0) callOi *= 2.2;
        else if (strike % minorRound === 0) callOi *= 1.5;
      }
      if (strike === pinStrike) {
        callOi *= scenario.pinBoost;
        putOi *= scenario.pinBoost * scenario.pinPuts;
      }

      // Organic jitter, deterministic per run
      callOi *= 0.75 + rand() * 0.55;
      putOi *= 0.75 + rand() * 0.55;

      const iv = smileIv(
        strike,
        spot,
        baseIv + scenario.ivShift,
        meta.ivBump
      );

      if (callOi >= 1)
        rows.push({
          strike,
          side: "call",
          expiry: bucket,
          t: meta.t,
          iv,
          openInterest: Math.round(callOi),
        });
      if (putOi >= 1)
        rows.push({
          strike,
          side: "put",
          expiry: bucket,
          t: meta.t,
          iv,
          openInterest: Math.round(putOi),
        });
    }
  }

  // The jumpy scenario places spot below the flip by shifting spot down 2%
  const effectiveSpot =
    scenarioId === "trend" ? Math.round(spot * 0.978) : spot;

  return { rows, spot: effectiveSpot, ticker, scenario };
}

export type ExpiryFilter = "all" | ExpiryBucket;

export function filterByExpiry(
  rows: ChainRow[],
  filter: ExpiryFilter
): ChainRow[] {
  if (filter === "all") return rows;
  return rows.filter((r) => r.expiry === filter);
}

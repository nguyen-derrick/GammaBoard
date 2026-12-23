/**
 * GEX math library.
 *
 * Everything here is pure and unit-tested (see gex.test.ts). No packages:
 * Black-Scholes greeks are implemented from scratch.
 *
 * Dealer positioning convention (stated in the UI as well):
 * we assume dealers are net long the calls customers sold them and net short
 * the puts customers bought, i.e. call open interest contributes POSITIVE
 * dealer gamma and put open interest contributes NEGATIVE dealer gamma.
 * This is the common convention used by public GEX dashboards. It does not
 * hold when customer flow is inverted (e.g. heavy call buying), which is why
 * trading desks weight by trade direction data that is not public.
 */

export type OptionSide = "call" | "put";

export type ExpiryBucket = "0dte" | "weekly" | "monthly" | "quarterly";

export interface ChainRow {
  strike: number;
  side: OptionSide;
  expiry: ExpiryBucket;
  /** Years to expiration */
  t: number;
  /** Implied volatility, annualized (0.15 = 15%) */
  iv: number;
  openInterest: number;
}

export interface StrikeGex {
  strike: number;
  /** Net dealer GEX at this strike, dollars per 1% move in spot */
  gex: number;
  callGex: number;
  putGex: number;
  callOi: number;
  putOi: number;
}

export interface GexProfile {
  strikes: StrikeGex[];
  /** Sorted ascending by strike */
  cumulative: { strike: number; cum: number }[];
  netGex: number;
  /**
   * Gamma flip: the hypothetical spot level where dealers' NET gamma changes
   * sign (net GEX revalued as spot sweeps the strike range). Null if net
   * gamma keeps one sign across the whole range.
   */
  flip: number | null;
  /** Zero crossing of the cumulative-by-strike curve (the simpler proxy) */
  cumCross: number | null;
  /** Strike with the largest positive net GEX */
  callWall: number | null;
  /** Strike with the largest negative net GEX */
  putWall: number | null;
  spot: number;
}

// ---------------------------------------------------------------------------
// Black-Scholes
// ---------------------------------------------------------------------------

/** Standard normal probability density */
export function normPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

export function d1(
  spot: number,
  strike: number,
  iv: number,
  t: number,
  r = 0
): number {
  return (
    (Math.log(spot / strike) + (r + 0.5 * iv * iv) * t) / (iv * Math.sqrt(t))
  );
}

/**
 * Black-Scholes gamma. Identical for calls and puts.
 * gamma = phi(d1) / (S * sigma * sqrt(T))
 */
export function bsGamma(
  spot: number,
  strike: number,
  iv: number,
  t: number,
  r = 0
): number {
  if (t <= 0 || iv <= 0 || spot <= 0 || strike <= 0) return 0;
  return normPdf(d1(spot, strike, iv, t, r)) / (spot * iv * Math.sqrt(t));
}

// ---------------------------------------------------------------------------
// GEX
// ---------------------------------------------------------------------------

/**
 * Dollar gamma for one row of the chain, per 1% move in spot:
 *   gamma * OI * 100 (contract multiplier) * spot^2 * 0.01
 * Puts are negated per the dealer positioning convention above.
 */
export function rowGex(row: ChainRow, spot: number, r = 0): number {
  const gamma = bsGamma(spot, row.strike, row.iv, row.t, r);
  const dollars = gamma * row.openInterest * 100 * spot * spot * 0.01;
  return row.side === "put" ? -dollars : dollars;
}

/**
 * The simpler convention from the spec (gamma * OI * 100 * spot) expresses
 * shares-equivalent delta change per 1 point move. Kept for reference and
 * tested against the per-1% version: they differ by a factor of spot * 0.01.
 */
export function rowGexPerPoint(row: ChainRow, spot: number, r = 0): number {
  const gamma = bsGamma(spot, row.strike, row.iv, row.t, r);
  const dollars = gamma * row.openInterest * 100 * spot;
  return row.side === "put" ? -dollars : dollars;
}

/** Aggregate a chain into per-strike net GEX, sorted ascending by strike. */
export function gexByStrike(chain: ChainRow[], spot: number): StrikeGex[] {
  const map = new Map<number, StrikeGex>();
  for (const row of chain) {
    let entry = map.get(row.strike);
    if (!entry) {
      entry = {
        strike: row.strike,
        gex: 0,
        callGex: 0,
        putGex: 0,
        callOi: 0,
        putOi: 0,
      };
      map.set(row.strike, entry);
    }
    const g = rowGex(row, spot);
    entry.gex += g;
    if (row.side === "call") {
      entry.callGex += g;
      entry.callOi += row.openInterest;
    } else {
      entry.putGex += g;
      entry.putOi += row.openInterest;
    }
  }
  return [...map.values()].sort((a, b) => a.strike - b.strike);
}

/**
 * The simpler estimate of the flip: the strike level where cumulative GEX
 * (summed from the lowest strike upward) crosses zero. Linear interpolation between the two
 * bracketing strikes. If the curve crosses more than once, the crossing
 * closest to spot wins; if it never crosses, returns null.
 */
export function findFlip(
  cumulative: { strike: number; cum: number }[],
  spot: number
): number | null {
  const crossings: number[] = [];
  for (let i = 1; i < cumulative.length; i++) {
    const prev = cumulative[i - 1];
    const curr = cumulative[i];
    if (prev.cum === 0) {
      crossings.push(prev.strike);
      continue;
    }
    const crossed =
      (prev.cum < 0 && curr.cum >= 0) || (prev.cum > 0 && curr.cum <= 0);
    if (crossed) {
      const span = curr.cum - prev.cum;
      const frac = span === 0 ? 0 : -prev.cum / span;
      crossings.push(prev.strike + frac * (curr.strike - prev.strike));
    }
  }
  if (crossings.length === 0) return null;
  crossings.sort((a, b) => Math.abs(a - spot) - Math.abs(b - spot));
  return crossings[0];
}

/**
 * The proper gamma flip: sweep a hypothetical spot across the strike range,
 * revalue every option's gamma at that spot, and find where NET dealer GEX
 * changes sign. Unlike the cumulative-curve crossing, this works in both
 * regimes: on a put-heavy day net gamma is negative at spot but turns
 * positive once "spot" is swept up into the call-dominated strikes.
 */
export function findFlipBySweep(
  chain: ChainRow[],
  spot: number,
  steps = 140
): number | null {
  if (chain.length === 0) return null;
  let lo = Infinity;
  let hi = -Infinity;
  for (const row of chain) {
    if (row.strike < lo) lo = row.strike;
    if (row.strike > hi) hi = row.strike;
  }
  if (!(hi > lo)) return null;

  const netAt = (s: number) => {
    let total = 0;
    for (const row of chain) total += rowGex(row, s);
    return total;
  };

  const crossings: number[] = [];
  const step = (hi - lo) / steps;
  let prevS = lo;
  let prevV = netAt(lo);
  for (let i = 1; i <= steps; i++) {
    const s = lo + i * step;
    const v = netAt(s);
    if ((prevV < 0 && v >= 0) || (prevV > 0 && v <= 0)) {
      const frac = v === prevV ? 0 : -prevV / (v - prevV);
      crossings.push(prevS + frac * (s - prevS));
    }
    prevS = s;
    prevV = v;
  }
  if (crossings.length === 0) return null;
  crossings.sort((a, b) => Math.abs(a - spot) - Math.abs(b - spot));
  return crossings[0];
}

/** Full profile: per-strike GEX, cumulative curve, flip, walls, net. */
export function buildProfile(chain: ChainRow[], spot: number): GexProfile {
  const strikes = gexByStrike(chain, spot);

  let running = 0;
  const cumulative = strikes.map((s) => {
    running += s.gex;
    return { strike: s.strike, cum: running };
  });

  const netGex = running;
  const flip = findFlipBySweep(chain, spot);
  const cumCross = findFlip(cumulative, spot);

  let callWall: number | null = null;
  let putWall: number | null = null;
  let maxPos = 0;
  let maxNeg = 0;
  for (const s of strikes) {
    if (s.gex > maxPos) {
      maxPos = s.gex;
      callWall = s.strike;
    }
    if (s.gex < maxNeg) {
      maxNeg = s.gex;
      putWall = s.strike;
    }
  }

  return { strikes, cumulative, netGex, flip, cumCross, callWall, putWall, spot };
}

// ---------------------------------------------------------------------------
// Formatting helpers (used across the UI, kept here so they are tested)
// ---------------------------------------------------------------------------

/** "$1.2B", "−$318M", "$5K": the one short form used everywhere. */
export function formatDollars(value: number): string {
  const sign = value < 0 ? "−" : "";
  const abs = Math.abs(value);
  if (abs >= 9.995e8) return `${sign}$${(abs / 1e9).toFixed(1)}B`;
  if (abs >= 9.995e5) return `${sign}$${(abs / 1e6).toFixed(0)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(0)}K`;
  return `${sign}$${abs.toFixed(0)}`;
}

export function formatStrike(value: number): string {
  return Number.isInteger(value)
    ? value.toLocaleString("en-US")
    : value.toLocaleString("en-US", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });
}

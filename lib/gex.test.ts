import { describe, expect, it } from "vitest";
import {
  bsGamma,
  buildProfile,
  d1,
  findFlip,
  findFlipBySweep,
  formatDollars,
  gexByStrike,
  normPdf,
  rowGex,
  rowGexPerPoint,
  type ChainRow,
} from "./gex";

const row = (partial: Partial<ChainRow>): ChainRow => ({
  strike: 100,
  side: "call",
  expiry: "weekly",
  t: 7 / 365,
  iv: 0.2,
  openInterest: 1000,
  ...partial,
});

describe("normPdf", () => {
  it("matches the standard normal density at 0", () => {
    expect(normPdf(0)).toBeCloseTo(0.3989423, 6);
  });
  it("is symmetric", () => {
    expect(normPdf(1.3)).toBeCloseTo(normPdf(-1.3), 12);
  });
});

describe("bsGamma", () => {
  it("matches the textbook ATM value (S=100, K=100, iv=20%, T=1y, r=0)", () => {
    // d1 = 0.1, phi(0.1) = 0.3969525, gamma = 0.3969525 / 20 = 0.01984763
    expect(d1(100, 100, 0.2, 1, 0)).toBeCloseTo(0.1, 10);
    expect(bsGamma(100, 100, 0.2, 1, 0)).toBeCloseTo(0.0198476, 5);
  });

  it("is identical for the same strike regardless of side (gamma has no side)", () => {
    // bsGamma takes no side argument by design; this documents the invariant
    // used by rowGex: sign comes only from the put/call convention.
    const g = bsGamma(6800, 6900, 0.15, 7 / 365);
    expect(g).toBeGreaterThan(0);
  });

  it("peaks at the money", () => {
    const atm = bsGamma(100, 100, 0.2, 30 / 365);
    const itm = bsGamma(100, 90, 0.2, 30 / 365);
    const otm = bsGamma(100, 110, 0.2, 30 / 365);
    expect(atm).toBeGreaterThan(itm);
    expect(atm).toBeGreaterThan(otm);
  });

  it("explodes toward expiry at the money (0DTE effect)", () => {
    const nearExpiry = bsGamma(100, 100, 0.2, 0.5 / 365);
    const monthOut = bsGamma(100, 100, 0.2, 30 / 365);
    expect(nearExpiry).toBeGreaterThan(monthOut * 5);
  });

  it("returns 0 for degenerate inputs", () => {
    expect(bsGamma(100, 100, 0.2, 0)).toBe(0);
    expect(bsGamma(100, 100, 0, 1)).toBe(0);
  });
});

describe("rowGex", () => {
  it("negates puts per the dealer convention", () => {
    const call = rowGex(row({ side: "call" }), 100);
    const put = rowGex(row({ side: "put" }), 100);
    expect(call).toBeGreaterThan(0);
    expect(put).toBeLessThan(0);
    expect(put).toBeCloseTo(-call, 8);
  });

  it("scales linearly with open interest", () => {
    const oneX = rowGex(row({ openInterest: 1000 }), 100);
    const twoX = rowGex(row({ openInterest: 2000 }), 100);
    expect(twoX).toBeCloseTo(oneX * 2, 6);
  });

  it("per-1% and per-point conventions differ by spot * 0.01", () => {
    const perPct = rowGex(row({}), 100);
    const perPoint = rowGexPerPoint(row({}), 100);
    expect(perPct / perPoint).toBeCloseTo(100 * 0.01, 8);
  });
});

describe("gexByStrike", () => {
  it("nets calls against puts at the same strike", () => {
    const chain: ChainRow[] = [
      row({ strike: 100, side: "call", openInterest: 1500 }),
      row({ strike: 100, side: "put", openInterest: 1000 }),
    ];
    const out = gexByStrike(chain, 100);
    expect(out).toHaveLength(1);
    expect(out[0].callOi).toBe(1500);
    expect(out[0].putOi).toBe(1000);
    expect(out[0].gex).toBeCloseTo(out[0].callGex + out[0].putGex, 6);
    expect(out[0].gex).toBeGreaterThan(0); // more call OI
  });

  it("sorts strikes ascending", () => {
    const chain: ChainRow[] = [
      row({ strike: 110 }),
      row({ strike: 90 }),
      row({ strike: 100 }),
    ];
    const out = gexByStrike(chain, 100);
    expect(out.map((s) => s.strike)).toEqual([90, 100, 110]);
  });
});

describe("findFlip", () => {
  it("interpolates the zero crossing", () => {
    // cum: -10 at 100, +10 at 110 -> crosses at 105
    const cum = [
      { strike: 90, cum: -25 },
      { strike: 100, cum: -10 },
      { strike: 110, cum: 10 },
    ];
    expect(findFlip(cum, 105)).toBeCloseTo(105, 6);
  });

  it("interpolates asymmetric crossings", () => {
    // -5 -> +15 over [100, 110]: crossing at 100 + 5/20 * 10 = 102.5
    const cum = [
      { strike: 100, cum: -5 },
      { strike: 110, cum: 15 },
    ];
    expect(findFlip(cum, 100)).toBeCloseTo(102.5, 6);
  });

  it("returns null when cumulative never crosses zero", () => {
    const cum = [
      { strike: 100, cum: 5 },
      { strike: 110, cum: 15 },
    ];
    expect(findFlip(cum, 100)).toBeNull();
  });

  it("picks the crossing nearest to spot when there are several", () => {
    const cum = [
      { strike: 90, cum: -10 },
      { strike: 100, cum: 10 }, // crossing ~95
      { strike: 110, cum: -10 }, // crossing ~105
      { strike: 120, cum: 10 }, // crossing ~115
    ];
    expect(findFlip(cum, 108)).toBeCloseTo(105, 0);
  });
});

describe("findFlipBySweep", () => {
  it("finds the spot level where net gamma changes sign", () => {
    // Puts at 95, calls at 105: net gamma is negative when spot sits in put
    // territory and positive up in call territory; the flip lies between.
    const chain: ChainRow[] = [
      row({ strike: 95, side: "put", openInterest: 5000 }),
      row({ strike: 105, side: "call", openInterest: 5000 }),
    ];
    const flip = findFlipBySweep(chain, 100);
    expect(flip).not.toBeNull();
    expect(flip!).toBeGreaterThan(95);
    expect(flip!).toBeLessThan(105);
  });

  it("still finds a flip when the book is net short gamma at spot", () => {
    // Trend-day shape: put OI dominates, so cumulative-by-strike never
    // crosses zero, but sweeping spot upward into the calls still flips
    // net gamma. This is exactly the case the cumulative proxy misses.
    const chain: ChainRow[] = [
      row({ strike: 90, side: "put", openInterest: 9000 }),
      row({ strike: 95, side: "put", openInterest: 9000 }),
      row({ strike: 100, side: "put", openInterest: 6000 }),
      row({ strike: 110, side: "call", openInterest: 5000 }),
    ];
    const profile = buildProfile(chain, 97);
    expect(profile.netGex).toBeLessThan(0);
    expect(profile.cumCross).toBeNull(); // proxy fails...
    expect(profile.flip).not.toBeNull(); // ...the sweep does not
    expect(profile.flip!).toBeGreaterThan(97); // spot below flip: trend regime
  });

  it("returns null when one side owns the whole book", () => {
    const chain: ChainRow[] = [
      row({ strike: 95, side: "call", openInterest: 4000 }),
      row({ strike: 105, side: "call", openInterest: 4000 }),
    ];
    expect(findFlipBySweep(chain, 100)).toBeNull();
  });
});

describe("buildProfile", () => {
  it("finds call wall and put wall", () => {
    const chain: ChainRow[] = [
      row({ strike: 95, side: "put", openInterest: 5000 }),
      row({ strike: 100, side: "call", openInterest: 1000 }),
      row({ strike: 105, side: "call", openInterest: 8000 }),
      row({ strike: 110, side: "call", openInterest: 2000 }),
    ];
    const profile = buildProfile(chain, 100);
    expect(profile.callWall).toBe(105);
    expect(profile.putWall).toBe(95);
  });

  it("net GEX equals the last cumulative value", () => {
    const chain: ChainRow[] = [
      row({ strike: 95, side: "put", openInterest: 3000 }),
      row({ strike: 105, side: "call", openInterest: 4000 }),
    ];
    const profile = buildProfile(chain, 100);
    expect(profile.netGex).toBeCloseTo(
      profile.cumulative[profile.cumulative.length - 1].cum,
      6
    );
  });
});

describe("formatDollars", () => {
  it("formats billions, millions, thousands", () => {
    expect(formatDollars(1_240_000_000)).toBe("$1.24Bn");
    expect(formatDollars(-318_000_000)).toBe("-$318M");
    expect(formatDollars(4_500)).toBe("$5K");
  });
});

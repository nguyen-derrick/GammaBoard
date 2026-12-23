import { describe, expect, it } from "vitest";
import { about, backtest, chanceAbove, CHECKED, MONTHS, outlook, pastMonths, TODAY } from "./forecast";
import { PRICES, VIX } from "./history";

describe("the history", () => {
  it("has a price and a VIX for every month up to November 2026", () => {
    expect(PRICES).toHaveLength(443);
    expect(VIX).toHaveLength(443);
    expect(pastMonths(2)).toEqual([{ label: "Oct", year: 2026, price: 7726.7 }, { label: "Nov", year: 2026, price: 7390.2 }]);
  });
});

describe("outlook", () => {
  it("starts at today's price and widens every month", () => {
    expect(outlook(0).middle).toBe(TODAY);
    const widths = MONTHS.map((_, i) => outlook(i + 1).high - outlook(i + 1).low);
    widths.slice(1).forEach((w, i) => expect(w).toBeGreaterThan(widths[i]));
  });
  it("keeps its numbers in order", () => {
    for (let m = 1; m <= 6; m++) {
      const o = outlook(m);
      expect([o.low, o.innerLow, o.middle, o.innerHigh, o.high]).toEqual([o.low, o.innerLow, o.middle, o.innerHigh, o.high].sort((a, b) => a - b));
    }
  });
  it("widens when bigger swings are expected", () => {
    expect(outlook(6, 30).low).toBeLessThan(outlook(6, 17).low);
    expect(outlook(6, 30).high).toBeGreaterThan(outlook(6, 17).high);
  });
  it("gives the June figures shown on the page", () => {
    const june = outlook(6);
    expect([june.low, june.middle, june.high].map(about)).toEqual(["6,810", "7,760", "8,300"]);
  });
});

describe("chanceAbove", () => {
  it("agrees with the outlook", () => {
    const june = outlook(6);
    expect(chanceAbove(june.middle, 6)).toBeCloseTo(0.5, 1);
    expect(chanceAbove(june.high, 6)).toBeCloseTo(0.1, 1);
    expect(chanceAbove(june.low, 6)).toBeCloseTo(0.9, 1);
  });
  it("falls as the price rises", () => {
    expect(chanceAbove(7500, 3)).toBeGreaterThan(chanceAbove(8000, 3));
  });
});

describe("backtest", () => {
  it("lands in the likely range about as often as it should", () => {
    for (let m = 1; m <= 6; m++) {
      const { inside } = backtest(m);
      expect(inside).toBeGreaterThan(0.75);
      expect(inside).toBeLessThan(0.85);
    }
  });
  it("matches the result printed on the page", () => {
    const six = backtest(6);
    expect({ checks: six.checks, inside: Math.round(six.inside * 100) }).toEqual(CHECKED);
  });
});

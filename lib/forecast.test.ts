import { describe, expect, it } from "vitest";
import { about, backtest, chanceAbove, EXPIRIES, outlook, PAST, pastMonths, target, TODAY } from "./forecast";
import { PRICES, VIX } from "./history";

describe("the history", () => {
  it("has a price and a VIX for every month up to November 2026", () => {
    expect(PRICES).toHaveLength(443);
    expect(VIX).toHaveLength(443);
    expect(pastMonths(2)).toEqual([{ label: "Oct", year: 2026, price: 7726.7 }, { label: "Nov", year: 2026, price: 7390.2 }]);
  });
});

describe("this year by month", () => {
  it("matches the average of each month's real daily closes in 2026", () => {
    // Worked out from Yahoo Finance daily closes, January to November.
    const real = [6929.1, 6893.8, 6654.4, 6957.0, 7412.6, 7450.0, 7481.3, 7711.3, 7669.4, 7726.7, 7390.2];
    const year = pastMonths(11);
    expect(year.map((m) => m.price)).toEqual(real);
    expect([year[0].label, year[10].label, year[0].year]).toEqual(["Jan", "Nov", 2026]);
  });
});

describe("outlook", () => {
  it("starts at today's price and widens to every expiry", () => {
    expect(outlook(0).middle).toBe(TODAY);
    const widths = EXPIRIES.map((e) => outlook(e.months).high - outlook(e.months).low);
    widths.slice(1).forEach((w, i) => expect(w).toBeGreaterThan(widths[i]));
  });
  it("keeps its numbers in order", () => {
    for (const { months: m } of EXPIRIES) {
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
    expect([june.low, june.middle, june.high].map(about)).toEqual(["6,960", "7,810", "8,290"]);
  });
});

describe("expiry targets", () => {
  it("are round prices close to the middle path", () => {
    for (const e of EXPIRIES) {
      const o = outlook(e.months);
      expect(target(o) % 100).toBe(0);
      expect(Math.abs(target(o) - o.middle)).toBeLessThanOrEqual(50);
      expect(target(o)).toBeGreaterThan(o.low);
      expect(target(o)).toBeLessThan(o.high);
    }
  });
  it("give the figures shown on the page", () => {
    const on = (iso: string) => target(outlook(EXPIRIES.find((e) => e.iso === iso)!.months));
    expect(["2027-01-15", "2027-02-19", "2027-06-17", "2027-12-17", "2028-12-15"].map(on)).toEqual([7500, 7600, 7800, 8100, 8700]);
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
    for (const m of [1, 3, 6, 12, 18, 24]) {
      const { inside } = backtest(m);
      expect(inside).toBeGreaterThan(0.75);
      expect(inside).toBeLessThan(0.85);
    }
  });
  it("matches the share printed on the page", () => {
    for (const m of [6, 12, 24]) expect(Math.round(backtest(m).inside * 10)).toBe(PAST.range);
  });
});

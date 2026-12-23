import { describe, expect, it } from "vitest";
import { candleTime, HISTORY, MORNING, movedCandles, PLAYED, timeMarks } from "./candles";
import { TICKERS } from "./chain";

describe("the morning", () => {
  it("runs from 9:30 to 10:08 and ends on the last price", () => {
    expect(MORNING).toHaveLength(39);
    expect(candleTime(0)).toBe("9:30 AM");
    expect(candleTime(HISTORY - 1)).toBe("10:08 AM");
    expect(MORNING[HISTORY - 1].close).toBe(0);
  });
  it("draws candles that hold together", () => {
    for (const c of MORNING) {
      expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
      expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
    }
  });
  it("opens each minute close to where the last one ended", () => {
    MORNING.slice(1).forEach((c, i) => expect(Math.abs(c.open - MORNING[i].close)).toBeLessThan(0.03));
  });
  it("covers the day's low and high", () => {
    const price = (pct: number) => TICKERS.SPX.spot * (1 + pct / 100);
    expect(price(Math.min(...MORNING.map((c) => c.low)))).toBeCloseTo(7301.8, 1);
    expect(price(Math.max(...MORNING.map((c) => c.high)))).toBeCloseTo(7347.8, 1);
  });
});

describe("movedCandles", () => {
  it("joins up from the last price to the new one", () => {
    for (const to of [-1.5, -0.3, 0.05, 0.8]) {
      const list = movedCandles(to);
      expect(list.length).toBeLessThanOrEqual(PLAYED);
      expect(list[0].open).toBe(0);
      expect(list[list.length - 1].close).toBeCloseTo(to, 10);
      list.slice(1).forEach((c, i) => expect(c.open).toBeCloseTo(list[i].close, 10));
    }
    expect(movedCandles(0)).toEqual([]);
  });
});

describe("time axis", () => {
  it("counts on past noon", () => {
    expect(candleTime(149)).toBe("11:59 AM");
    expect(candleTime(210)).toBe("1:00 PM");
    expect(timeMarks.slice(0, 3).map((t) => t.label)).toEqual(["9:30", "9:40", "9:50"]);
  });
});

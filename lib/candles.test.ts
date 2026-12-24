import { describe, expect, it } from "vitest";
import { AHEAD, candleTime, DAY, HISTORY, marksFor, movedCandles, PLAYED, STEP, timeMarks } from "./candles";
import { TICKERS } from "./chain";

const price = (pct: number) => TICKERS.SPX.spot * (1 + pct / 100);

describe("the day", () => {
  it("runs from 9:30 to 4:00 and ends on the close", () => {
    expect(HISTORY * STEP).toBe(390);
    expect(DAY).toHaveLength(HISTORY);
    expect(candleTime(0)).toBe("9:30 AM");
    expect(candleTime(HISTORY)).toBe("4:00 PM");
    expect(DAY[HISTORY - 1].close).toBe(0);
    expect(price(0)).toBe(7378.44);
  });
  it("draws candles that hold together", () => {
    for (const c of DAY) {
      expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
      expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
    }
  });
  it("opens each candle close to where the last one ended", () => {
    DAY.slice(1).forEach((c, i) => expect(Math.abs(c.open - DAY[i].close)).toBeLessThan(0.03));
  });
  it("covers the day's published low and high", () => {
    expect(price(Math.min(...DAY.map((c) => c.low)))).toBeCloseTo(7301.8, 1);
    expect(price(Math.max(...DAY.map((c) => c.high)))).toBeCloseTo(7380.3, 1);
  });
  it("was near 7,334 at 10:08, when the contracts were read", () => {
    const at = DAY[Math.floor(38 / STEP)];
    expect(price(at.low)).toBeLessThan(TICKERS.SPX.read);
    expect(price(at.high)).toBeGreaterThan(TICKERS.SPX.read);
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
  it("counts on past noon, with a mark on each hour up to the close", () => {
    expect(candleTime(30)).toBe("12:00 PM");
    expect(candleTime(42)).toBe("1:00 PM");
    expect(timeMarks.map((t) => t.label)).toEqual(["10:00", "11:00", "12:00", "1:00", "2:00", "3:00", "4:00"]);
    expect(timeMarks[0].at).toBe(6);
  });
  it("uses closer marks for a short stretch", () => {
    expect(marksFor(39, 1).map((t) => t.label)).toEqual(["9:30", "9:40", "9:50", "10:00"]);
  });
  it("leaves room for a moved price", () => {
    expect(PLAYED).toBeLessThan(AHEAD);
  });
});

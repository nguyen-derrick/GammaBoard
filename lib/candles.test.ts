import { describe, expect, it } from "vitest";
import { AHEAD, candleTime, HISTORY, movedCandles, weekSoFar } from "./candles";
import { SCENARIOS, TICKERS, type ScenarioId, type TickerId } from "./chain";

const every = (Object.keys(SCENARIOS) as ScenarioId[]).flatMap((s) => (Object.keys(TICKERS) as TickerId[]).map((t) => [t, s] as const));

describe("weekSoFar", () => {
  it("is the same every time and ends at the starting price", () => {
    for (const [t, s] of every) {
      const week = weekSoFar(t, s, 1.5);
      expect(week).toHaveLength(HISTORY);
      expect(week).toEqual(weekSoFar(t, s, 1.5));
      expect(week[HISTORY - 1].close).toBe(0);
    }
  });
  it("draws candles that hold together", () => {
    for (const [t, s] of every) {
      weekSoFar(t, s, 1.5).forEach((c, i, all) => {
        expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
        expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
        if (i > 0) expect(c.open).toBe(all[i - 1].close);
      });
    }
  });
  it("stays under the Slow-Down level", () => {
    for (const c of weekSoFar("SPX", "baseline", 1.5).slice(1)) expect(c.close).toBeLessThan(1.5);
  });
});

describe("movedCandles", () => {
  it("joins up and ends where the price is", () => {
    const list = movedCandles([-0.5, -1, -0.8, -1.5, -2], 2);
    expect(list.map((c) => [c.open, c.close])).toEqual([[0, -1], [-1, -1.5], [-1.5, -2]]);
    expect(movedCandles([], 8)).toEqual([]);
  });
});

describe("candleTime", () => {
  it("names the quarter hour", () => {
    expect(candleTime(0)).toBe("Mon 9:30 AM");
    expect(candleTime(3)).toBe("Mon 10:15 AM");
    expect(candleTime(HISTORY)).toBe("Fri 10:30 AM");
    expect(candleTime(HISTORY + AHEAD - 1)).toBe("Fri 3:45 PM");
    expect(candleTime(HISTORY + AHEAD)).toBe("");
  });
});

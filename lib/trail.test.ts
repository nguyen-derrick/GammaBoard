import { describe, expect, it } from "vitest";
import { HISTORY, weekSoFar } from "./candles";
import { generateChain, TICKERS } from "./chain";
import { gexByStrike } from "./gex";
import { buildView } from "./heatmap";
import { dotStep, hourChange, STEPS, trailOf } from "./trail";

const { rows, spot } = generateChain("SPX", "baseline");
const view = buildView({ id: "SPX", name: TICKERS.SPX.short, base: spot, rows, rowStep: 0 }, 0, "all");
const week = weekSoFar("SPX", "baseline", 1.5);

describe("trailOf", () => {
  const trail = trailOf(rows, spot, week, 0, "all");
  it("has one step per candle and ends on today's pull", () => {
    expect(trail).toHaveLength(HISTORY);
    for (const s of gexByStrike(rows, spot)) expect(trail[HISTORY - 1].get(s.strike)).toBeCloseTo(s.gex, 0);
  });
  it("shows the last day's contracts building up as their end comes near", () => {
    const still = week.map(() => ({ open: 0, high: 0, low: 0, close: 0 }));
    const day = trailOf(rows, spot, still, 0, "0dte").map((m) => m.get(6800) ?? 0);
    expect(Math.abs(day[HISTORY - 1])).toBeGreaterThan(Math.abs(day[0]));
  });
});

describe("dotStep", () => {
  it("skips faint pull and gives the strongest the biggest dot", () => {
    expect(dotStep(1, 100)).toBe(0);
    expect(dotStep(-100, 100)).toBe(STEPS);
    expect(dotStep(20, 100)).toBeLessThan(dotStep(70, 100));
    expect(dotStep(5, 0)).toBe(0);
  });
});

describe("hourChange", () => {
  it("compares with the price an hour ago", () => {
    const rising = [-1, -0.8, -0.5, -0.2, 0].map((close) => ({ open: close, high: close, low: close, close }));
    const change = hourChange(view, rows, rising, "all");
    // The price has come closer to 6,900 and moved away from 6,700.
    expect(change.get(6900)).toBeGreaterThan(0);
    expect(change.get(6700) ?? 0).toBeLessThan(change.get(6900) as number);
  });
  it("says nothing when the price has not moved or there is no history", () => {
    const still = Array(6).fill({ open: 0, high: 0, low: 0, close: 0 });
    expect(hourChange(view, rows, still, "all").size).toBe(0);
    expect(hourChange(view, rows, [], "all").size).toBe(0);
  });
});

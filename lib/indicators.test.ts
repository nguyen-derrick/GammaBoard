import { describe, expect, it } from "vitest";
import { ema, macd, rsi } from "./indicators";

const rise = Array.from({ length: 40 }, (_, i) => 100 + i);

describe("ema", () => {
  it("starts at the first price and trails a rising one", () => {
    const avg = ema(rise, 9);
    expect(avg[0]).toBe(100);
    expect(avg[39]).toBeLessThan(139);
    // On a steady climb it settles (length - 1) / 2 steps behind.
    expect(139 - avg[39]).toBeCloseTo(4, 1);
  });
  it("matches a hand-worked case", () => {
    expect(ema([10, 20, 40], 3)).toEqual([10, 15, 27.5]);
  });
});

describe("rsi", () => {
  it("is 100 when every step is up, 0 when every step is down, and 50 when flat", () => {
    expect(rsi(rise).at(-1)).toBe(100);
    expect(rsi([...rise].reverse()).at(-1)).toBe(0);
    expect(rsi(Array(30).fill(5)).at(-1)).toBe(50);
  });
  it("sits at 50 when gains and losses match", () => {
    const zigzag = Array.from({ length: 15 }, (_, i) => 100 + (i % 2));
    expect(rsi(zigzag).at(-1)).toBeCloseTo(50);
  });
});

describe("macd", () => {
  it("is above zero while the price climbs, and the bars are line minus signal", () => {
    const m = macd(rise);
    expect(m.line.at(-1)).toBeGreaterThan(0);
    m.bars.forEach((b, i) => expect(b).toBeCloseTo(m.line[i] - m.signal[i]));
  });
});

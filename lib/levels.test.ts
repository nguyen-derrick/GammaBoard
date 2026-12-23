import { describe, expect, it } from "vitest";
import { modelChain, type TickerId, TICKERS } from "./chain";
import { buildProfile, type GexProfile } from "./gex";
import {
  direction,
  formatLevel,
  formatPct,
  leanOf,
  niceTicks,
  pctFrom,
  readPicture,
  shortDollars,
  spread,
} from "./levels";

const open = (id: TickerId) => {
  const { rows, spot } = modelChain(id);
  return buildProfile(rows, spot);
};

const fake = (partial: Partial<GexProfile>): GexProfile => ({
  strikes: [],
  cumulative: [],
  netGex: 1,
  flip: null,
  cumCross: null,
  callWall: null,
  putWall: null,
  spot: 100,
  ...partial,
});

describe("readPicture", () => {
  it("says which way the total leans", () => {
    expect(readPicture(fake({ netGex: 2.5e9, flip: 98 }))).toEqual({
      lean: "slow",
      name: "Calls Lead",
      text: "overall, firms may trade about $2.5B against a 1% move. The tipping point is 2.0% lower.",
    });
    expect(leanOf(fake({ netGex: -1 }))).toBe("fast");
    expect(readPicture(fake({ netGex: -3e8, flip: 100.1 })).text).toContain("right by its tipping point");
    expect(readPicture(fake({ flip: null })).text).toContain("no tipping point in range");
  });
  it("never promises an outcome or gives an instruction", () => {
    for (const id of Object.keys(TICKERS) as TickerId[]) expect(readPicture(open(id)).text).not.toMatch(/\b(will|buy|sell|should)\b/i);
  });
});

describe("percent labels", () => {
  it("prints a sign, and none for zero", () => {
    expect(formatPct(1.47)).toBe("+1.5%");
    expect(formatPct(-4.41)).toBe("−4.4%");
    expect(formatPct(0.25)).toBe("+0.25%");
    expect(formatPct(-0.057)).toBe("−0.06%");
    expect(formatPct(0.998)).toBe("+1.0%");
    expect(formatPct(-0.002)).toBe("0.0%");
  });
  it("only points up or down when the printed number moves", () => {
    expect(direction(0.004)).toBe("level");
    expect(direction(0.06)).toBe("up");
    expect(direction(-2)).toBe("down");
  });
});

describe("shortDollars", () => {
  it("drops zeros that add nothing", () => {
    expect(shortDollars(4e9)).toBe("$4B");
    expect(shortDollars(-2.5e9)).toBe("−$2.5B");
    expect(shortDollars(5e8)).toBe("$500M");
  });
});

describe("spread", () => {
  it("leaves positions alone when there is room", () => {
    expect(spread([10, 60, 200], 28, 0, 300)).toEqual([10, 60, 200]);
  });
  it("separates close labels, keeps order and stays inside", () => {
    const out = spread([290, 288, 295, 100], 28, 0, 300);
    const sorted = [...out].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(28);
    }
    expect(Math.max(...out)).toBeLessThanOrEqual(300);
    expect(out[1]).toBeLessThan(out[0]);
    expect(out[0]).toBeLessThan(out[2]);
  });
});

describe("spread around the middle", () => {
  it("fans two equal labels out evenly", () => {
    expect(spread([100, 100], 30, 0, 300)).toEqual([85, 115]);
  });
});

describe("niceTicks", () => {
  it("uses round numbers inside the range", () => {
    expect(niceTicks(6392, 7208, 8)).toEqual([6400, 6500, 6600, 6700, 6800, 6900, 7000, 7100, 7200]);
  });
});

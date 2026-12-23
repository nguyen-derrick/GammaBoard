import { describe, expect, it } from "vitest";
import {
  filterByExpiry,
  generateChain,
  SCENARIOS,
  TICKERS,
  type ScenarioId,
  type TickerId,
} from "./chain";
import { buildProfile, type GexProfile } from "./gex";
import {
  calmIsAbove,
  direction,
  formatLevel,
  formatPct,
  niceTicks,
  pctFrom,
  playTarget,
  readPicture,
  sliderRange,
  spread,
  zoneOf,
} from "./levels";

const open = (ticker: TickerId, scenario: ScenarioId, spot?: number) => {
  const chain = generateChain(ticker, scenario);
  return buildProfile(chain.rows, spot ?? chain.spot);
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

describe("opening S&P 500 figures (shown on the portfolio card)", () => {
  const p = open("SPX", "baseline");
  it("keeps the price and levels", () => {
    expect(p.spot).toBe(6800);
    expect(p.callWall).toBe(6900);
    expect(p.putWall).toBe(6500);
    expect(formatLevel(p.flip as number)).toBe("6,613");
  });
  it("keeps the percentages", () => {
    expect(formatPct(pctFrom(p.spot, p.callWall as number))).toBe("+1.5%");
    expect(formatPct(pctFrom(p.spot, p.putWall as number))).toBe("−4.4%");
    expect(formatPct(pctFrom(p.spot, p.flip as number))).toBe("−2.8%");
  });
});

describe("readPicture", () => {
  it("opens in the calm zone", () => {
    const r = readPicture(open("SPX", "baseline"));
    expect(r.name).toBe("Calm zone");
    expect(r.text).toContain("2.8% of room");
  });
  it("reads the jumpy day as jumpy, with calm higher up", () => {
    const r = readPicture(open("SPX", "trend"));
    expect(r.name).toBe("Jumpy zone");
    expect(r.text).toContain("3.7% higher");
  });
  it("switches when the price passes the tipping point", () => {
    expect(readPicture(open("SPX", "baseline", 6625)).zone).toBe("calm");
    expect(readPicture(open("SPX", "baseline", 6600)).zone).toBe("jumpy");
    expect(readPicture(open("SPX", "baseline", 6600)).text).toContain("only 0.2% away");
  });
  it("says so when there is no tipping point", () => {
    expect(readPicture(fake({ flip: null })).text).toContain("no tipping point in range");
  });
  it("never promises an outcome or gives an instruction", () => {
    for (const t of Object.keys(TICKERS) as TickerId[]) {
      for (const s of Object.keys(SCENARIOS) as ScenarioId[]) {
        const { text } = readPicture(open(t, s));
        expect(text).toMatch(/tend to/);
        expect(text).not.toMatch(/\b(will|buy|sell|should)\b/i);
      }
    }
  });
});

describe("calmIsAbove", () => {
  it("puts the calm side above the tipping point in every sample", () => {
    for (const t of Object.keys(TICKERS) as TickerId[]) {
      for (const s of Object.keys(SCENARIOS) as ScenarioId[]) {
        expect(calmIsAbove(open(t, s))).toBe(true);
      }
    }
  });
  it("follows the numbers when the data is the other way round", () => {
    expect(calmIsAbove(fake({ netGex: 1, flip: 110, spot: 100 }))).toBe(false);
  });
});

describe("percent labels", () => {
  it("prints a sign, and none for zero", () => {
    expect(formatPct(1.47)).toBe("+1.5%");
    expect(formatPct(-4.41)).toBe("−4.4%");
    expect(formatPct(-0.02)).toBe("0.0%");
  });
  it("only points up or down when the printed number moves", () => {
    expect(direction(0.04)).toBe("level");
    expect(direction(0.06)).toBe("up");
    expect(direction(-2)).toBe("down");
  });
});

describe("sliderRange", () => {
  it("keeps the original S&P 500 range", () => {
    expect(sliderRange(6800, 5)).toEqual({ min: 6460, max: 7140, step: 5 });
  });
  it("always includes the starting price as a stop", () => {
    for (const t of Object.keys(TICKERS) as TickerId[]) {
      for (const s of Object.keys(SCENARIOS) as ScenarioId[]) {
        const { spot, ticker } = generateChain(t, s);
        const step = ticker.strikeStep / 5;
        const r = sliderRange(spot, step);
        expect((spot - r.min) % step).toBeCloseTo(0, 9);
      }
    }
  });
});

describe("playTarget", () => {
  it("takes the price across the tipping point and changes the zone", () => {
    for (const s of ["baseline", "trend"] as ScenarioId[]) {
      const chain = generateChain("SPX", s);
      const start = buildProfile(chain.rows, chain.spot);
      const end = playTarget(chain.spot, start.flip, sliderRange(chain.spot, 5));
      expect(zoneOf(buildProfile(chain.rows, end))).not.toBe(zoneOf(start));
    }
  });
  it("goes to the low end when there is nothing to cross", () => {
    expect(playTarget(100, null, { min: 95, max: 105, step: 1 })).toBe(95);
    expect(playTarget(100, 120, { min: 95, max: 105, step: 1 })).toBe(95);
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

describe("contract end date filter", () => {
  it("keeps only the chosen end date", () => {
    const { rows } = generateChain("SPX", "opex");
    const week = filterByExpiry(rows, "weekly");
    expect(week.length).toBeGreaterThan(0);
    expect(week.every((r) => r.expiry === "weekly")).toBe(true);
    expect(filterByExpiry(rows, "all")).toHaveLength(rows.length);
  });
});

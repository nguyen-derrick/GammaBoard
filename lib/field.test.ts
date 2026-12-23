import { describe, expect, it } from "vitest";
import { generateChain, SCENARIOS, TICKERS, type ScenarioId, type TickerId } from "./chain";
import { agreementText, bands, heatStep, peak, place, REACH, sharedLevels, verdict } from "./field";
import { buildView } from "./heatmap";

const views = (scenario: ScenarioId, move = 0) =>
  (Object.keys(TICKERS) as TickerId[]).map((id) => {
    const { rows, spot } = generateChain(id, scenario);
    return buildView({ id, name: TICKERS[id].short, base: spot, rows, rowStep: 0 }, move, "all");
  });

describe("bands", () => {
  it("fill the field from top to bottom without gaps or overlaps", () => {
    for (const scenario of Object.keys(SCENARIOS) as ScenarioId[]) {
      for (const view of views(scenario)) {
        const list = bands(view);
        expect(list[0].top).toBeCloseTo(0);
        list.slice(1).forEach((b, i) => expect(b.top).toBeCloseTo(list[i].top + list[i].height));
        const last = list[list.length - 1];
        expect(last.top + last.height).toBeCloseTo(1);
      }
    }
  });
  it("stay in place while the price moves", () => {
    const at = (m: number) => bands(views("baseline", m)[0]).map((b) => [b.row.strike, b.top]);
    expect(at(-4)).toEqual(at(0));
  });
  it("puts the starting price in the middle", () => {
    expect(place(0)).toBe(0.5);
    expect(place(REACH)).toBe(0);
  });
});

describe("heatStep", () => {
  it("leaves tiny cells blank and gives the strongest cell the last step", () => {
    expect(heatStep(1, 100)).toBe(0);
    expect(heatStep(-100, 100)).toBe(8);
    expect(heatStep(5, 0)).toBe(0);
  });
  it("uses the full range in every market", () => {
    for (const v of views("baseline")) expect(Math.max(...v.heat.map((r) => heatStep(r.weekly.gex, peak(v))))).toBe(8);
  });
});

describe("agreement", () => {
  it("joins levels at the same distance and splits the rest", () => {
    const normal = sharedLevels(views("baseline"));
    expect(normal.slow.agree).toBe(true);
    expect(normal.slow.levels).toEqual([6900, 690, 620]);
    expect(normal.slow.pct).toBeCloseTo(1.53, 1);
    expect(agreementText(normal)).toBe("All three agree: moves may slow about 1.5% above the current price.");
    expect(normal.tip.agree).toBe(false);
  });
  it("holds every market at the price on a quiet day, with no faint levels marked", () => {
    const quiet = sharedLevels(views("pin"));
    expect(quiet.slow.levels).toEqual([6800, 680, 610]);
    expect(quiet.speed.levels).toEqual([null, null, null]);
    expect(agreementText(quiet)).toBe("All three agree: moves may slow right at the current price.");
  });
  it("keeps the marked levels still while the price moves", () => {
    const start = sharedLevels(views("baseline"));
    for (let m = -6; m <= 6; m += 0.5) {
      const now = sharedLevels(views("baseline", m));
      expect([now.slow.levels, now.speed.levels]).toEqual([start.slow.levels, start.speed.levels]);
      expect([now.slow.agree, now.speed.agree]).toEqual([true, true]);
    }
  });
  it("talks about the nearest level", () => {
    expect(agreementText(sharedLevels(views("baseline", -3.5)))).toMatch(/speed up about 1\.\d% below/);
    expect(agreementText(sharedLevels(views("trend")))).toMatch(/speed up about 2\.\d% below/);
  });
  it("says so when the markets disagree", () => {
    const [a, b, c] = views("baseline");
    const odd = { ...c, profile: { ...c.profile, callWall: 640, putWall: 600 } };
    expect(agreementText(sharedLevels([a, b, odd]))).toMatch(/^The markets disagree/);
  });
});

describe("verdict", () => {
  it("counts the calm markets", () => {
    expect(verdict(views("baseline")).title).toBe("All Three Markets Look Calm");
    expect(verdict(views("trend"))).toEqual({ title: "All Three Markets Look Jumpy", mood: "jumpy" });
    expect(verdict(views("baseline", -3)).title).toBe("2 of 3 Markets Look Calm");
    expect(verdict(views("baseline", -3.5)).title).toBe("1 of 3 Markets Looks Calm");
    expect(verdict(views("baseline", -4.2)).title).toBe("All Three Markets Look Jumpy");
    expect(verdict([views("baseline")[0]]).title).toBe("S&P 500 Looks Calm");
  });
});

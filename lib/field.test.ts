import { describe, expect, it } from "vitest";
import { DAY } from "./candles";
import { modelChain, TICKERS, type TickerId } from "./chain";
import { agreementText, bands, frame, heatStep, labelStep, peak, place, sharedLevels } from "./field";
import { buildView } from "./heatmap";

const views = (move = 0) =>
  (Object.keys(TICKERS) as TickerId[]).map((id) => {
    const { rows, spot } = modelChain(id);
    return buildView({ id, name: TICKERS[id].short, base: spot, rows, rowStep: 0 }, move, "all");
  });
const wide = { lo: -1.5, hi: 1.5 };

describe("bands", () => {
  it("fill the field from top to bottom without gaps or overlaps", () => {
    for (const view of views()) {
      const list = bands(view, wide);
      expect(list[0].top).toBeCloseTo(0);
      list.slice(1).forEach((b, i) => expect(b.top).toBeCloseTo(list[i].top + list[i].height));
      const last = list[list.length - 1];
      expect(last.top + last.height).toBeCloseTo(1);
    }
  });
  it("stay in place while the price moves", () => {
    const at = (m: number) => bands(views(m)[0], wide).map((b) => [b.row.strike, b.top]);
    expect(at(-1)).toEqual(at(0));
  });
  it("follow the part of the scale in view", () => {
    expect(place(0, wide)).toBe(0.5);
    expect(place(1.5, wide)).toBe(0);
    expect(bands(views()[1], { lo: -0.3, hi: 0.3 }).length).toBeLessThan(7);
  });
  it("open on a view that holds the whole day and every marked level", () => {
    const y = frame(views(), DAY);
    for (const v of views())
      for (const level of [v.profile.callWall, v.profile.putWall]) {
        const top = place(((level as number) / v.base - 1) * 100, y);
        expect(top).toBeGreaterThan(0);
        expect(top).toBeLessThan(1);
      }
    for (const c of DAY) {
      expect(place(c.high, y)).toBeGreaterThan(0);
      expect(place(c.low, y)).toBeLessThan(1);
    }
  });
});

describe("heatStep", () => {
  it("leaves tiny cells blank and gives the strongest cell the last step", () => {
    expect(heatStep(1, 100)).toBe(0);
    expect(heatStep(-100, 100)).toBe(8);
    expect(heatStep(5, 0)).toBe(0);
  });
  it("uses the full range in every market", () => {
    for (const v of views()) expect(Math.max(...v.heat.map((r) => heatStep(r["0dte"].gex, peak(v))))).toBe(8);
  });
});

describe("labelStep", () => {
  it("skips prices only when they would crowd", () => {
    expect(labelStep(7334, 5)).toBe(5);
    expect(labelStep(7334, 3)).toBe(10);
    expect(labelStep(730, 30)).toBe(1);
    expect(labelStep(730, 0.1)).toBe(20);
  });
});

describe("agreement", () => {
  it("joins the slow-down levels and leaves the speed-up ones apart", () => {
    const { slow, speed } = sharedLevels(views());
    expect([slow.agree, slow.levels]).toEqual([true, [7330, 731, 674]]);
    expect(speed.agree).toBe(false);
    expect(agreementText(views())).toBe("All three agree: calls are strongest near 7,330 on the S&P 500.");
  });
  it("holds still through the whole replay and any drag", () => {
    const start = [sharedLevels(views()), agreementText(views())];
    for (const m of [-1.5, -0.7, ...DAY.map((c) => c.close), 0.7, 1.5]) {
      const v = views(m);
      expect([sharedLevels(v), agreementText(v)]).toEqual(start);
    }
  });
  it("says so when the markets disagree", () => {
    const [a, b, c] = views();
    const odd = { ...c, profile: { ...c.profile, callWall: 690, putWall: 650 } };
    expect(agreementText([a, b, odd])).toMatch(/disagree/);
  });
});

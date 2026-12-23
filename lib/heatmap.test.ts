import { describe, expect, it } from "vitest";
import { filterByExpiry, generateChain, SCENARIOS, TICKERS, type ExpiryFilter, type ScenarioId, type TickerId } from "./chain";
import { gexByStrike } from "./gex";
import {
  BUCKETS,
  buildView,
  compareMarkets,
  explainCell,
  formatCell,
  gridItems,
  heatLevel,
  heatUnit,
  MOVE_LIMIT,
  movePrice,
  playTarget,
  sameDistance,
  strongest,
  visibleRows,
} from "./heatmap";
import { pctFrom, zoneOf } from "./levels";

const IDS = Object.keys(TICKERS) as TickerId[];
const DAYS = Object.keys(SCENARIOS) as ScenarioId[];

const view = (id: TickerId, day: ScenarioId = "baseline", pct = 0, filter: ExpiryFilter = "all") => {
  const { rows, spot } = generateChain(id, day);
  return buildView({ id, name: TICKERS[id].short, base: spot, rows, rowStep: id === "SPX" ? 50 : 5 }, pct, filter);
};
const three = (day: ScenarioId, pct = 0, filter: ExpiryFilter = "all") => IDS.map((id) => view(id, day, pct, filter));

describe("cell data", () => {
  it("adds up to the same totals as the profile, for every time-left choice", () => {
    for (const filter of ["all", ...BUCKETS] as ExpiryFilter[]) {
      const v = view("SPX", "baseline", -2, filter);
      const direct = gexByStrike(filterByExpiry(generateChain("SPX", "baseline").rows, filter), v.spot);
      for (const s of direct) {
        const row = v.heat.find((r) => r.strike === s.strike)!;
        expect(row.total.gex).toBeCloseTo(s.gex, 2);
        expect(row.total.callOi).toBe(s.callOi);
        expect(row.total.putOi).toBe(s.putOi);
      }
    }
  });
  it("keeps every time-left column when one is chosen", () => {
    const all = view("QQQ").heat;
    const week = view("QQQ", "baseline", 0, "weekly").heat;
    all.forEach((row, i) => {
      for (const b of BUCKETS) expect(week[i][b].gex).toBeCloseTo(row[b].gex, 6);
      expect(week[i].total.gex).toBeCloseTo(row.weekly.gex, 6);
    });
  });
  it("prints a sign and a short number", () => {
    expect(formatCell(4.38e9, 1e9)).toBe("+4.38");
    expect(formatCell(-4.2e8, 1e9)).toBe("−0.42");
    expect(formatCell(1.52e8, 1e6)).toBe("+152");
    expect(formatCell(-3e6, 1e9)).toBe("0.00");
    expect(heatUnit(4e9).word).toBe("billions");
    expect(heatUnit(4e6).word).toBe("millions");
  });
  it("gets stronger with size, whatever the sign", () => {
    expect(heatLevel(0, 10)).toBe(0);
    expect(heatLevel(10, 10)).toBe(5);
    expect(heatLevel(-10, 10)).toBe(5);
    expect(heatLevel(2, 10)).toBeLessThan(heatLevel(5, 10));
  });
});

describe("shared percent move", () => {
  it("moves all three by the same percent", () => {
    for (const pct of [-6, -3.3, 0.1, 4.2, 6]) {
      for (const v of three("baseline", pct)) expect(pctFrom(v.base, v.spot)).toBeCloseTo(pct, 1);
    }
  });
  it("starts exactly on the opening prices", () => {
    expect(IDS.map((id) => view(id).spot)).toEqual([6800, 680, 610]);
    expect(movePrice(6800, 0)).toBe(6800);
  });
  it("play crosses every tipping point within reach", () => {
    for (const day of ["baseline", "trend"] as ScenarioId[]) {
      const start = three(day);
      const target = playTarget(start);
      const end = three(day, target);
      start.forEach((v, i) => expect(zoneOf(end[i].profile)).not.toBe(zoneOf(v.profile)));
    }
    expect(playTarget(three("baseline"))).toBeLessThan(0);
    expect(playTarget(three("trend"))).toBeGreaterThan(0);
  });
  it("play never leaves the slider range", () => {
    for (const day of DAYS) for (const f of ["all", ...BUCKETS] as ExpiryFilter[]) {
      expect(Math.abs(playTarget(three(day, 0, f)))).toBeLessThanOrEqual(MOVE_LIMIT);
    }
  });
});

describe("comparison sentence", () => {
  it("opens with all three calm and names the closest to turning", () => {
    const c = compareMarkets(three("baseline"));
    expect(c.headline).toBe("All Three in the Calm Zone");
    expect(c.text).toBe("Moves tend to be smaller. The S&P 500 is closest to turning jumpy, 2.8% away.");
  });
  it("counts the split as prices fall", () => {
    expect(compareMarkets(three("baseline", -3)).headline).toBe("2 of 3 in the Calm Zone");
    expect(compareMarkets(three("baseline", -3)).text).toContain("bigger in the S&P 500");
    expect(compareMarkets(three("baseline", -3.5)).headline).toBe("1 of 3 in the Calm Zone");
    expect(compareMarkets(three("baseline", -3.5)).text).toContain("smaller in the QQQ Fund");
    expect(compareMarkets(three("baseline", -4.2)).headline).toBe("All Three in the Jumpy Zone");
  });
  it("reads the jumpy day", () => {
    const c = compareMarkets(three("trend"));
    expect(c.headline).toBe("All Three in the Jumpy Zone");
    expect(c.text).toContain("calming down");
  });
  it("works for one market and with no tipping point", () => {
    expect(compareMarkets([view("SPX")]).headline).toBe("S&P 500 in the Calm Zone");
    expect(compareMarkets(three("baseline", 0, "quarterly")).text).toContain("no tipping point in range");
  });
  it("matches the zone of each market on every day and move", () => {
    for (const day of DAYS) for (const pct of [-6, -4, -2, 0, 2, 4, 6]) {
      const views = three(day, pct);
      const c = compareMarkets(views);
      expect(c.calm).toBe(views.filter((v) => v.profile.netGex >= 0).length);
      expect(c.text).not.toMatch(/\b(will|buy|sell|should)\b/i);
    }
  });
});

describe("rows on show", () => {
  it("opens with the three S&P 500 levels in view", () => {
    const v = view("SPX");
    const rows = visibleRows(v, 11);
    expect(rows).toHaveLength(11);
    expect(rows.map((r) => r.strike)).toEqual(expect.arrayContaining([6900, 6500]));
    expect(gridItems(rows, v.spot, v.profile.flip)).toContainEqual({ kind: "tip", where: "in" });
    expect(strongest(v)?.strike).toBe(6900);
  });
  it("keeps the row count, the price and any level inside the window, always", () => {
    for (const id of IDS) for (const day of DAYS) for (const f of ["all", ...BUCKETS] as ExpiryFilter[]) for (const pct of [-6, -4.2, 0, 4.2, 6]) for (const count of [11, 14]) {
      const v = view(id, day, pct, f);
      const rows = visibleRows(v, count);
      const strikes = rows.map((r) => r.strike);
      expect(rows).toHaveLength(count);
      expect(strikes[0]).toBeGreaterThan(v.spot);
      expect(strikes[count - 1]).toBeLessThanOrEqual(v.spot);
      for (const wall of [v.profile.callWall, v.profile.putWall]) {
        if (wall !== null && wall < strikes[0] && wall > strikes[count - 1]) expect(strikes).toContain(wall);
      }
    }
  });
  it("puts the price and tipping lines in price order", () => {
    const v = view("SPX");
    const items = gridItems(visibleRows(v, 12), v.spot, v.profile.flip);
    const label = items.map((i) => (i.kind === "strike" ? i.row.strike : i.kind));
    expect(label.indexOf("price")).toBe(label.indexOf(6850) + 1);
    expect(label.indexOf("tip")).toBe(label.indexOf(6650) + 1);
  });
  it("still shows a tipping line when the point is out of view or missing", () => {
    const v = view("SPX");
    const rows = visibleRows(v, 12);
    expect(gridItems(rows, 6800, 6000).at(-1)).toEqual({ kind: "tip", where: "below" });
    expect(gridItems(rows, 6800, 9000)[0]).toEqual({ kind: "tip", where: "above" });
    expect(gridItems(rows, 6800, null).at(-1)).toEqual({ kind: "tip", where: "none" });
  });
  it("finds the matching level in another market", () => {
    expect(sameDistance(view("SPY"), pctFrom(6800, 6900), 12)?.strike).toBe(690);
  });
});

describe("cell sentence", () => {
  it("says what the pull may do, with no advice", () => {
    expect(explainCell({ gex: 4.38e9, callOi: 1, putOi: 1 }, 6900, 4.38e9)).toBe(
      "Near 6,900, firms may trade about $4.4 billion against a 1% move, which tends to slow it."
    );
    expect(explainCell({ gex: -4.2e8, callOi: 1, putOi: 1 }, 6500, 4.38e9)).toContain("may speed it up");
    expect(explainCell({ gex: 1, callOi: 0, putOi: 0 }, 6100, 4e9)).toContain("Very little pull");
  });
});

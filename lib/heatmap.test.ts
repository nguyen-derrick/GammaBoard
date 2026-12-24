import { describe, expect, it } from "vitest";
import { filterByExpiry, modelChain, TICKERS, type ExpiryFilter, type TickerId } from "./chain";
import { gexByStrike } from "./gex";
import {
  BUCKETS,
  buildView,
  explainCell,
  formatCell,
  gridItems,
  heatLevel,
  heatUnit,
  movePrice,
  sameDistance,
  strongest,
  visibleRows,
} from "./heatmap";
import { pctFrom } from "./levels";

const IDS = Object.keys(TICKERS) as TickerId[];
const FILTERS = ["all", ...BUCKETS] as ExpiryFilter[];

const view = (id: TickerId, pct = 0, filter: ExpiryFilter = "all") => {
  const { rows, spot } = modelChain(id);
  return buildView({ id, name: TICKERS[id].short, base: spot, rows, rowStep: 0 }, pct, filter);
};

describe("marked levels", () => {
  it("hold still while the price moves, for every time-left choice", () => {
    for (const id of IDS) for (const f of FILTERS) {
      const { callWall, putWall, flip } = view(id, 0, f).profile;
      for (const pct of [-1.5, -0.4, 0.15, 1.5]) expect(view(id, pct, f).profile).toMatchObject({ callWall, putWall, flip });
    }
  });
});

describe("cell data", () => {
  it("adds up to the same totals as the profile, for every time-left choice", () => {
    for (const filter of FILTERS) {
      const v = view("SPX", -1, filter);
      const direct = gexByStrike(filterByExpiry(modelChain("SPX").rows, filter), v.spot);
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
    const week = view("QQQ", 0, "weekly").heat;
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
    for (const pct of [-1.5, -0.35, 0.05, 1.5])
      for (const id of IDS) expect(pctFrom(view(id).base, view(id, pct).spot)).toBeCloseTo(pct, 2);
  });
  it("starts exactly on the real prices", () => {
    expect(IDS.map((id) => view(id).spot)).toEqual([7378.44, 734.44, 677.26]);
    expect(movePrice(7334.2, 0)).toBe(7334.2);
  });
});

describe("rows on show", () => {
  it("opens every close-up with both levels in view", () => {
    // The same row counts as market-dialog.tsx.
    for (const [id, count] of [["SPX", 22], ["SPY", 14], ["QQQ", 14]] as const) {
      const v = view(id);
      const rows = visibleRows(v, count);
      expect(rows).toHaveLength(count);
      expect(rows.map((r) => r.strike)).toEqual(expect.arrayContaining([v.profile.callWall, v.profile.putWall]));
    }
    expect(strongest(view("SPX"))?.strike).toBe(7330);
  });
  it("keeps the row count, the price and any level inside the window, always", () => {
    for (const id of IDS) for (const f of FILTERS) for (const pct of [-1.5, -0.6, 0, 0.6, 1.5]) for (const count of [11, 14, 22]) {
      const v = view(id, pct, f);
      const strikes = visibleRows(v, count).map((r) => r.strike);
      expect(strikes).toHaveLength(count);
      expect(strikes[0]).toBeGreaterThan(v.spot);
      expect(strikes[count - 1]).toBeLessThanOrEqual(v.spot);
      for (const wall of [v.profile.callWall, v.profile.putWall]) {
        if (wall !== null && wall < strikes[0] && wall > strikes[count - 1]) expect(strikes).toContain(wall);
      }
    }
  });
  it("puts the price and tipping lines in price order", () => {
    const v = view("SPX");
    const label = gridItems(visibleRows(v, 22), v.spot, 7342).map((i) => (i.kind === "strike" ? i.row.strike : i.kind));
    expect(label.indexOf("price")).toBe(label.indexOf(7380) + 1);
    expect(label.indexOf("tip")).toBe(label.indexOf(7345) + 1);
  });
  it("still shows a tipping line when the point is out of view or missing", () => {
    const v = view("SPX");
    const rows = visibleRows(v, 12);
    expect(gridItems(rows, 7334, 6000).at(-1)).toEqual({ kind: "tip", where: "below" });
    expect(gridItems(rows, 7334, 9000)[0]).toEqual({ kind: "tip", where: "above" });
    expect(gridItems(rows, 7334, null).at(-1)).toEqual({ kind: "tip", where: "none" });
  });
  it("finds the matching level in another market", () => {
    expect(sameDistance(view("SPY"), pctFrom(7378.44, 7355), 12)?.strike).toBe(732);
  });
});

describe("cell sentence", () => {
  it("says what the pull may do, with no advice", () => {
    expect(explainCell({ gex: 4.38e9, callOi: 1, putOi: 1 }, 6900, 4.38e9)).toBe(
      "Calls lead at 6,900. Firms may trade about $4.4B against a 1% move, which tends to slow it."
    );
    expect(explainCell({ gex: -4.2e8, callOi: 1, putOi: 1 }, 6500, 4.38e9)).toContain("may speed it up");
    expect(explainCell({ gex: 1, callOi: 0, putOi: 0 }, 6100, 4e9)).toContain("Very little pull");
  });
});

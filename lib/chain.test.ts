import { describe, expect, it } from "vitest";
import { filterByExpiry, modelChain, TICKERS, type TickerId } from "./chain";
import { buildProfile } from "./gex";

const IDS = Object.keys(TICKERS) as TickerId[];
const open = (id: TickerId) => {
  const { rows, spot } = modelChain(id);
  return buildProfile(rows, spot);
};

describe("the modelled contracts", () => {
  it("open on the real prices from December 23, 2026", () => {
    expect(IDS.map((id) => TICKERS[id].spot)).toEqual([7334.2, 730.36, 672.73]);
  });
  it("put the strongest levels where they stood out that morning", () => {
    expect(IDS.map((id) => [open(id).callWall, open(id).putWall])).toEqual([[7330, 7345], [731, 729], [674, 671]]);
  });
  it("reach the intended pull at the strongest price", () => {
    for (const id of IDS) {
      const top = Math.max(...open(id).strikes.map((s) => s.gex));
      expect(top / TICKERS[id].peak).toBeCloseTo(1, 1);
    }
  });
  it("are the same every time, with whole and positive contract counts", () => {
    for (const id of IDS) {
      const { rows } = modelChain(id);
      expect(rows).toEqual(modelChain(id).rows);
      expect(rows.every((r) => Number.isInteger(r.openInterest) && r.openInterest > 0)).toBe(true);
    }
  });
  it("can be cut down to one end date", () => {
    const { rows } = modelChain("SPX");
    const week = filterByExpiry(rows, "weekly");
    expect(week.length).toBeGreaterThan(0);
    expect(week.every((r) => r.expiry === "weekly")).toBe(true);
    expect(filterByExpiry(rows, "all")).toHaveLength(rows.length);
  });
});

import { describe, expect, it } from "vitest";
import { middleStrike, parseChainCsv, SAMPLE_CSV } from "./csv";

describe("parseChainCsv", () => {
  it("reads the example shown in the import window", () => {
    const { rows, errors } = parseChainCsv(SAMPLE_CSV);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(4);
    expect(rows[3]).toMatchObject({ strike: 6500, side: "put", expiry: "monthly", openInterest: 15400, iv: 0.19 });
  });
  it("accepts columns in any order, short types, days and percent volatility", () => {
    const { rows } = parseChainCsv("oi,type,strike,dte,iv\n10,C,100,5,15");
    expect(rows[0]).toMatchObject({ side: "call", expiry: "weekly", iv: 0.15, openInterest: 10 });
  });
  it("keeps good lines and reports the others", () => {
    const { rows, errors } = parseChainCsv("strike,type,oi\n100,call,10\nabc,call,10\n100,put,-5");
    expect(rows).toHaveLength(1);
    expect(errors).toHaveLength(2);
    expect(errors[0]).toContain("Line 3");
  });
  it("explains missing columns", () => {
    expect(parseChainCsv("a,b\n1,2").errors[0]).toContain("strike, type, open_interest");
  });
});

describe("middleStrike", () => {
  it("is the middle of the different strikes", () => {
    const { rows } = parseChainCsv("strike,type,oi\n90,call,1\n100,call,1\n100,put,1\n110,put,1");
    expect(middleStrike(rows)).toBe(100);
  });
});

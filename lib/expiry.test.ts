import { describe, expect, it } from "vitest";
import { expiries, monthlyExpiry } from "./expiry";

const iso = (y: number, m: number) => monthlyExpiry(y, m).toISOString().slice(0, 10);

describe("monthly expiry", () => {
  it("matches the checked calendar for 2027 and 2028", () => {
    expect(expiries([2027, 2028], "2026-12-24").map((e) => e.iso)).toEqual([
      "2027-01-15", "2027-02-19", "2027-03-19", "2027-04-16", "2027-05-21", "2027-06-17",
      "2027-07-16", "2027-08-20", "2027-09-17", "2027-10-15", "2027-11-19", "2027-12-17",
      "2028-01-21", "2028-02-18", "2028-03-17", "2028-04-21", "2028-05-19", "2028-06-16",
      "2028-07-21", "2028-08-18", "2028-09-15", "2028-10-20", "2028-11-17", "2028-12-15",
    ]);
  });
  it("moves to Thursday when the market is closed that Friday", () => {
    // Good Friday fell on the third Friday in 2019, 2022 and 2025.
    expect([iso(2019, 4), iso(2022, 4), iso(2025, 4)]).toEqual(["2019-04-18", "2022-04-14", "2025-04-17"]);
    // Juneteenth 2027 is a Saturday, so the market closes on Friday, June 18.
    expect(iso(2027, 6)).toBe("2027-06-17");
  });
  it("names each date and marks the quarterly ones", () => {
    const list = expiries([2027], "2026-12-24");
    expect(list[0]).toMatchObject({ short: "Jan 15", long: "Friday, January 15, 2027", quarterly: false });
    expect(list[5].long).toBe("Thursday, June 17, 2027");
    expect(list.filter((e) => e.quarterly).map((e) => e.short)).toEqual(["Mar 19", "Jun 17", "Sep 17", "Dec 17"]);
    expect(list[11].months).toBeCloseTo(11.8, 1);
  });
});

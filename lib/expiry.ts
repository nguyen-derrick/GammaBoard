/**
 * Monthly options expiry, the day most calls and puts for the month run out.
 * Traders call it OpEx. It is the third Friday, or the Thursday before when the
 * market is closed that Friday. Tested in expiry.test.ts.
 */

const DAY_MS = 86_400_000;
const at = (year: number, month: number, day: number) => new Date(Date.UTC(year, month - 1, day));
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Fridays the market is closed, near the middle of a month: Good Friday and Juneteenth. */
function closedFridays(year: number): string[] {
  // Easter, by the usual Gregorian calculation.
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  const easter = at(year, Math.floor(n / 31), (n % 31) + 1);
  const juneteenth = at(year, 6, 19);
  // A Saturday holiday is taken on the Friday before.
  const taken = juneteenth.getUTCDay() === 6 ? new Date(juneteenth.getTime() - DAY_MS) : juneteenth;
  return [iso(new Date(easter.getTime() - 2 * DAY_MS)), iso(taken)];
}

/** The expiry date for a month, 1 to 12. */
export function monthlyExpiry(year: number, month: number): Date {
  const first = at(year, month, 1).getUTCDay();
  const friday = at(year, month, 1 + ((5 - first + 7) % 7) + 14);
  return closedFridays(year).includes(iso(friday)) ? new Date(friday.getTime() - DAY_MS) : friday;
}

export interface Expiry {
  year: number;
  /** "2027-01-15" */
  iso: string;
  /** "Jan 15" */
  short: string;
  /** "Friday, January 15, 2027" */
  long: string;
  /** March, June, September and December, when index futures run out too */
  quarterly: boolean;
  /** months from the forecast's starting day */
  months: number;
}

const say = (d: Date, options: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

/** Every monthly expiry in these years, counted from a starting day. */
export function expiries(years: number[], from: string): Expiry[] {
  const start = Date.parse(`${from}T00:00:00Z`);
  return years.flatMap((year) =>
    Array.from({ length: 12 }, (_, i) => {
      const d = monthlyExpiry(year, i + 1);
      return {
        year,
        iso: iso(d),
        short: say(d, { month: "short", day: "numeric" }),
        long: say(d, { weekday: "long", month: "long", day: "numeric", year: "numeric" }),
        quarterly: (i + 1) % 3 === 0,
        months: (d.getTime() - start) / DAY_MS / 30.4375,
      };
    })
  );
}

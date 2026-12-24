/**
 * The S&P 500 on December 23, 2026, one candle every five minutes from 9:30 AM
 * to 4 PM. Made from Yahoo Finance's one-minute prices, ending on the official close.
 * Everything else on the page is a percent from the last price, and so are the
 * candles once they leave this file. Tested in candles.test.ts.
 */

export interface Candle {
  open: number;
  high: number;
  low: number;
  close: number;
}

/** open, high, low, close */
const PRICES: [number, number, number, number][] = [
  [7316.9, 7321.3, 7301.8, 7317], [7316.7, 7320.9, 7312.4, 7320.2], [7320.3, 7347.9, 7319.9, 7346.9], [7346.3, 7346.3, 7336.4, 7342.8],
  [7343, 7343.9, 7333.6, 7334.9], [7335.7, 7344, 7334.3, 7343.1], [7343, 7347.5, 7337.8, 7338.4], [7338.3, 7338.3, 7331.9, 7335.7],
  [7335.6, 7339, 7333.7, 7335.5], [7335.3, 7335.4, 7315, 7317.2], [7317.2, 7320.2, 7313.2, 7317.4], [7317.3, 7324.8, 7317.1, 7321.4],
  [7321.9, 7328.9, 7321.9, 7326.6], [7325.9, 7328, 7320.2, 7320.5], [7320.2, 7328.7, 7318.7, 7327.6], [7327.7, 7330.9, 7325.5, 7326.4],
  [7326.1, 7329.5, 7324.2, 7325], [7324.8, 7324.8, 7319.5, 7319.5], [7319.4, 7323.9, 7319.4, 7323], [7322.8, 7326.9, 7321.7, 7323.3],
  [7323.5, 7325.3, 7320.3, 7323.1], [7323, 7325.7, 7320.4, 7325.7], [7325.4, 7328.6, 7324.7, 7326.3], [7326.2, 7328.5, 7325.5, 7328],
  [7328.2, 7330.9, 7327.1, 7329.8], [7329.8, 7331.9, 7329, 7330.2], [7330.2, 7332.2, 7330, 7331], [7331, 7332.7, 7328.7, 7329.5],
  [7329.5, 7330.4, 7325.5, 7328.4], [7328.3, 7330.6, 7328.2, 7330.6], [7330.7, 7336.5, 7330, 7334], [7334.5, 7334.8, 7331.4, 7334.2],
  [7334.2, 7336.8, 7333.5, 7335.2], [7335.1, 7335.8, 7332.6, 7333.6], [7333.4, 7339.2, 7333.4, 7338.5], [7338.4, 7339.1, 7336.5, 7338.9],
  [7338.9, 7338.9, 7337, 7338.3], [7338.2, 7342.7, 7337.3, 7342.5], [7342.7, 7350.3, 7342.6, 7349.3], [7349.2, 7351.6, 7347.9, 7349.8],
  [7349.8, 7350.4, 7346.1, 7346.2], [7346.1, 7346.4, 7345, 7345.7], [7345.8, 7348.5, 7344.3, 7347.7], [7347.7, 7349.5, 7347, 7349.1],
  [7349, 7351.4, 7348.5, 7351.1], [7351.1, 7353.7, 7349.1, 7350.3], [7350.2, 7353.8, 7350.1, 7353], [7353.1, 7356.5, 7351.8, 7356.4],
  [7356.3, 7357.8, 7355.5, 7357.7], [7357.7, 7358.6, 7355.8, 7358], [7358, 7361.6, 7357.8, 7360.2], [7360.2, 7362.2, 7359.8, 7361.2],
  [7361.2, 7361.9, 7359.5, 7360.5], [7360.5, 7362.9, 7360, 7362.4], [7362.3, 7362.4, 7360.6, 7360.6], [7360.6, 7361.3, 7359, 7359.6],
  [7359.6, 7361.9, 7358.8, 7358.8], [7358.6, 7358.8, 7355.4, 7357.1], [7357.2, 7357.4, 7355.9, 7356.4], [7356.3, 7358.9, 7356.1, 7358.6],
  [7358.7, 7360.4, 7357.8, 7360.1], [7360.1, 7360.6, 7359.3, 7359.8], [7359.8, 7362.2, 7359.8, 7359.9], [7359.9, 7360, 7357.5, 7358.4],
  [7358.4, 7360.3, 7358.2, 7360.3], [7360.4, 7361.3, 7359.1, 7361], [7361.1, 7361.9, 7360.2, 7361.9], [7362, 7362.2, 7360.2, 7361.4],
  [7361.3, 7364.5, 7361, 7364.4], [7364.3, 7364.9, 7363.6, 7363.7], [7364.2, 7364.8, 7362.9, 7364.6], [7364.7, 7364.9, 7363, 7363],
  [7363.2, 7363.7, 7360.3, 7363.7], [7363.8, 7365.3, 7363.4, 7365.1], [7365, 7365.9, 7362.1, 7362.3], [7362.2, 7370, 7362.2, 7369.2],
  [7369.1, 7376.1, 7366.5, 7375.7], [7375.9, 7380.3, 7373.7, 7378.44],
];

export const HISTORY = PRICES.length;
/** Minutes in one candle. */
export const STEP = 5;
/** Empty candles kept free on the right, for moves and drawings. */
export const AHEAD = 16;
/** A dragged price is drawn as at most this many candles. */
export const PLAYED = 10;

const LAST = PRICES[HISTORY - 1][3];
const pct = (price: number) => (price / LAST - 1) * 100;
/** The day in percent from the last price, so it ends at exactly 0. */
export const DAY: Candle[] = PRICES.map(([open, high, low, close]) => ({ open: pct(open), high: pct(high), low: pct(low), close: pct(close) }));

/** A dragged price gets there in ordinary-sized candles, not one giant one. */
export function movedCandles(to: number): Candle[] {
  const count = to === 0 ? 0 : Math.min(PLAYED, Math.ceil(Math.abs(to) / 0.05));
  return Array.from({ length: count }, (_, i) => {
    const wobble = (k: number) => (k === 0 || k === count ? 0 : ((k * 7919) % 13) / 13 - 0.5) * 0.03;
    const [open, close] = [(to * i) / count + wobble(i), (to * (i + 1)) / count + wobble(i + 1)];
    const wick = 0.008 + ((i * 7919) % 7) / 350;
    return { open, close, high: Math.max(open, close) + wick, low: Math.min(open, close) - wick };
  });
}

/** The market opens at 9:30, in minutes after midnight. */
const OPENS = 570;

/** "9:45 AM" for a candle, counting on past the last one. */
export function candleTime(i: number, step = STEP): string {
  const minutes = OPENS + i * step;
  const h = Math.floor(minutes / 60);
  return `${h > 12 ? h - 12 : h}:${String(minutes % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

/** Marks for the time axis: every ten minutes for a short stretch, every hour for a full day. */
export function marksFor(count: number, step: number): { label: string; at: number }[] {
  const every = count * step > 120 ? 60 : 10;
  const first = Math.ceil(OPENS / every) * every;
  const list: { label: string; at: number }[] = [];
  for (let m = first; m <= OPENS + count * step; m += every) {
    const at = (m - OPENS) / step;
    list.push({ label: candleTime(at, step).slice(0, -3), at });
  }
  return list;
}
export const timeMarks = marksFor(HISTORY, STEP);

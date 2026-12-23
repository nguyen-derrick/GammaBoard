/**
 * The S&P 500 on the morning of December 23, 2026, one candle a minute from
 * 9:30 to 10:08. Prices were read from a chart, so they are close, not exact.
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
const MINUTES: [number, number, number, number][] = [
  [7316.8, 7321.2, 7305, 7305.2], [7303.8, 7312.4, 7301.8, 7312.3], [7313.1, 7318.1, 7313, 7318], [7318, 7319.7, 7316, 7316.3],
  [7316.6, 7319, 7316.4, 7317.1], [7316.8, 7319.8, 7316.7, 7319.7], [7319.8, 7320.4, 7317.6, 7318.6], [7318.7, 7318.9, 7313.6, 7313.8],
  [7313.9, 7318.1, 7312.7, 7317.4], [7318.4, 7320.2, 7317.9, 7319.7], [7319.8, 7333.9, 7319.6, 7333.8], [7334, 7341.2, 7333.9, 7341.1],
  [7340.9, 7341.7, 7337.7, 7338.5], [7338.4, 7341.6, 7336, 7341.4], [7341.3, 7347.8, 7341.2, 7346.9], [7346.3, 7346.4, 7337.5, 7337.6],
  [7337.7, 7342.2, 7336.8, 7342.1], [7342.8, 7344.8, 7342.7, 7344.6], [7344.9, 7346.2, 7343.9, 7345.2], [7344.8, 7345.4, 7342.6, 7342.7],
  [7343, 7343.8, 7341.9, 7342.6], [7343, 7343.3, 7340.6, 7340.8], [7340.4, 7340.6, 7336.9, 7339], [7339.3, 7340.3, 7336.7, 7336.8],
  [7336.4, 7338, 7333.7, 7335], [7335.6, 7338.1, 7334.6, 7335.4], [7335.4, 7338.7, 7334.6, 7338.6], [7338.7, 7341, 7337.8, 7340.9],
  [7340.9, 7341.2, 7338.8, 7340.4], [7340.7, 7344, 7340.6, 7343.2], [7343, 7344.3, 7341.8, 7343.4], [7343.8, 7346.8, 7343.4, 7346.5],
  [7346.4, 7347.4, 7341.7, 7341.8], [7341.1, 7341.6, 7337.8, 7340.4], [7340.1, 7341, 7338, 7338.3], [7338.2, 7338.4, 7333.5, 7333.6],
  [7333.5, 7337.3, 7333, 7337.1], [7337, 7338, 7332.8, 7334], [7334, 7334.3, 7333.6, 7334.2],
];

export const HISTORY = MINUTES.length;
/** Empty minutes kept free on the right, for moves and drawings. */
export const AHEAD = 16;
/** A dragged price is drawn as at most this many candles. */
export const PLAYED = 10;

const LAST = MINUTES[HISTORY - 1][3];
const pct = (price: number) => (price / LAST - 1) * 100;
/** The morning in percent from the last price, so it ends at exactly 0. */
export const MORNING: Candle[] = MINUTES.map(([open, high, low, close]) => ({ open: pct(open), high: pct(high), low: pct(low), close: pct(close) }));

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

/** "9:45 AM" for a candle, counting on past the last one. */
export function candleTime(i: number): string {
  const minutes = 570 + i;
  const h = Math.floor(minutes / 60);
  return `${h > 12 ? h - 12 : h}:${String(minutes % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

/** A mark every ten minutes, for the time axis. */
export const timeMarks = Array.from({ length: 6 }, (_, i) => ({ label: candleTime(i * 10).slice(0, -3), at: i * 10 }));

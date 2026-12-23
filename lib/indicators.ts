/**
 * The three classic studies drawn with the price: moving averages, RSI and
 * MACD. Every list has one value per price. Tested in indicators.test.ts.
 */

/** Exponential moving average. Recent prices count the most. */
export function ema(values: number[], length: number): number[] {
  const weight = 2 / (length + 1);
  const out: number[] = [];
  values.forEach((v, i) => out.push(i === 0 ? v : out[i - 1] + (v - out[i - 1]) * weight));
  return out;
}

/** Relative strength, 0 to 100, with Wilder's smoothing. 50 until there is enough history. */
export function rsi(values: number[], length = 14): number[] {
  let up = 0;
  let down = 0;
  return values.map((v, i) => {
    if (i === 0) return 50;
    const change = v - values[i - 1];
    const n = Math.min(i, length);
    up += (Math.max(change, 0) - up) / n;
    down += (Math.max(-change, 0) - down) / n;
    if (i < length || up + down === 0) return 50;
    return (100 * up) / (up + down);
  });
}

export interface Macd {
  /** fast average minus slow average */
  line: number[];
  signal: number[];
  /** the gap between the two */
  bars: number[];
}
export function macd(values: number[], fast = 12, slow = 26, smooth = 9): Macd {
  const [a, b] = [ema(values, fast), ema(values, slow)];
  const line = a.map((v, i) => v - b[i]);
  const signal = ema(line, smooth);
  return { line, signal, bars: line.map((v, i) => v - signal[i]) };
}

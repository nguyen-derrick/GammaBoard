/**
 * Sample price candles for the chart. Every value is a percent from the
 * starting price, so one path fits the S&P 500, SPY and QQQ. The path is made
 * up and seeded: the same market and kind of day always draw the same week.
 * Tested in candles.test.ts.
 */

import type { ScenarioId, TickerId } from "./chain";

export interface Candle {
  open: number;
  high: number;
  low: number;
  close: number;
}

/** 15-minute candles from 9:30 AM to 4:00 PM. */
export const PER_DAY = 26;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
/** Four full days, then the first hour of Friday. */
export const HISTORY = 4 * PER_DAY + 4;
/** Empty room to the right of the last candle, to the end of Friday. */
export const AHEAD = 5 * PER_DAY - HISTORY;
/** A played move is drawn as this many candles. */
export const PLAYED = 16;

function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const seedOf = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/**
 * How much one candle moves, where the week began, and how strongly it is
 * pulled back. The seed picks a week that reads well. */
const WEEK: Record<ScenarioId, { size: number; from: number; pull: number; seed: number }> = {
  baseline: { size: 0.27, from: -1.7, pull: 0.02, seed: 184 },
  pin: { size: 0.13, from: 0.5, pull: 0.12, seed: 3791 },
  trend: { size: 0.36, from: 3.3, pull: 0.01, seed: 177 },
  opex: { size: 0.21, from: -1.1, pull: 0.03, seed: 208 },
};

function walk(seed: string, scenario: ScenarioId): number[] {
  const { size, pull } = WEEK[scenario];
  const rand = random(seedOf(seed));
  const steps = [0];
  for (let i = 1; i <= HISTORY; i++) {
    const push = (rand() + rand() + rand() - 1.5) * size * 1.6;
    steps.push(steps[i - 1] * (1 - pull) + push);
  }
  return steps;
}

/** The week so far. It ends exactly at the starting price and stalls below the Slow-Down level. */
export function weekSoFar(id: TickerId, scenario: ScenarioId, slowPct: number | null): Candle[] {
  const { size, from, seed } = WEEK[scenario];
  const shared = walk(`week:${scenario}:${seed}`, scenario);
  const own = walk(`${id}:${scenario}`, scenario);
  // SPY follows the S&P 500 almost exactly. QQQ goes its own way a little.
  const mix = id === "QQQ" ? 0.45 : id === "SPY" ? 0.03 : 0;
  const raw = shared.map((v, i) => v * (1 - mix / 2) + own[i] * mix);
  const cap = slowPct !== null && slowPct > 0.3 ? slowPct : Infinity;
  const path = raw.map((v, i) => {
    const t = i / HISTORY;
    const p = v - raw[HISTORY] * t + from * (1 - t) ** 1.4;
    return p > cap - 0.12 ? cap - 0.12 - (p - cap + 0.12) * 0.5 : p;
  });
  path[HISTORY] = 0;
  const rand = random(seedOf(`wick:${id}:${scenario}`));
  return path.slice(1).map((close, i) => {
    const open = path[i];
    return {
      open,
      close,
      high: Math.min(Math.max(open, close) + rand() * size * 0.7, Math.max(cap + 0.08, open, close)),
      low: Math.min(open, close) - rand() * size * 0.7,
    };
  });
}

/** Candles for a move being played or dragged, grouped from every step it took. */
export function movedCandles(steps: number[], perCandle: number): Candle[] {
  const out: Candle[] = [];
  for (let i = 0; i < steps.length; i += perCandle) {
    const part = steps.slice(i, i + perCandle);
    const open = i === 0 ? 0 : steps[i - 1];
    const close = part[part.length - 1];
    const wick = part.length > 1 ? 0.05 + ((i * 7919) % 13) / 90 : 0;
    out.push({ open, close, high: Math.max(open, ...part) + wick, low: Math.min(open, ...part) - wick });
  }
  return out;
}

/** "Thu 11:15 AM", or "" past the end of the week. */
export function candleTime(i: number): string {
  const day = DAYS[Math.floor(i / PER_DAY)];
  if (i < 0 || !day) return "";
  const minutes = 570 + (i % PER_DAY) * 15;
  const h = Math.floor(minutes / 60);
  return `${day} ${h > 12 ? h - 12 : h}:${String(minutes % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

/** Where each day begins, for the time axis. */
export const dayMarks = DAYS.map((label, d) => ({ label, at: d * PER_DAY }));

"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { generateChain, SCENARIOS, TICKERS, type ExpiryFilter, type ScenarioId, type TickerId } from "@/lib/chain";
import { movedCandles, PLAYED, type Candle } from "@/lib/candles";
import { middleStrike } from "@/lib/csv";
import type { ChainRow } from "@/lib/gex";
import { buildView, playTarget, type MarketView } from "@/lib/heatmap";

export interface ImportedChain {
  label: string;
  rows: ChainRow[];
  /** price given with the data, or null to start at the middle strike */
  price: number | null;
}

interface ChainState {
  /** the market opened up close, and the one on the Running Total page */
  ticker: TickerId;
  scenario: ScenarioId;
  expiryFilter: ExpiryFilter;
  /** percent every price has moved from where the day started */
  move: number;
  playing: boolean;
  /** candles drawn by the move so far */
  moved: Candle[];
  /** where the play button will take the prices */
  target: number;
  /** rows imported from CSV, replaces the sample markets when set */
  imported: ImportedChain | null;

  setTicker: (t: TickerId) => void;
  setScenario: (s: ScenarioId) => void;
  setExpiryFilter: (f: ExpiryFilter) => void;
  setMove: (pct: number) => void;
  play: () => void;
  /** one drop and recovery on the first visit; returns its clean-up */
  intro: () => () => void;
  stop: () => void;
  setImported: (i: ImportedChain | null) => void;

  markets: MarketView[];
  /** the contracts behind each market, by id */
  rowsOf: Record<string, ChainRow[]>;
  current: MarketView;
  scenarioBlurb: string;
}

const Ctx = createContext<ChainState | null>(null);

const FRAME_MS = 50;
const FRAMES = 80;
const ease = (t: number) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, t)))) / 2;
/** Down to the target with small pauses on the way, like a real move. */
const playPath = (target: number, frames = FRAMES) =>
  Array.from({ length: frames }, (_, i) => {
    const t = (i + 1) / frames;
    return target * (t + 0.035 * Math.sin(t * 25) * Math.sin(Math.PI * t));
  });
/** The first visit: fall, hold at the bottom, recover. */
const introPath = (target: number) =>
  Array.from({ length: FRAMES }, (_, i) => {
    const n = i + 1;
    return n === FRAMES ? 0 : target * (n <= 54 ? ease(n / 38) : 1 - ease((n - 54) / 26));
  });
/** A dragged price gets there in ordinary-sized candles, not one giant one. */
const dragPath = (to: number) => playPath(to, (FRAMES / PLAYED) * Math.min(PLAYED, Math.ceil(Math.abs(to) / 0.26)));
const TICKER_IDS = Object.keys(TICKERS) as TickerId[];

export function ChainProvider({ children }: { children: ReactNode }) {
  const [ticker, setTicker] = useState<TickerId>("SPX");
  const [scenario, setScenarioRaw] = useState<ScenarioId>("baseline");
  const [expiryFilter, setExpiryFilterRaw] = useState<ExpiryFilter>("all");
  const [move, setMoveRaw] = useState(0);
  const [steps, setSteps] = useState<number[]>([]);
  const [playing, setPlaying] = useState(false);
  const [imported, setImportedRaw] = useState<ImportedChain | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setPlaying(false);
  };
  useEffect(() => stop, []);

  const setMove = (pct: number) => {
    stop();
    const next = Math.round(pct * 10) / 10;
    setMoveRaw(next);
    setSteps(dragPath(next));
  };
  const setScenario = (s: ScenarioId) => {
    setMove(0);
    setScenarioRaw(s);
    setImportedRaw(null);
  };
  const setExpiryFilter = (f: ExpiryFilter) => {
    // Mid-play, go back to the start rather than leave the price stranded.
    if (playing) setMove(0);
    setExpiryFilterRaw(f);
  };
  const setImported = (i: ImportedChain | null) => {
    setMove(0);
    setImportedRaw(i);
    setExpiryFilterRaw("all");
  };

  const sources = useMemo(
    () =>
      imported
        ? [{ id: "mine", name: imported.label, base: imported.price ?? middleStrike(imported.rows), rows: imported.rows, rowStep: 0 }]
        : TICKER_IDS.map((id) => {
            const { rows, spot } = generateChain(id, scenario);
            // S&P 500 strikes are 25 apart. Every other one lines up with the funds.
            const rowStep = id === "SPX" ? TICKERS.SPX.minorRound : TICKERS[id].strikeStep;
            return { id, name: TICKERS[id].short, base: spot, rows, rowStep };
          }),
    [imported, scenario]
  );
  const markets = useMemo(() => sources.map((s) => buildView(s, move, expiryFilter)), [sources, move, expiryFilter]);
  const rowsOf = useMemo(() => Object.fromEntries(sources.map((s) => [s.id, s.rows])), [sources]);
  const target = playTarget(markets);

  /** Plays a path of percents, one step per frame. */
  const run = (path: number[]) => {
    stop();
    let frame = 0;
    setPlaying(true);
    timer.current = setInterval(() => {
      frame += 1;
      setMoveRaw(Math.round(path[frame - 1] * 10) / 10);
      // A move that comes back to the start leaves a clean chart behind.
      const done = frame >= path.length;
      setSteps(done && path[frame - 1] === 0 ? [] : path.slice(0, frame));
      if (done) stop();
    }, FRAME_MS);
  };

  const play = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setMove(target);
      setSteps(playPath(target));
      return;
    }
    run(playPath(target));
  };

  const intro = () => {
    const seen = sessionStorage.getItem("gammaboard-intro");
    if (seen || move !== 0 || imported || matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
    const wait = setTimeout(() => {
      sessionStorage.setItem("gammaboard-intro", "1");
      run(introPath(target));
    }, 1100);
    return () => clearTimeout(wait);
  };
  const moved = useMemo(() => movedCandles(steps, FRAMES / PLAYED), [steps]);

  const value: ChainState = {
    ticker,
    scenario,
    expiryFilter,
    move,
    playing,
    moved,
    target,
    imported,
    setTicker,
    setScenario,
    setExpiryFilter,
    setMove,
    play,
    intro,
    stop,
    setImported,
    markets,
    rowsOf,
    current: markets.find((m) => m.id === ticker) ?? markets[0],
    scenarioBlurb: imported
      ? imported.price === null
        ? "Your data. No price was given, so it starts at the middle strike."
        : "Your data, kept in this browser tab only."
      : SCENARIOS[scenario].blurb,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useChain(): ChainState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useChain must be used inside ChainProvider");
  return ctx;
}

"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { modelChain, TICKERS, type ExpiryFilter, type TickerId } from "@/lib/chain";
import { HISTORY, MORNING, movedCandles, type Candle } from "@/lib/candles";
import { middleStrike } from "@/lib/csv";
import type { ChainRow } from "@/lib/gex";
import { buildView, DAY_MOVE, OWN_MOVE, type MarketView } from "@/lib/heatmap";

export interface ImportedChain {
  label: string;
  rows: ChainRow[];
  /** price given with the data, or null to start at the middle strike */
  price: number | null;
}

interface ChainState {
  /** the market opened up close, and the one on the Running Total page */
  ticker: TickerId;
  expiryFilter: ExpiryFilter;
  /** percent every price has moved from the last real one */
  move: number;
  /** how far and how finely the price can be moved */
  reach: { limit: number; step: number };
  playing: boolean;
  /** the morning so far, then any candles drawn by moving the price */
  candles: Candle[];
  /** rows imported from CSV, replaces the day's markets when set */
  imported: ImportedChain | null;

  setTicker: (t: TickerId) => void;
  setExpiryFilter: (f: ExpiryFilter) => void;
  setMove: (pct: number) => void;
  /** plays the morning again, minute by minute */
  replay: () => void;
  stop: () => void;
  setImported: (i: ImportedChain | null) => void;

  markets: MarketView[];
  current: MarketView;
}

const Ctx = createContext<ChainState | null>(null);

/** One minute of the morning takes this long to replay. */
const MINUTE_MS = 150;
const TICKER_IDS = Object.keys(TICKERS) as TickerId[];

export function ChainProvider({ children }: { children: ReactNode }) {
  const [ticker, setTicker] = useState<TickerId>("SPX");
  const [expiryFilter, setExpiryFilterRaw] = useState<ExpiryFilter>("all");
  const [move, setMoveRaw] = useState(0);
  const [minutes, setMinutes] = useState(HISTORY);
  const [playing, setPlaying] = useState(false);
  const [imported, setImportedRaw] = useState<ImportedChain | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const reach = imported ? OWN_MOVE : DAY_MOVE;

  const halt = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setPlaying(false);
  };
  useEffect(() => halt, []);

  const setMove = (pct: number) => {
    halt();
    setMinutes(HISTORY);
    const tidy = Math.round(pct / reach.step) * reach.step;
    setMoveRaw(Math.round(Math.max(-reach.limit, Math.min(reach.limit, tidy)) * 100) / 100);
  };
  /** Stopping a replay goes straight to the end, where the real prices are. */
  const stop = () => setMove(0);
  const setExpiryFilter = (f: ExpiryFilter) => {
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
            const { rows, spot } = modelChain(id);
            return { id, name: TICKERS[id].short, base: spot, rows, rowStep: 0 };
          }),
    [imported]
  );
  const markets = useMemo(() => sources.map((s) => buildView(s, move, expiryFilter)), [sources, move, expiryFilter]);

  const replay = () => {
    halt();
    let minute = 0;
    setPlaying(true);
    const next = () => {
      minute += 1;
      setMinutes(minute);
      setMoveRaw(Math.round(MORNING[minute - 1].close * 100) / 100);
      if (minute === HISTORY) halt();
    };
    next();
    timer.current = setInterval(next, MINUTE_MS);
  };
  const candles = useMemo(() => (minutes < HISTORY ? MORNING.slice(0, minutes) : [...MORNING, ...movedCandles(move)]), [minutes, move]);

  const value: ChainState = {
    ticker,
    expiryFilter,
    move,
    reach,
    playing,
    candles,
    imported,
    setTicker,
    setExpiryFilter,
    setMove,
    replay,
    stop,
    setImported,
    markets,
    current: markets.find((m) => m.id === ticker) ?? markets[0],
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useChain(): ChainState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useChain must be used inside ChainProvider");
  return ctx;
}

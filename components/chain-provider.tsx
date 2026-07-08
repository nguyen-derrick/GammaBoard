"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  filterByExpiry,
  generateChain,
  SCENARIOS,
  TICKERS,
  type ExpiryFilter,
  type ScenarioId,
  type TickerId,
} from "@/lib/chain";
import { buildProfile, type ChainRow, type GexProfile } from "@/lib/gex";

interface ChainState {
  ticker: TickerId;
  scenario: ScenarioId;
  expiryFilter: ExpiryFilter;
  /** null = use the scenario's own spot */
  spotOverride: number | null;
  /** rows imported from CSV, replaces the synthetic chain when set */
  imported: { label: string; rows: ChainRow[] } | null;

  setTicker: (t: TickerId) => void;
  setScenario: (s: ScenarioId) => void;
  setExpiryFilter: (f: ExpiryFilter) => void;
  setSpotOverride: (s: number | null) => void;
  setImported: (i: { label: string; rows: ChainRow[] } | null) => void;

  baseSpot: number;
  spot: number;
  profile: GexProfile;
  scenarioBlurb: string;
  sourceLabel: string;
}

const Ctx = createContext<ChainState | null>(null);

export function ChainProvider({ children }: { children: ReactNode }) {
  const [ticker, setTickerRaw] = useState<TickerId>("SPX");
  const [scenario, setScenarioRaw] = useState<ScenarioId>("baseline");
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>("all");
  const [spotOverride, setSpotOverride] = useState<number | null>(null);
  const [imported, setImportedRaw] = useState<{
    label: string;
    rows: ChainRow[];
  } | null>(null);

  const setTicker = (t: TickerId) => {
    setTickerRaw(t);
    setSpotOverride(null);
    setImportedRaw(null);
  };
  const setScenario = (s: ScenarioId) => {
    setScenarioRaw(s);
    setSpotOverride(null);
    setImportedRaw(null);
  };
  const setImported = (i: { label: string; rows: ChainRow[] } | null) => {
    setImportedRaw(i);
    setSpotOverride(null);
  };

  const value = useMemo<ChainState>(() => {
    const generated = generateChain(ticker, scenario);
    const rows = imported ? imported.rows : generated.rows;
    const baseSpot = imported
      ? // for imported chains, anchor spot at the OI-weighted middle strike
        medianStrike(imported.rows)
      : generated.spot;
    const spot = spotOverride ?? baseSpot;
    const profile = buildProfile(filterByExpiry(rows, expiryFilter), spot);
    return {
      ticker,
      scenario,
      expiryFilter,
      spotOverride,
      imported,
      setTicker,
      setScenario,
      setExpiryFilter,
      setSpotOverride,
      setImported,
      baseSpot,
      spot,
      profile,
      scenarioBlurb: imported
        ? `Imported chain: ${imported.label}`
        : SCENARIOS[scenario].blurb,
      sourceLabel: imported
        ? imported.label
        : `${TICKERS[ticker].name} · synthetic`,
    };
  }, [ticker, scenario, expiryFilter, spotOverride, imported]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function medianStrike(rows: ChainRow[]): number {
  if (rows.length === 0) return 100;
  const strikes = [...new Set(rows.map((r) => r.strike))].sort(
    (a, b) => a - b
  );
  return strikes[Math.floor(strikes.length / 2)];
}

export function useChain(): ChainState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useChain must be used inside ChainProvider");
  return ctx;
}

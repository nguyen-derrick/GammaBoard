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
import { middleStrike } from "@/lib/csv";
import { buildProfile, type ChainRow, type GexProfile } from "@/lib/gex";
import { niceStep, sliderRange } from "@/lib/levels";

export interface ImportedChain {
  label: string;
  rows: ChainRow[];
  /** price given with the data, or null to start at the middle strike */
  price: number | null;
}

interface ChainState {
  ticker: TickerId;
  scenario: ScenarioId;
  expiryFilter: ExpiryFilter;
  /** null = use the scenario's own spot */
  spotOverride: number | null;
  /** rows imported from CSV, replaces the sample chain when set */
  imported: ImportedChain | null;

  setTicker: (t: TickerId) => void;
  setScenario: (s: ScenarioId) => void;
  setExpiryFilter: (f: ExpiryFilter) => void;
  setSpotOverride: (s: number | null) => void;
  setImported: (i: ImportedChain | null) => void;

  baseSpot: number;
  spot: number;
  range: { min: number; max: number; step: number };
  profile: GexProfile;
  /** "S&P 500", or the label of the imported data */
  market: string;
  scenarioBlurb: string;
}

const Ctx = createContext<ChainState | null>(null);

export function ChainProvider({ children }: { children: ReactNode }) {
  const [ticker, setTickerRaw] = useState<TickerId>("SPX");
  const [scenario, setScenarioRaw] = useState<ScenarioId>("baseline");
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>("all");
  const [spotOverride, setSpotOverride] = useState<number | null>(null);
  const [imported, setImportedRaw] = useState<ImportedChain | null>(null);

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
  const setImported = (i: ImportedChain | null) => {
    setImportedRaw(i);
    setExpiryFilter("all");
    setSpotOverride(null);
  };

  const value = useMemo<ChainState>(() => {
    const generated = generateChain(ticker, scenario);
    const rows = imported ? imported.rows : generated.rows;
    const baseSpot = imported
      ? (imported.price ?? middleStrike(imported.rows))
      : generated.spot;
    const range = sliderRange(
      baseSpot,
      imported ? niceStep(baseSpot / 1000) : TICKERS[ticker].strikeStep / 5
    );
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
      range,
      profile,
      market: imported ? imported.label : TICKERS[ticker].short,
      scenarioBlurb: imported
        ? imported.price === null
          ? "Your data. The price starts at the middle level, so use the slider to set it."
          : "Your data, kept in this browser tab only."
        : SCENARIOS[scenario].blurb,
    };
  }, [ticker, scenario, expiryFilter, spotOverride, imported]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useChain(): ChainState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useChain must be used inside ChainProvider");
  return ctx;
}

"use client";

import { useState } from "react";
import { useChain } from "./chain-provider";
import { ImportDialog } from "./import-dialog";
import {
  SCENARIOS,
  TICKERS,
  type ExpiryFilter,
  type ScenarioId,
  type TickerId,
} from "@/lib/chain";
import { formatStrike } from "@/lib/gex";

const EXPIRY_OPTIONS: { id: ExpiryFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "0dte", label: "0DTE" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "quarterly", label: "Quarterly" },
];

export function Controls() {
  const {
    ticker,
    setTicker,
    scenario,
    setScenario,
    expiryFilter,
    setExpiryFilter,
    spot,
    baseSpot,
    spotOverride,
    setSpotOverride,
    imported,
    setImported,
    scenarioBlurb,
  } = useChain();
  const [importOpen, setImportOpen] = useState(false);

  const step = TICKERS[ticker].strikeStep / 5;

  return (
    <section className="rounded-lg border border-edge bg-panel/60 p-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        {/* Ticker */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-ink-faint">Ticker</span>
          <div className="flex overflow-hidden rounded-md border border-edge">
            {(Object.keys(TICKERS) as TickerId[]).map((t) => (
              <button
                key={t}
                onClick={() => setTicker(t)}
                className={`px-3 py-1.5 font-mono text-xs transition-colors ${
                  ticker === t && !imported
                    ? "bg-edge text-ink"
                    : "text-ink-dim hover:text-ink"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Scenario */}
        <div className="flex items-center gap-2">
          <label htmlFor="scenario" className="text-xs text-ink-faint">
            Scenario
          </label>
          <select
            id="scenario"
            value={scenario}
            onChange={(e) => setScenario(e.target.value as ScenarioId)}
            className="rounded-md border border-edge bg-panel px-2.5 py-1.5 text-xs text-ink outline-none focus-visible:border-accent"
          >
            {Object.values(SCENARIOS).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {/* Expiry filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-ink-faint">Expiry</span>
          <div className="flex overflow-hidden rounded-md border border-edge">
            {EXPIRY_OPTIONS.map((o) => (
              <button
                key={o.id}
                onClick={() => setExpiryFilter(o.id)}
                className={`px-2.5 py-1.5 font-mono text-xs transition-colors ${
                  expiryFilter === o.id
                    ? "bg-edge text-ink"
                    : "text-ink-dim hover:text-ink"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        {/* Import */}
        <div className="ml-auto flex items-center gap-2">
          {imported ? (
            <span className="flex items-center gap-2 rounded-md border border-edge px-2.5 py-1.5 text-xs text-ink-dim">
              <span className="font-mono">{imported.label}</span>
              <button
                onClick={() => setImported(null)}
                className="text-ink-faint transition-colors hover:text-neg"
                aria-label="Remove imported chain"
              >
                ×
              </button>
            </span>
          ) : (
            <button
              onClick={() => setImportOpen(true)}
              className="rounded-md border border-edge px-3 py-1.5 text-xs text-ink-dim transition-colors hover:border-edge-strong hover:text-ink active:scale-[0.98]"
            >
              Import chain CSV
            </button>
          )}
        </div>
      </div>

      {/* Spot slider */}
      <div className="mt-4 flex items-center gap-4 border-t border-edge pt-4">
        <span className="text-xs text-ink-faint">Spot</span>
        <input
          type="range"
          min={Math.round(baseSpot * 0.95)}
          max={Math.round(baseSpot * 1.05)}
          step={step}
          value={spot}
          onChange={(e) => setSpotOverride(Number(e.target.value))}
          className="max-w-md flex-1"
          aria-label="Spot price"
        />
        <span className="w-20 font-mono text-sm text-ink">
          {formatStrike(spot)}
        </span>
        {spotOverride !== null && (
          <button
            onClick={() => setSpotOverride(null)}
            className="text-xs text-ink-faint underline-offset-2 transition-colors hover:text-ink hover:underline"
          >
            Reset to {formatStrike(baseSpot)}
          </button>
        )}
        <span className="hidden text-xs text-ink-faint lg:inline">
          Greeks recompute live as spot moves
        </span>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-ink-dim">{scenarioBlurb}</p>

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
    </section>
  );
}

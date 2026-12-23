"use client";

import { useId } from "react";
import { useChain } from "./chain-provider";
import { EXPIRY_META, SCENARIOS, TICKERS, type ExpiryFilter, type ScenarioId, type TickerId } from "@/lib/chain";
import { BUCKETS } from "@/lib/heatmap";

export function Picker<T extends string>({ legend, options, value, onPick, quiet }: {
  legend: string;
  /** id, label, and the full name when the label is short */
  options: [T, string, string?][];
  value: T | null;
  onPick: (id: T) => void;
  /** inside a toolbar the name is only read out */
  quiet?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="gb-pick" data-quiet={quiet || undefined}>
      <legend className={quiet ? "sr-only" : undefined}>{legend}</legend>
      <div className="gb-seg">
        {options.map(([id, label, full]) => (
          <label key={id} title={full}>
            <input type="radio" aria-label={full} name={name} value={id} checked={value === id} onChange={() => onPick(id)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function MarketPicker() {
  const { ticker, setTicker } = useChain();
  return <Picker<TickerId> legend="Market" options={Object.values(TICKERS).map((t) => [t.id, t.short])} value={ticker} onPick={setTicker} />;
}

export function DayPicker({ quiet }: { quiet?: boolean }) {
  const { scenario, setScenario, imported } = useChain();
  return (
    <Picker<ScenarioId>
      legend="Kind of Day"
      options={Object.values(SCENARIOS).map((s) => [s.id, s.name])}
      value={imported ? null : scenario}
      onPick={setScenario}
      quiet={quiet}
    />
  );
}

const SHORT = { "0dte": "1D", weekly: "1W", monthly: "1M", quarterly: "1Q" };

export function TimeLeftPicker({ quiet }: { quiet?: boolean }) {
  const { expiryFilter, setExpiryFilter } = useChain();
  const options: [ExpiryFilter, string, string?][] = [
    ["all", "All", quiet ? "All Contracts" : undefined],
    ...BUCKETS.map((id): [ExpiryFilter, string, string?] => (quiet ? [id, SHORT[id], `${EXPIRY_META[id].label} Left`] : [id, EXPIRY_META[id].label])),
  ];
  return <Picker<ExpiryFilter> legend="Time Left" options={options} value={expiryFilter} onPick={setExpiryFilter} quiet={quiet} />;
}

export function BackToSample() {
  const { imported, setImported } = useChain();
  if (!imported) return null;
  return (
    <button type="button" className="s-btn" onClick={() => setImported(null)}>
      Back to Sample Data
    </button>
  );
}

"use client";

import { useId } from "react";
import { useChain } from "./chain-provider";
import { EXPIRY_META, SCENARIOS, TICKERS, type ExpiryFilter, type ScenarioId, type TickerId } from "@/lib/chain";

function Picker<T extends string>({ legend, options, value, onPick }: {
  legend: string;
  options: [T, string][];
  value: T | null;
  onPick: (id: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="gb-pick">
      <legend>{legend}</legend>
      <div className="gb-seg">
        {options.map(([id, label]) => (
          <label key={id}>
            <input type="radio" name={name} value={id} checked={value === id} onChange={() => onPick(id)} />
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

export function DayPicker() {
  const { scenario, setScenario, imported } = useChain();
  return (
    <Picker<ScenarioId>
      legend="Kind of Day"
      options={Object.values(SCENARIOS).map((s) => [s.id, s.name])}
      value={imported ? null : scenario}
      onPick={setScenario}
    />
  );
}

export function TimeLeftPicker() {
  const { expiryFilter, setExpiryFilter } = useChain();
  const options: [ExpiryFilter, string][] = [
    ["all", "All"],
    ...Object.entries(EXPIRY_META).map(([id, m]) => [id as ExpiryFilter, m.label] as [ExpiryFilter, string]),
  ];
  return <Picker<ExpiryFilter> legend="Time Left" options={options} value={expiryFilter} onPick={setExpiryFilter} />;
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

"use client";

import { useChain } from "./chain-provider";
import { EXPIRY_META, SCENARIOS, TICKERS, type ExpiryFilter, type ScenarioId, type TickerId } from "@/lib/chain";

function Picker<T extends string>({ name, legend, options, value, onPick }: {
  name: string;
  legend: string;
  options: [T, string][];
  value: T | null;
  onPick: (id: T) => void;
}) {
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

/** Market and kind of day, with one line on what the chosen day means. */
export function PickerBar() {
  const { ticker, setTicker, scenario, setScenario, imported, setImported, scenarioBlurb } = useChain();
  return (
    <div className="gb-bar">
      <Picker<TickerId>
        name="market"
        legend="Market"
        options={Object.values(TICKERS).map((t) => [t.id, t.short])}
        value={imported ? null : ticker}
        onPick={setTicker}
      />
      <Picker<ScenarioId>
        name="day"
        legend="Kind of Day"
        options={Object.values(SCENARIOS).map((s) => [s.id, s.name])}
        value={imported ? null : scenario}
        onPick={setScenario}
      />
      <p className="gb-note">{scenarioBlurb}</p>
      {imported && (
        <button type="button" className="s-btn" onClick={() => setImported(null)}>
          Back to Sample Data
        </button>
      )}
    </div>
  );
}

export function TimeLeftPicker() {
  const { expiryFilter, setExpiryFilter } = useChain();
  const options: [ExpiryFilter, string][] = [
    ["all", "All"],
    ...Object.entries(EXPIRY_META).map(([id, m]) => [id as ExpiryFilter, m.label] as [ExpiryFilter, string]),
  ];
  return (
    <Picker<ExpiryFilter>
      name="ends"
      legend="Time Left on Contracts"
      options={options}
      value={expiryFilter}
      onPick={setExpiryFilter}
    />
  );
}

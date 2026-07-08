"use client";

import { useState } from "react";
import { useChain } from "./chain-provider";
import { parseChainCsv } from "@/lib/csv";

const SAMPLE = `expiry,strike,type,open_interest,iv
0dte,6750,put,4210,0.16
0dte,6800,call,6120,0.13
weekly,6900,call,9800,0.12
monthly,6500,put,15400,0.19`;

export function ImportDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { setImported } = useChain();
  const [text, setText] = useState("");
  const [label, setLabel] = useState("pasted CSV");
  const [errors, setErrors] = useState<string[]>([]);

  if (!open) return null;

  const load = () => {
    const { rows, errors } = parseChainCsv(text);
    if (rows.length === 0) {
      setErrors(errors.length ? errors : ["No parseable rows."]);
      return;
    }
    setImported({ label, rows });
    setErrors([]);
    setText("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Import chain CSV"
    >
      <div
        className="w-full max-w-xl rounded-lg border border-edge-strong bg-panel p-5 shadow-2xl shadow-black/50"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-medium text-ink">Import a real chain</h2>
          <button
            onClick={onClose}
            className="text-ink-faint transition-colors hover:text-ink"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <p className="mb-3 text-xs leading-relaxed text-ink-dim">
          Paste option chain rows as CSV. Required columns:{" "}
          <code className="font-mono text-ink">strike, type, open_interest</code>
          . Optional: <code className="font-mono text-ink">expiry</code>{" "}
          (0dte/weekly/monthly/quarterly or days) and{" "}
          <code className="font-mono text-ink">iv</code> (0.15 or 15).
        </p>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={SAMPLE}
          spellCheck={false}
          rows={9}
          className="w-full resize-y rounded-md border border-edge bg-surface p-3 font-mono text-xs text-ink placeholder:text-ink-faint focus-visible:border-accent focus-visible:outline-none"
        />

        <div className="mt-3 flex items-center gap-3">
          <label className="flex flex-1 items-center gap-2 text-xs text-ink-faint">
            Label
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="flex-1 rounded-md border border-edge bg-surface px-2.5 py-1.5 font-mono text-xs text-ink focus-visible:border-accent focus-visible:outline-none"
            />
          </label>
          <input
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            id="csv-file"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setText(await file.text());
              setLabel(file.name);
            }}
          />
          <label
            htmlFor="csv-file"
            className="cursor-pointer rounded-md border border-edge px-3 py-1.5 text-xs text-ink-dim transition-colors hover:text-ink"
          >
            Choose file
          </label>
          <button
            onClick={load}
            disabled={text.trim().length === 0}
            className="rounded-md bg-accent px-4 py-1.5 text-xs font-medium text-surface transition-transform active:scale-[0.98] disabled:opacity-40"
          >
            Load chain
          </button>
        </div>

        {errors.length > 0 && (
          <ul className="mt-3 space-y-1 rounded-md border border-neg/40 bg-neg-dim p-3 text-xs text-neg">
            {errors.slice(0, 5).map((err, i) => (
              <li key={i}>{err}</li>
            ))}
            {errors.length > 5 && <li>…and {errors.length - 5} more.</li>}
          </ul>
        )}
      </div>
    </div>
  );
}

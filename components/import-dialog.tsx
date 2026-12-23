"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import { parseChainCsv, SAMPLE_CSV } from "@/lib/csv";

export function ImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { setImported } = useChain();
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [label, setLabel] = useState("My Data");
  const [price, setPrice] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  const load = () => {
    const { rows, errors } = parseChainCsv(text);
    const now = Number(price.replace(/[$,\s]/g, ""));
    if (price.trim() && !(now > 0)) {
      setErrors(["Price now needs to be a number above zero."]);
      return;
    }
    if (rows.length === 0) {
      setErrors(errors.length ? errors : ["No rows could be read."]);
      return;
    }
    setImported({
      label: `${label.trim() || "My Data"}${errors.length ? ` (${rows.length} rows, ${errors.length} skipped)` : ""}`,
      rows,
      price: price.trim() ? now : null,
    });
    setErrors([]);
    onClose();
    scrollTo({ top: 0 });
  };

  return (
    <dialog
      ref={dialog}
      className="gb-dialog"
      aria-labelledby="import-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="import-title" className="s-h2">Use Your Own Data</h2>
        <button type="button" onClick={onClose} className="s-theme" aria-label="Close"><X size={18} weight="bold" /></button>
      </div>
      <p className="s-sub mt-2">
        Paste option rows as CSV, or choose a file. It needs the columns <b>strike</b>, <b>type</b> and <b>open_interest</b>.
        Add <b>expiry</b> and <b>iv</b> (expected volatility) if you have them. Nothing leaves your browser.
      </p>

      <label className="mt-4 block text-sm font-medium" htmlFor="csv-text">Option Rows</label>
      <textarea
        id="csv-text" value={text} onChange={(e) => setText(e.target.value)} placeholder={SAMPLE_CSV}
        spellCheck={false} rows={7} className="gb-field mt-1.5 font-mono !text-sm leading-relaxed"
      />

      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="text-sm font-medium">Name
          <input value={label} onChange={(e) => setLabel(e.target.value)} className="gb-field mt-1.5" maxLength={40} />
        </label>
        <label className="text-sm font-medium">Price Now
          <input value={price} onChange={(e) => setPrice(e.target.value)} className="gb-field mt-1.5" inputMode="decimal" placeholder="Optional" />
        </label>
      </div>

      {errors.length > 0 && (
        <ul role="alert" className="mt-3 rounded-xl bg-[var(--fast-soft)] px-4 py-3 text-sm leading-relaxed text-neg">
          {errors.slice(0, 5).map((err, i) => <li key={i}>{err}</li>)}
          {errors.length > 5 && <li>And {errors.length - 5} more.</li>}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          type="file" accept=".csv,text/csv" className="peer sr-only" id="csv-file"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setText(await file.text());
            setLabel(file.name.replace(/\.csv$/i, ""));
            setErrors([]);
          }}
        />
        <label htmlFor="csv-file" className="s-btn cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-brand">Choose a File</label>
        <button type="button" className="s-btn" onClick={() => { setText(SAMPLE_CSV); setPrice("6800"); setErrors([]); }}>Fill In an Example</button>
        <button type="button" onClick={load} disabled={text.trim().length === 0} className="s-btn s-btn-main sm:ml-auto">Load Data</button>
      </div>
    </dialog>
  );
}

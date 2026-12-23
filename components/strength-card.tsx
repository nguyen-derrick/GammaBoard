"use client";

import { useState } from "react";
import { UploadSimple } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import { ImportDialog } from "./import-dialog";
import { StrengthChart } from "./strength-chart";
import { formatDollars } from "@/lib/gex";
import { formatLevel } from "@/lib/levels";

export function StrengthCard() {
  const { profile, imported } = useChain();
  const [importOpen, setImportOpen] = useState(false);
  const { strikes, callWall, putWall } = profile;

  const top = strikes.reduce((best, s) => (Math.abs(s.gex) > Math.abs(best?.gex ?? 0) ? s : best), strikes[0]);
  const title = !top
    ? "Every Price Level"
    : top.gex >= 0
      ? `${formatLevel(top.strike)} Slows Moves the Most`
      : `${formatLevel(top.strike)} Speeds Moves Up the Most`;

  return (
    <section className="s-card mt-5" aria-label="Every Price Level">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-[280px]">
          <h2 className="s-h2">{title}</h2>
          <p className="s-sub mt-1 max-w-[74ch]">
            Pull is the estimated amount big trading firms may need to buy or sell for each 1% move in price.
          </p>
        </div>
        <button type="button" className="s-btn" onClick={() => setImportOpen(true)}>
          <UploadSimple size={17} weight="bold" aria-hidden /> {imported ? "Change Your Data" : "Use Your Own Data"}
        </button>
      </div>

      <div className="mt-3"><StrengthChart profile={profile} /></div>

      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <ul className="gb-legend !mt-2">
          <li><i style={{ background: "var(--pos)" }} />Slows Moves</li>
          <li><i style={{ background: "var(--neg)" }} />Speeds Up Moves</li>
          <li><i data-line="" />Price Now</li>
          <li><i data-line="dash" />Tipping Point</li>
        </ul>
        <details className="gb-more open:basis-full">
          <summary>View as a Table</summary>
          <div className="mt-2 max-h-[320px] overflow-auto rounded-xl border border-edge" tabIndex={0} role="region" aria-label="Pull at Every Price Level">
            <table className="gb-table">
              <thead><tr><th scope="col">Price</th><th scope="col">Pull</th><th scope="col">Open Calls</th><th scope="col">Open Puts</th></tr></thead>
              <tbody>
                {[...strikes].reverse().map((s) => (
                  <tr key={s.strike} style={{ fontWeight: s.strike === callWall || s.strike === putWall ? 650 : undefined }}>
                    <td>{formatLevel(s.strike)}</td>
                    <td className={s.gex >= 0 ? "text-pos" : "text-neg"}>{formatDollars(s.gex)}</td>
                    <td>{s.callOi.toLocaleString("en-US")}</td>
                    <td>{s.putOi.toLocaleString("en-US")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
    </section>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { X } from "@phosphor-icons/react";
import { HeatPanel, type Pick } from "./heat-panel";
import { Ladder } from "./ladder";
import { LevelList } from "./level-list";
import { PriceMover } from "./price-mover";
import { PullTable } from "./pull-table";
import { Readout } from "./readout";
import type { MarketView } from "@/lib/heatmap";
import { readPicture } from "@/lib/levels";

/** One market up close: every column, the price ladder and the three levels. */
export function MarketDialog({ view, open, onClose, shown, onPick, onHover }: {
  view: MarketView; open: boolean; onClose: () => void; shown: Pick; onPick: (p: Pick) => void; onHover: (p: Pick | null) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !dialog.current?.open) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    }
    if (!open) dialog.current?.close();
  }, [open]);

  const reading = readPicture(view.profile);
  // The S&P 500 has twice as many strikes. Up close there is room for them.
  const rows = view.heat.length > 40 ? 22 : 14;

  return (
    <dialog
      ref={dialog}
      className="gb-dialog gb-close-up"
      aria-label={`${view.name} Up Close`}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && (
        <>
          <header>
            <h2>{view.name} Up Close</h2>
            <button type="button" onClick={onClose} className="s-theme" aria-label="Close"><X size={18} weight="bold" /></button>
          </header>
          <div className="gb-close-grid">
            <div className="gb-stack">
              <p className="gb-line-read"><b data-zone={reading.zone}>{reading.name}:</b> {reading.text}</p>
              <HeatPanel view={view} rows={rows} step={0} pick={shown} twin={null} onPick={onPick} onHover={onHover} large />
            </div>
            <div className="gb-stack">
              <PriceMover />
              <Readout markets={[view]} pick={shown} />
              <Ladder profile={view.profile} baseSpot={view.base} market={view.name} />
              <LevelList profile={view.profile} />
            </div>
          </div>
          <PullTable view={view} />
        </>
      )}
    </dialog>
  );
}

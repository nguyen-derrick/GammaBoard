"use client";

import { useEffect, useState } from "react";
import { Star, UploadSimple } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import { HeatPanel, type Pick } from "./heat-panel";
import { ImportDialog } from "./import-dialog";
import { Ladder } from "./ladder";
import { LevelList } from "./level-list";
import { MarketDialog } from "./market-dialog";
import { BackToSample, DayPicker, TimeLeftPicker } from "./pickers";
import { PriceMover } from "./price-mover";
import { PullTable } from "./pull-table";
import { Readout, twins } from "./readout";
import type { TickerId } from "@/lib/chain";
import { compareMarkets, heatUnit, strongest, type MarketView } from "@/lib/heatmap";

const ROWS = 11;
const startOn = (m: MarketView): Pick => ({ market: m.id, strike: strongest(m)?.strike ?? 0, column: "total" });

/** The answer: one sentence that compares the markets, then three heatmaps. */
export function Board() {
  const { markets, current, imported, setTicker } = useChain();
  const [picked, setPicked] = useState<Pick | null>(null);
  const [hovered, setHovered] = useState<Pick | null>(null);
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  // A pick can point at a market or strike that a new data set does not have.
  const known = (p: Pick | null) =>
    p && markets.some((m) => m.id === p.market && m.heat.some((r) => r.strike === p.strike)) ? p : null;
  const shown = known(hovered) ?? known(picked) ?? startOn(markets[0]);
  const same = twins(markets, shown, ROWS);
  const compare = compareMarkets(markets);
  const mood = compare.calm === markets.length ? "calm" : compare.calm === 0 ? "jumpy" : "split";
  const unit = heatUnit(Math.max(...markets.map((m) => Math.abs(strongest(m)?.total.gex ?? 0))));
  const only = imported ? markets[0] : null;

  const openMarket = (id: string) => {
    setHovered(null);
    setTicker(id as TickerId);
    setOpen(true);
  };

  return (
    <section className="s-card gb-board gb-home" aria-label="Market Heatmaps">
      <div className="gb-answer">
        <div className="gb-compare" data-mood={mood}>
          <ZoneIcon mood={mood} />
          <div>
            <h2>{compare.headline}</h2>
            <p>{compare.text}</p>
          </div>
          <Spoken text={`${compare.headline}. ${compare.text}`} />
        </div>
        <PriceMover />
      </div>

      <div className="gb-choices">
        {!only && <DayPicker />}
        <TimeLeftPicker />
        <div className="gb-data">
          <BackToSample />
          <button type="button" className="s-btn" onClick={() => setImportOpen(true)}>
            <UploadSimple size={17} weight="bold" aria-hidden /> {imported ? "Change Data" : "Use Your Own Data"}
          </button>
        </div>
      </div>

      <div className="gb-point" data-always={only ? true : undefined}><Readout markets={markets} pick={shown} /></div>

      {only ? (
        <div className="gb-single">
          <div className="gb-stack">
            <HeatPanel view={only} rows={14} pick={shown} twin={null} onPick={setPicked} onHover={setHovered} large />
            <LevelList profile={only.profile} />
          </div>
          <div className="gb-stack">
            <Ladder profile={only.profile} baseSpot={only.base} market={only.name} />
            <PullTable view={only} />
          </div>
        </div>
      ) : (
        <div className="gb-three">
          {markets.map((m) => (
            <HeatPanel
              key={m.id} view={m} rows={ROWS} pick={shown} twin={same[m.id] ?? null}
              onPick={setPicked} onHover={setHovered} onOpen={() => openMarket(m.id)}
            />
          ))}
        </div>
      )}

      <ul className="hm-key">
        <li><Ramp sign="pos" /> Slows Moves</li>
        <li><Ramp sign="neg" /> Speeds Up Moves</li>
        <li><Star size={14} weight="fill" aria-hidden /> Strongest Level</li>
        <li>Numbers are {unit.word} of dollars traded per 1% move.</li>
        {!only && <li className="hm-hint">Tap a market to see every column.</li>}
      </ul>

      {!only && (
        <MarketDialog
          view={current} open={open} shown={shown.market === current.id ? shown : startOn(current)}
          onClose={() => { setOpen(false); setHovered(null); }} onPick={setPicked} onHover={setHovered}
        />
      )}
      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
    </section>
  );
}

function Ramp({ sign }: { sign: "pos" | "neg" }) {
  return (
    <span className="gb-ramp" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((h) => <i key={h} className="hm-cell" data-sign={sign} data-heat={h} />)}
    </span>
  );
}

/** Screen readers hear the sentence once the prices settle, not every step. */
function Spoken({ text }: { text: string }) {
  const [said, setSaid] = useState("");
  const [first] = useState(text);
  useEffect(() => {
    if (text === first && said === "") return;
    const wait = setTimeout(() => setSaid(text), 700);
    return () => clearTimeout(wait);
  }, [text, first, said]);
  return <p className="sr-only" role="status">{said}</p>;
}

/** A gentle wave for calm, a sharp zigzag for jumpy, half of each for split. */
function ZoneIcon({ mood }: { mood: "calm" | "jumpy" | "split" }) {
  const d = {
    calm: "M6 18c3.7-4 7.3-4 11 0s7.3 4 11 0",
    jumpy: "M6 20l4.5-9 5 14 5-16 4 12 3.5-5",
    split: "M5 17c3.500-4.500 7.500-4.500 11 0l3.500-7.500 4 15 3-10 2.500 3",
  }[mood];
  return (
    <svg viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="10" fill="currentColor" />
      <path d={d} fill="none" stroke="var(--s-panel)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Star, UploadSimple } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import { Field } from "./field";
import { HeatPanel, type Pick } from "./heat-panel";
import { ImportDialog } from "./import-dialog";
import { Ladder } from "./ladder";
import { LevelList } from "./level-list";
import { MarketDialog } from "./market-dialog";
import { BackToSample, DayPicker, TimeLeftPicker } from "./pickers";
import { PlayButton, PriceMover } from "./price-mover";
import { PullTable } from "./pull-table";
import { Readout, twins } from "./readout";
import { SourceNote } from "./source-note";
import type { TickerId } from "@/lib/chain";
import { agreementText, sharedLevels, verdict } from "@/lib/field";
import { strongest, type MarketView } from "@/lib/heatmap";

const startOn = (m: MarketView): Pick => ({ market: m.id, strike: strongest(m)?.strike ?? 0, column: "total" });

/** The answer as the headline, then three markets on one shared field. */
export function Board() {
  const { markets, current, imported, setTicker, intro } = useChain();
  const [picked, setPicked] = useState<Pick | null>(null);
  const [hovered, setHovered] = useState<Pick | null>(null);
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  // The first visit opens with one price drop, so the picture explains itself.
  useEffect(() => intro(), []); // eslint-disable-line react-hooks/exhaustive-deps

  // A pick can point at a market or strike that a new data set does not have.
  const known = (p: Pick | null) =>
    p && markets.some((m) => m.id === p.market && m.heat.some((r) => r.strike === p.strike)) ? p : null;
  const shown = known(hovered) ?? known(picked) ?? startOn(markets[0]);
  const only = imported ? markets[0] : null;
  const { title, mood } = verdict(markets);
  const agree = only ? "" : agreementText(sharedLevels(markets), mood);

  const openMarket = (id: string) => {
    setHovered(null);
    setTicker(id as TickerId);
    setOpen(true);
  };

  return (
    <section className="gb-home" aria-label="Market Heatmaps" data-mood={mood}>
      <div className="gb-hero">
        <div>
          <h1>{title.split(" ").slice(0, -1).join(" ")} <span data-word={title.split(" ").pop()}>{title.split(" ").pop()}</span></h1>
          <p>GammaBoard lines up three stock markets to show where price moves may slow down or speed up. <SourceNote /></p>
        </div>
        {!only && <PlayButton />}
        <Spoken text={`${title}. ${agree}`} />
      </div>

      {only ? (
        <div className="s-card gb-single">
          <div className="gb-stack">
            <HeatPanel view={only} rows={14} pick={shown} twin={null} onPick={setPicked} onHover={setHovered} large />
            <LevelList profile={only.profile} />
          </div>
          <div className="gb-stack">
            <PriceMover />
            <Readout markets={markets} pick={shown} />
            <Ladder profile={only.profile} baseSpot={only.base} market={only.name} />
            <PullTable view={only} />
          </div>
        </div>
      ) : (
        <div className="s-card gb-stage" data-active={known(picked) !== null || undefined}>
          <div className="gb-agree">
            <p>{agree}</p>
          </div>
            <ul className="gb-legend-row">
              <li><Ramp sign="pos" /> <span>Slows<em> Moves</em></span></li>
              <li><Ramp sign="neg" /> <span>Speeds Up<em> Moves</em></span></li>
              <li><Star size={14} weight="fill" aria-hidden /> Strongest</li>
            </ul>
          <Field
            markets={markets} pick={shown} active={known(hovered) !== null || known(picked) !== null} twins={twins(markets, shown, 0)}
            onPick={setPicked} onHover={setHovered} onOpen={openMarket}
          />
          <Readout markets={markets} pick={shown} />
        </div>
      )}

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
      {[1, 2, 3, 4, 5, 6, 7, 8].map((h) => <i key={h} className="gf-cell" data-sign={sign} data-heat={h} />)}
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

"use client";

import { useEffect, useState } from "react";
import { UploadSimple } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import { Field } from "./field";
import { Forecast } from "./forecast";
import { HeatPanel, type Pick } from "./heat-panel";
import { ImportDialog } from "./import-dialog";
import { Ladder } from "./ladder";
import { LevelList } from "./level-list";
import { MarketDialog } from "./market-dialog";
import { BackToToday, TimeLeftPicker } from "./pickers";
import { PriceChart } from "./price-chart";
import { PlayButton, PriceMover } from "./price-mover";
import { PullTable } from "./pull-table";
import { Readout, twins } from "./readout";
import { SourceNote } from "./source-note";
import type { TickerId } from "@/lib/chain";
import { MORNING } from "@/lib/candles";
import { change, readDrawings, undo, type Drawing, type Range, type Sketch } from "@/lib/drawing";
import { agreementText, frame } from "@/lib/field";
import { strongest, type MarketView } from "@/lib/heatmap";

const DRAWINGS = "gammaboard-drawings-2";

const startOn = (m: MarketView): Pick => ({ market: m.id, strike: strongest(m)?.strike ?? 0, column: "total" });

/** One headline, then the price chart with the three gamma boards beside it. */
export function Board() {
  const { markets, current, imported, setTicker, playing, move } = useChain();
  const [picked, setPicked] = useState<Pick | null>(null);
  const [hovered, setHovered] = useState<Pick | null>(null);
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  // A pick can point at a market or strike that a new data set does not have.
  const known = (p: Pick | null) =>
    p && markets.some((m) => m.id === p.market && m.heat.some((r) => r.strike === p.strike)) ? p : null;
  const shown = known(hovered) ?? known(picked) ?? startOn(markets[0]);
  const only = imported ? markets[0] : null;
  const agree = only ? "" : agreementText(markets);

  const active = known(hovered) !== null || known(picked) !== null;

  // The chart and the boards share one scale, so moving the chart moves them all.
  const [held, setHeld] = useState<Range | null>(null);
  useEffect(() => setHeld(null), [imported, playing]);
  const wide = held ?? frame(markets, MORNING);
  // Follow the price when a move takes it out of view.
  const y = { lo: Math.min(wide.lo, move - 0.1), hi: Math.max(wide.hi, move + 0.1) };

  const [sketch, setSketch] = useState<Sketch>({ now: [], past: [] });
  const drawings = sketch.now;
  useEffect(() => {
    try { setSketch({ now: readDrawings(localStorage.getItem(DRAWINGS)), past: [] }); } catch { /* storage is off, so drawings last for this visit */ }
  }, []);
  const keep = (next: Sketch) => {
    setSketch(next);
    try { localStorage.setItem(DRAWINGS, JSON.stringify(next.now)); } catch { /* as above */ }
  };

  const openMarket = (id: string) => {
    setHovered(null);
    setTicker(id as TickerId);
    setOpen(true);
  };

  return (
    <section className="gb-home" aria-label="Market Heatmaps">
      <div className="gb-hero">
        <div>
          <h1>Where <span>Calls</span> and <span data-word="puts">Puts</span> Pull the Market</h1>
          <p>{!only && <><span className="gb-wide">GammaBoard pairs a price chart with three gamma heatmaps, all on one scale.</span> </>}<SourceNote /></p>
        </div>
        {!only && <PlayButton />}
        <Spoken text={agree} />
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
            <ul className="gb-legend-row">
              <li><Ramp sign="pos" /> <span>Calls<em> Slow Moves</em></span></li>
              <li><Ramp sign="neg" /> <span>Puts<em> Speed Them Up</em></span></li>
            </ul>
          </div>
          <div className="gb-desk">
            <PriceChart
              view={markets[0]} y={y} setY={setHeld} drawings={drawings}
              setDrawings={(list, step) => keep(change(sketch, list, step))}
              onUndo={sketch.past.length > 0 ? () => keep(undo(sketch)) : null}
              lit={active ? (shown.market === markets[0].id ? shown.strike : twins(markets, shown, 0)[markets[0].id]) : null}
              onHover={(strike) => setHovered(strike === null ? null : { market: markets[0].id, strike, column: "total" })}
              onPick={(strike) => setPicked({ market: markets[0].id, strike, column: "total" })}
            />
            <Field
              markets={markets} pick={shown} active={active} twins={twins(markets, shown, 0)}
              onPick={setPicked} onHover={setHovered} onOpen={openMarket}
              y={y}
              drawn={drawings.flatMap((d) => (d.tool === "level" ? [d.points[0].y] : []))}
            />
          </div>
          <Readout markets={markets} pick={shown} />
        </div>
      )}

      <div className="gb-choices">
        <TimeLeftPicker />
        <div className="gb-data">
          <BackToToday />
          <button type="button" className="s-btn" onClick={() => setImportOpen(true)}>
            <UploadSimple size={17} weight="bold" aria-hidden /> {imported ? "Change Data" : "Use Your Own Data"}
          </button>
        </div>
      </div>

      {!only && <Forecast />}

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

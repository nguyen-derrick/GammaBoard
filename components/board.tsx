"use client";

import { useEffect, useMemo, useState } from "react";
import { Star, UploadSimple } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import { Field } from "./field";
import { HeatPanel, type Pick } from "./heat-panel";
import { ImportDialog } from "./import-dialog";
import { Ladder } from "./ladder";
import { LevelList } from "./level-list";
import { MarketDialog } from "./market-dialog";
import { BackToSample, DayPicker, TimeLeftPicker } from "./pickers";
import { PriceChart } from "./price-chart";
import { PlayButton, PriceMover } from "./price-mover";
import { PullTable } from "./pull-table";
import { Readout, twins } from "./readout";
import { SourceNote } from "./source-note";
import type { TickerId } from "@/lib/chain";
import { weekSoFar, type Candle } from "@/lib/candles";
import { change, readDrawings, undo, type Drawing, type Range, type Sketch } from "@/lib/drawing";
import { agreementText, frame, sharedLevels, verdict } from "@/lib/field";
import { strongest, type MarketView } from "@/lib/heatmap";
import { pctFrom } from "@/lib/levels";
import { hourChange } from "@/lib/trail";

const DRAWINGS = "gammaboard-drawings";
const NONE: Candle[] = [];

const startOn = (m: MarketView): Pick => ({ market: m.id, strike: strongest(m)?.strike ?? 0, column: "total" });

/** The answer as the headline, then the price chart with the three gamma boards beside it. */
export function Board() {
  const { markets, current, imported, setTicker, intro, scenario, move, moved, rowsOf, expiryFilter } = useChain();
  const [picked, setPicked] = useState<Pick | null>(null);
  const [hovered, setHovered] = useState<Pick | null>(null);
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  // The first visit opens with one price drop, so the picture explains itself.
  useEffect(() => intro(), []); // eslint-disable-line react-hooks/exhaustive-deps

  // A pick can point at a market or strike that a new data set does not have.
  const known = (p: Pick | null) =>
    p && markets.some((m) => m.id === p.market && m.heat.some((r) => r.strike === p.strike)) ? p : null;
  const shown = known(hovered) ?? known(picked) ?? startOn(current);
  const only = imported ? markets[0] : null;
  const { title, mood } = verdict(markets);
  const agree = only ? "" : agreementText(sharedLevels(markets));

  const active = known(hovered) !== null || known(picked) !== null;

  // The chart and the boards share one scale, so moving the chart moves them all.
  const slow = markets.map((m) => m.profile.callWall).join();
  const weeks = useMemo<Record<string, Candle[]>>(
    () => (imported ? {} : Object.fromEntries(markets.map((m) => [m.id, weekSoFar(m.id as TickerId, scenario, m.profile.callWall === null ? null : pctFrom(m.base, m.profile.callWall))]))),
    [imported, scenario, slow] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const week = weeks[current.id] ?? NONE;
  const changes = useMemo(
    () => Object.fromEntries(markets.map((m) => [m.id, hourChange(m, rowsOf[m.id], [...(weeks[m.id] ?? NONE), ...moved], expiryFilter)])),
    [markets, rowsOf, weeks, moved, expiryFilter]
  );
  const [held, setHeld] = useState<Range | null>(null);
  useEffect(() => setHeld(null), [scenario, imported]);
  const wide = held ?? frame(markets, week);
  // Follow the price when a move takes it out of view.
  const y = { lo: Math.min(wide.lo, move - 0.7), hi: Math.max(wide.hi, move + 0.7) };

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
    <section className="gb-home" aria-label="Market Heatmaps" data-mood={mood}>
      <div className="gb-hero">
        <div>
          <h1>{title.split(" ").slice(0, -1).join(" ")} <span data-word={title.split(" ").pop()}>{title.split(" ").pop()}</span></h1>
          <p>GammaBoard {only ? "reads your option data to find" : <><span className="gb-wide">pairs a price chart with three gamma heatmaps to find</span><span className="gb-slim">finds</span></>} where moves may slow down or speed up. <SourceNote /></p>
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
            <ul className="gb-legend-row">
              <li><Ramp sign="pos" /> <span>Slows<em> Moves</em></span></li>
              <li><Ramp sign="neg" /> <span>Speeds Up<em> Moves</em></span></li>
              <li className="gb-hour"><b data-up>▲</b><b>▼</b> <span>Change in an Hour</span></li>
              <li className="gb-hour"><Star size={13} weight="fill" aria-hidden /> <span>Strongest</span></li>
            </ul>
          </div>
          <div className="gb-desk">
            <PriceChart
              view={current} week={week} y={y} setY={setHeld} drawings={drawings}
              setDrawings={(list, step) => keep(change(sketch, list, step))}
              onUndo={sketch.past.length > 0 ? () => keep(undo(sketch)) : null}
              lit={active ? (shown.market === current.id ? shown.strike : twins(markets, shown, 0)[current.id]) : null}
              onHover={(strike) => setHovered(strike === null ? null : { market: current.id, strike, column: "total" })}
              onPick={(strike) => setPicked({ market: current.id, strike, column: "total" })}
            />
            <div className="gb-side">
            <Field
              markets={markets} changes={changes} pick={shown} active={active} twins={twins(markets, shown, 0)}
              onPick={setPicked} onHover={setHovered} onOpen={openMarket}
              y={y} onChart={current.id} onSwap={(id) => { setTicker(id as TickerId); setPicked(null); }}
              drawn={drawings.flatMap((d) => (d.tool === "level" ? [d.points[0].y] : []))}
            />
            <Readout markets={markets} pick={shown} />
            </div>
          </div>
        </div>
      )}

      <div className="gb-choices">
        {!only && <div className="gb-slim-day"><DayPicker /></div>}
        {only && <><DayPicker /><TimeLeftPicker /></>}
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
      {[1, 2, 3, 4, 5, 6, 7, 8].map((h) => <i key={h} className="gf-heat" data-sign={sign} data-heat={h} />)}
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

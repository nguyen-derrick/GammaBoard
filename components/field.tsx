"use client";

import { Fragment, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowsOutSimple, Star } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import type { Pick } from "./heat-panel";
import { Picker, TimeLeftPicker } from "./pickers";
import type { Range } from "@/lib/drawing";
import { bands, heatStep, labelled, place, sharedLevels } from "@/lib/field";
import { formatDollars } from "@/lib/gex";
import { explainCell, MOVE_LIMIT, strongest, type MarketView } from "@/lib/heatmap";
import { calmIsAbove, direction, formatLevel, formatPct, pctFrom, zoneOf } from "@/lib/levels";

const arrow = (pct: number) => ({ up: "▲", down: "▼", level: "" })[direction(pct)];

interface Props {
  markets: MarketView[];
  /** percent stronger or weaker than an hour ago, by market and strike */
  changes: Record<string, Map<number, number>>;
  pick: Pick;
  /** someone is pointing at a row, so light it up in every market */
  active: boolean;
  /** the row at the same distance in every other market */
  twins: Record<string, number | null>;
  onPick: (p: Pick) => void;
  onHover: (p: Pick | null) => void;
  onOpen: (id: string) => void;
  /** the part of the percent scale in view, shared with the chart */
  y: Range;
  /** the market on the chart, and how to change it */
  onChart: string;
  onSwap: (id: string) => void;
  /** levels drawn on the chart, in percent */
  drawn: number[];
}

/**
 * Three boards of pull by strike, on the chart's own scale. Because every
 * market is measured in percent, the same height means the same distance, and
 * levels that agree join up from board to board.
 */
export function Field({ markets, changes, pick, active, twins, onPick, onHover, onOpen, y, onChart, onSwap, drawn }: Props) {
  const [mode, setMode] = useState<"grid" | "bars">("grid");
  const shared = sharedLevels(markets);
  const lit = (m: MarketView) => (m.id === pick.market ? pick.strike : twins[m.id] ?? null);
  const panels = markets.map((m) => {
    const list = bands(m, y);
    return { m, list, find: (strike: number | null) => list.find((b) => b.row.strike === strike) };
  });
  const charted = Math.max(0, markets.findIndex((m) => m.id === onChart));

  /** Where a shared level crosses the gap between two markets. */
  const bridge = (left: number | null, right: number) => (
    <svg className="gf-bridge" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {(["speed", "slow"] as const).map((kind) => {
        const level = shared[kind];
        const from = left ?? charted;
        const [a, b] = [panels[from].find(level.levels[from]), panels[right].find(level.levels[right])];
        if (!a || !b || (from !== right && !level.agree)) return null;
        const [a1, a2, b1, b2] = [a.top, a.top + a.height, b.top, b.top + b.height].map((v) => v * 100);
        return <path key={kind} data-kind={kind} d={`M0 ${a1}C50 ${a1} 50 ${b1} 100 ${b1}V${b2}C50 ${b2} 50 ${a2} 0 ${a2}Z`} />;
      })}
    </svg>
  );

  return (
    <div className="gf" data-mode={mode} onPointerLeave={() => onHover(null)}>
      <div className="gf-tools">
        <TimeLeftPicker quiet />
        <Picker legend="View" quiet options={[["grid", "Grid"], ["bars", "Bars"]]} value={mode} onPick={setMode} />
      </div>
      <div className="gf-set">
        {panels.map(({ m, list }, i) => (
          <Fragment key={m.id}>
            {bridge(i === 0 ? null : i - 1, i)}
            <Panel
              view={m} list={list} change={changes[m.id]} y={y} drawn={drawn} charted={m.id === onChart} lit={active ? lit(m) : null} pick={pick}
              onSwap={() => onSwap(m.id)} onPick={onPick} onHover={onHover} onOpen={() => onOpen(m.id)}
            />
          </Fragment>
        ))}
      </div>
    </div>
  );
}

interface PanelProps {
  view: MarketView;
  list: ReturnType<typeof bands>;
  change: Map<number, number> | undefined;
  y: Range;
  drawn: number[];
  charted: boolean;
  lit: number | null;
  pick: Pick;
  onSwap: () => void;
  onPick: (p: Pick) => void;
  onHover: (p: Pick | null) => void;
  onOpen: () => void;
}

const share = (v: number) => `calc(var(--h) * ${v.toFixed(5)})`;

function Panel({ view, list, change, y, drawn, charted, lit, pick, onSwap, onPick, onHover, onOpen }: PanelProps) {
  const { move, setMove } = useChain();
  const drag = useRef<{ y: number; move: number; height: number } | null>(null);
  const { profile, spot, base, name } = view;
  const { flip, callWall, putWall } = profile;
  const best = strongest(view);
  const max = Math.abs(best?.total.gex ?? 0);
  const calmAbove = calmIsAbove(profile);
  const zone = zoneOf(profile);
  const isCalm = (strike: number) => (flip === null ? zone === "calm" : strike >= flip === calmAbove);
  // The tipping point sits between two rows, so its line runs along their shared edge.
  const edge = list.findIndex((b, i) => i > 0 && isCalm(b.row.strike) !== isCalm(list[i - 1].row.strike));
  const tipAt = edge < 0 ? null : list[edge].top;
  const priceAt = place(pctFrom(base, spot), y);
  const now = list.find((b) => priceAt >= b.top && priceAt < b.top + b.height)?.row.strike ?? null;
  const written = labelled(list, [now, callWall, putWall, best?.strike ?? null]);
  const stop = pick.market === view.id && list.some((b) => b.row.strike === pick.strike) ? pick.strike : lit ?? now ?? list[0]?.row.strike;

  // The price tag can be dragged up and down, like the one on the chart.
  const hold = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { y: e.clientY, move, height: e.currentTarget.closest(".gf-map")?.clientHeight ?? 500 };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (d) setMove(Math.max(-MOVE_LIMIT, Math.min(MOVE_LIMIT, d.move - ((e.clientY - d.y) / d.height) * (y.hi - y.lo))));
    },
    onPointerUp: () => { drag.current = null; },
    onPointerCancel: () => { drag.current = null; },
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const strike = Number((e.target as HTMLElement).dataset.strike);
    if (e.key === "Enter" || e.key === " ") onOpen();
    else {
      const r = list.findIndex((b) => b.row.strike === strike);
      const to = { ArrowUp: r - 1, ArrowDown: r + 1, Home: 0, End: list.length - 1 }[e.key];
      if (to === undefined) return;
      const next = list[to]?.row.strike;
      if (next !== undefined) e.currentTarget.querySelector<HTMLElement>(`.gf-v[data-strike="${next}"]`)?.focus();
    }
    e.preventDefault();
  };

  return (
    <section className="gf-panel" data-charted={charted || undefined} aria-label={`${name} Board`}>
      <header className="gf-head">
        <button type="button" aria-pressed={charted} onClick={onSwap} aria-label={`Put ${name} on the Chart`}>{name}</button>
        <button type="button" onClick={onOpen} aria-label={`Open ${name} Up Close`}><ArrowsOutSimple size={14} weight="bold" aria-hidden /></button>
        <p className="num"><b>{formatLevel(spot)}</b> <span className="gf-pill" data-dir={direction(move)}>{arrow(move)} {formatPct(move)}</span></p>
      </header>
      <div role="grid" aria-label={`${name}: pull at each price`} className="gf-map" onKeyDown={onKey}>
        {list.map(({ row, top, height }) => {
          const { strike, total: { gex } } = row;
          const tag = strike === callWall ? "slow" : strike === putWall ? "speed" : undefined;
          const here: Pick = { market: view.id, strike, column: "total" };
          const step = heatStep(gex, max);
          const diff = change?.get(strike);
          const text = written.has(strike);
          const star = strike === best?.strike;
          return (
            <div key={strike} role="row" className="gf-row" data-tag={tag} data-now={strike === now || undefined} data-lit={lit === strike || undefined} style={{ top: share(top), height: share(height) }}>
              {strike === now
                ? <div key="now" role="rowheader" className="gf-k num" title="Drag to Move the Price" {...hold}><span>{text && formatLevel(strike)}</span></div>
                : <div role="rowheader" aria-label={formatLevel(strike)} className="gf-k num"><span>{text && formatLevel(strike)}</span></div>}
              <div
                role="gridcell" className="gf-v num" data-strike={strike} data-sign={gex < 0 ? "neg" : "pos"} data-heat={step} data-zone={isCalm(strike) ? "calm" : "jumpy"}
                tabIndex={stop === strike ? 0 : -1}
                style={{ "--size": Math.max(0.02, max > 0 ? (Math.abs(gex) / max) ** 0.75 : 0) } as CSSProperties}
                aria-label={`${formatLevel(strike)}: ${formatDollars(gex)}${star ? ", strongest" : ""}${diff ? `, ${Math.abs(diff)}% ${diff > 0 ? "stronger" : "weaker"} than an hour ago` : ""}. ${explainCell(row.total, strike, max)}`}
                onClick={() => onPick(here)}
                onFocus={() => { onHover(null); onPick(here); }}
                onPointerEnter={(e) => e.pointerType === "mouse" && onHover(here)}
              >
                <i aria-hidden />
                {text && diff !== undefined && <small data-up={diff > 0 || undefined}>{diff > 0 ? "▲" : "▼"}{Math.abs(diff)}%</small>}
                {text && <span>{star && <Star size={11} weight="fill" aria-hidden />}{formatDollars(gex)}</span>}
              </div>
            </div>
          );
        })}
        {tipAt !== null && <i className="gf-tip" style={{ top: share(tipAt) }} aria-hidden="true" />}
        {drawn.map((d, i) => {
          const at = place(d, y);
          return at > 0 && at < 1 && <i key={i} className="gf-drawn" style={{ top: share(at) }} aria-hidden="true" />;
        })}
      </div>
    </section>
  );
}

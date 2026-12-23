"use client";

import { Fragment, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowsOutSimple, DotsSixVertical } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import type { Pick } from "./heat-panel";
import type { Range } from "@/lib/drawing";
import { bands, heatStep, peak, place, sharedLevels } from "@/lib/field";
import { BUCKETS, COLUMN_LABEL, explainCell, formatCell, heatUnit, MOVE_LIMIT, type MarketView } from "@/lib/heatmap";
import { calmIsAbove, formatLevel, formatPct, pctFrom, zoneOf } from "@/lib/levels";

/** Height on wide screens. Phones use a shorter field through --h. */
const HEIGHT = 432;
/** Text has to clear its neighbours at the phone height too. */
const TIGHT = 300;
const SHORT = { "0dte": "D", weekly: "W", monthly: "M", quarterly: "Q" } as const;
const at = (share: number) => `calc(var(--h) * ${share.toFixed(5)})`;
const px = (share: number) => share * HEIGHT;

interface Props {
  markets: MarketView[];
  pick: Pick;
  /** someone is pointing at a cell, so light it up in every market */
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
 * Three heatmaps on the chart's own scale. Because every market is measured in
 * percent, one price line crosses all three, and levels that agree join up.
 */
export function Field({ markets, pick, active, twins, onPick, onHover, onOpen, y, onChart, onSwap, drawn }: Props) {
  const { move, setMove, expiryFilter } = useChain();
  const shared = sharedLevels(markets);
  const drag = useRef<{ y: number; move: number; height: number } | null>(null);
  const priceTop = place(move, y);
  const lit = (m: MarketView) => (m.id === pick.market ? pick.strike : twins[m.id] ?? null);

  const panels = markets.map((m) => {
    const list = bands(m, y);
    return { m, list, find: (strike: number | null) => list.find((b) => b.row.strike === strike) };
  });

  const hold = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      const height = e.currentTarget.closest(".gf")?.querySelector(".gf-map")?.clientHeight ?? HEIGHT;
      drag.current = { y: e.clientY, move, height };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (!drag.current) return;
      const pct = drag.current.move - ((e.clientY - drag.current.y) / drag.current.height) * (y.hi - y.lo);
      setMove(Math.max(-MOVE_LIMIT, Math.min(MOVE_LIMIT, pct)));
    },
    onPointerUp: () => { drag.current = null; },
    onPointerCancel: () => { drag.current = null; },
  };
  const onLineKey = (e: KeyboardEvent) => {
    const step = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, PageUp: 1, PageDown: -1 }[e.key];
    const next = e.key === "Home" ? 0 : step === undefined ? null : move + step;
    if (next === null) return;
    e.preventDefault();
    setMove(Math.max(-MOVE_LIMIT, Math.min(MOVE_LIMIT, next)));
  };

  const charted = Math.max(0, markets.findIndex((m) => m.id === onChart));

  /** Where a shared level sits between two markets: solid when they agree. */
  const bridge = (left: number | null, right: number) => (
    <svg className="gf-bridge" viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
      {(["speed", "slow"] as const).map((kind) => {
        const level = shared[kind];
        const b = panels[right].find(level.levels[right]);
        const from = left ?? charted;
        const a = panels[from].find(level.levels[from]);
        if (!a || !b || (from !== right && !level.agree)) return null;
        const [a1, a2, b1, b2] = [px(a.top), px(a.top + a.height), px(b.top), px(b.top + b.height)];
        return (
          <path key={kind} data-kind={kind} data-agree=""
            d={`M0 ${a1}C50 ${a1} 50 ${b1} 100 ${b1}V${b2}C50 ${b2} 50 ${a2} 0 ${a2}Z`} />
        );
      })}
    </svg>
  );

  return (
    <div className="gf" onPointerLeave={() => onHover(null)}>
      {panels.map(({ m, list }, i) => (
        <Fragment key={m.id}>
          {bridge(i === 0 ? null : i - 1, i)}
          <Panel view={m} list={list} filter={expiryFilter} agree={{ slow: shared.slow.agree, speed: shared.speed.agree }} y={y} drawn={drawn} charted={m.id === onChart} onSwap={() => onSwap(m.id)} lit={active ? lit(m) : null} pick={pick} onPick={onPick} onHover={onHover} onOpen={() => onOpen(m.id)} />
        </Fragment>
      ))}
      <div className="gf-end" aria-hidden="true" />
      <div className="gf-price" style={{ top: at(priceTop) }} hidden={priceTop < 0 || priceTop > 1}>
        <span className="gf-grab" {...hold} />
        <button
          type="button" role="slider" className="gf-knob" {...hold} onKeyDown={onLineKey}
          aria-label="Move All Three Prices" aria-orientation="vertical"
          aria-valuemin={-MOVE_LIMIT} aria-valuemax={MOVE_LIMIT} aria-valuenow={move} aria-valuetext={`${formatPct(move)} from the starting price`}
        >
          <DotsSixVertical size={20} weight="bold" aria-hidden />
        </button>
      </div>
    </div>
  );
}

interface PanelProps {
  view: MarketView;
  list: ReturnType<typeof bands>;
  filter: string;
  agree: { slow: boolean; speed: boolean };
  y: Range;
  drawn: number[];
  charted: boolean;
  onSwap: () => void;
  lit: number | null;
  pick: Pick;
  onPick: (p: Pick) => void;
  onHover: (p: Pick | null) => void;
  onOpen: () => void;
}

function Panel({ view, list, filter, agree, y: scale, drawn, charted, onSwap, lit, pick, onPick, onHover, onOpen }: PanelProps) {
  const { profile, spot, base, name } = view;
  const { flip, callWall, putWall } = profile;
  const counted = BUCKETS.filter((c) => filter === "all" || filter === c);
  const max = peak(view, counted);
  const calmAbove = calmIsAbove(profile);
  const zone = zoneOf(profile);
  const priceAt = place(pctFrom(base, spot), scale);
  const tipAt = flip === null ? null : place(pctFrom(base, flip), scale);
  const tipShown = tipAt !== null && tipAt > 0.02 && tipAt < 0.98;
  const every = (view.base >= 1000 ? 100 : 10) / (scale.hi - scale.lo < 4.5 ? 2 : 1);
  const unit = heatUnit(max);

  // The tipping chip steps aside when the price or a marked level is in its way.
  const middle = (strike: number | null) => {
    const b = strike === null ? undefined : list.find((x) => x.row.strike === strike);
    return b ? [(b.top + b.height / 2) * TIGHT] : [];
  };
  const busy = [priceAt * TIGHT, ...middle(callWall), ...middle(putWall)];
  const nudge = tipAt === null ? 0
    : Array.from({ length: 41 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2).find((d) => {
        const y = tipAt * TIGHT + d;
        return y > 10 && y < TIGHT - 10 && busy.every((b) => Math.abs(b - y) >= 21);
      }) ?? 0;

  const stop = pick.market === view.id && list.some((b) => b.row.strike === pick.strike)
    ? { strike: pick.strike, column: counted.find((c) => c === pick.column) ?? counted[0] }
    : { strike: lit ?? callWall ?? list[0]?.row.strike, column: counted[0] };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>("[data-strike]");
    if (!cell) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen();
      return;
    }
    const r = list.findIndex((b) => b.row.strike === Number(cell.dataset.strike));
    const c = counted.findIndex((b) => b === cell.dataset.column);
    const to = { ArrowUp: [r - 1, c], ArrowDown: [r + 1, c], ArrowLeft: [r, c - 1], ArrowRight: [r, c + 1] }[e.key];
    if (!to) return;
    e.preventDefault();
    const next = list[to[0]] && counted[to[1]];
    if (next) e.currentTarget.querySelector<HTMLElement>(`[data-strike="${list[to[0]].row.strike}"][data-column="${next}"]`)?.focus();
  };

  const labels: ReactNode[] = [];
  const cells = list.map(({ row, top: y, height }) => {
    const calm = flip === null ? zone === "calm" : row.strike >= flip === calmAbove;
    const tag = row.strike === callWall ? "slow" : row.strike === putWall ? "speed" : undefined;
    const mid = y + height / 2;
    const clear = (other: number | null) => other === null || Math.abs(mid - other) * TIGHT > 19;
    const nearTag = !tag && list.some((b) => (b.row.strike === callWall || b.row.strike === putWall) && Math.abs(b.top + b.height / 2 - mid) * TIGHT < 20);
    if ((tag || (row.strike % every === 0 && !nearTag)) && clear(priceAt) && (tag || clear(tipShown ? tipAt + nudge / TIGHT : null)) && mid * TIGHT > 9 && mid * TIGHT < TIGHT - 9) {
      labels.push(<span key={row.strike} className="gf-strike num" data-tag={tag} data-agree={tag && agree[tag] ? true : undefined} style={{ top: at(mid), "--band": at(height) } as CSSProperties}>{formatLevel(row.strike)}</span>);
    } else if (tag && agree[tag]) {
      // The band carries on behind the price, even when its number has to give way.
      labels.push(<span key={row.strike} className="gf-strike" data-tag={tag} data-agree style={{ top: at(mid), "--band": at(height) } as CSSProperties} />);
    }
    return (
      <div key={row.strike} role="row" className="gf-row" data-tag={tag} data-lit={lit === row.strike || undefined} style={{ top: at(y), height: at(height) }}>
        {counted.map((c) => {
          const here = { market: view.id, strike: row.strike, column: c };
          const { gex } = row[c];
          return (
            <div
              key={c} role="gridcell" className="gf-cell"
              data-strike={row.strike} data-column={c}
              data-sign={gex < 0 ? "neg" : "pos"} data-heat={heatStep(gex, max)} data-zone={calm ? "calm" : "jumpy"}
              tabIndex={stop.strike === row.strike && stop.column === c ? 0 : -1}
              aria-label={`${formatLevel(row.strike)}, ${COLUMN_LABEL[c]}: ${formatCell(gex, unit.size)} ${unit.word}. ${explainCell(row[c], row.strike, max)}`}
              // Fingers are wider than one column, so a tap reads the whole row.
              onClick={(e) => onPick((e.nativeEvent as globalThis.PointerEvent).pointerType === "touch" ? { ...here, column: "total" } : here)}
              onFocus={() => { onHover(null); onPick(here); }}
              onPointerEnter={(e) => e.pointerType === "mouse" && onHover(here)}
            />
          );
        })}
      </div>
    );
  });
  return (
    <section className="gf-panel" aria-label={`${name} Heatmap`} style={{ "--n": counted.length } as CSSProperties}>
      <div className="gf-name">
        <button type="button" aria-pressed={charted} onClick={onSwap} aria-label={`Put ${name} on the Chart`}>{name}</button>
        <button type="button" onClick={onOpen} aria-label={`Open ${name} Up Close`}><ArrowsOutSimple size={15} weight="bold" aria-hidden /></button>
      </div>
      <div className="gf-cols" aria-hidden="true">
        {counted.length === 1 ? <span>{COLUMN_LABEL[counted[0]]}</span> : counted.map((c) => <span key={c}><i>1</i>{SHORT[c]}</span>)}
      </div>
      <div className="gf-body">
        <div className="gf-axis" aria-hidden="true">
          {labels}
          {tipShown && <span className="gf-strike gf-tipchip num" style={{ top: at(tipAt + nudge / TIGHT) }}>{formatLevel(flip as number)}</span>}
          {priceAt > 0 && priceAt < 1 && <span className="gf-strike gf-spot num" style={{ top: at(priceAt) }}>{formatLevel(spot)}</span>}
        </div>
        <div role="grid" aria-label={`${name}: pull at each price, by time left`} className="gf-map" onKeyDown={onKey}>
          {cells}
          {tipShown && <i className="gf-tip" style={{ top: at(tipAt) }} aria-hidden="true" />}
          {drawn.map((d, i) => {
            const top = place(d, scale);
            return top > 0 && top < 1 && <i key={i} className="gf-drawn" style={{ top: at(top) }} aria-hidden="true" />;
          })}
        </div>
      </div>
    </section>
  );
}

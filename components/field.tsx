"use client";

import { Fragment, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowsOutSimple, DotsSixVertical } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import type { Pick } from "./heat-panel";
import type { Range } from "@/lib/drawing";
import { bands, heatStep, labelStep, peak, place, sharedLevels } from "@/lib/field";
import { BUCKETS, COLUMN_LABEL, explainCell, formatCell, heatUnit, type MarketView } from "@/lib/heatmap";
import { formatLevel, formatPct, pctFrom } from "@/lib/levels";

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
  /** levels drawn on the chart, in percent */
  drawn: number[];
}

/**
 * Three heatmaps on the chart's own scale. Because every market is measured in
 * percent, one price line crosses all three, and levels that agree join up.
 */
export function Field({ markets, pick, active, twins, onPick, onHover, onOpen, y, drawn }: Props) {
  const { move, setMove, reach, expiryFilter } = useChain();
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
      setMove(drag.current.move - ((e.clientY - drag.current.y) / drag.current.height) * (y.hi - y.lo));
    },
    onPointerUp: () => { drag.current = null; },
    onPointerCancel: () => { drag.current = null; },
  };
  const onLineKey = (e: KeyboardEvent) => {
    const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key];
    const next = e.key === "Home" ? 0 : step === undefined ? null : move + step * reach.step;
    if (next === null) return;
    e.preventDefault();
    setMove(next);
  };

  /** Where a shared level sits between two markets: solid when they agree. */
  const bridge = (left: number | null, right: number) => (
    <svg className="gf-bridge" viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
      {(["speed", "slow"] as const).map((kind) => {
        const level = shared[kind];
        const b = panels[right].find(level.levels[right]);
        const from = left ?? 0;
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
    <div className="gf" data-lead onPointerLeave={() => onHover(null)}>
      {panels.map(({ m, list }, i) => (
        <Fragment key={m.id}>
          {bridge(i === 0 ? null : i - 1, i)}
          <Panel view={m} list={list} filter={expiryFilter} agree={{ slow: shared.slow.agree, speed: shared.speed.agree }} y={y} drawn={drawn} lit={active ? lit(m) : null} pick={pick} onPick={onPick} onHover={onHover} onOpen={() => onOpen(m.id)} />
        </Fragment>
      ))}
      <div className="gf-end" aria-hidden="true" />
      <div className="gf-price" style={{ top: at(priceTop) }} hidden={priceTop < 0 || priceTop > 1}>
        <span className="gf-grab" {...hold} />
        <button
          type="button" role="slider" className="gf-knob" {...hold} onKeyDown={onLineKey}
          aria-label="Move All Three Prices" aria-orientation="vertical"
          aria-valuemin={-reach.limit} aria-valuemax={reach.limit} aria-valuenow={move} aria-valuetext={`${formatPct(move)} from the real one`}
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
  lit: number | null;
  pick: Pick;
  onPick: (p: Pick) => void;
  onHover: (p: Pick | null) => void;
  onOpen: () => void;
}

function Panel({ view, list, filter, agree, y: scale, drawn, lit, pick, onPick, onHover, onOpen }: PanelProps) {
  const { profile, spot, base, name } = view;
  const { callWall, putWall } = profile;
  const counted = BUCKETS.filter((c) => filter === "all" || filter === c);
  const max = peak(view, counted);
  const priceAt = place(pctFrom(base, spot), scale);
  const every = labelStep(base, TIGHT / ((scale.hi - scale.lo) / 100) / base);
  const unit = heatUnit(max);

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
    const tag = row.strike === callWall ? "slow" : row.strike === putWall ? "speed" : undefined;
    const mid = y + height / 2;
    const nearTag = !tag && list.some((b) => (b.row.strike === callWall || b.row.strike === putWall) && Math.abs(b.top + b.height / 2 - mid) * TIGHT < 20);
    if ((tag || (row.strike % every === 0 && !nearTag)) && Math.abs(mid - priceAt) * TIGHT > 19 && mid * TIGHT > 9 && mid * TIGHT < TIGHT - 9) {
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
              data-sign={gex < 0 ? "neg" : "pos"} data-heat={heatStep(gex, max)}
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
      <button type="button" className="gf-name" onClick={onOpen} aria-label={`Open ${name} Up Close`}>
        {name} <ArrowsOutSimple size={14} weight="bold" aria-hidden />
      </button>
      <div className="gf-cols" aria-hidden="true">
        {counted.length === 1 ? <span>{COLUMN_LABEL[counted[0]]}</span> : counted.map((c) => <span key={c}><i>1</i>{SHORT[c]}</span>)}
      </div>
      <div className="gf-body">
        <div className="gf-axis" aria-hidden="true">
          {labels}
          {priceAt > 0 && priceAt < 1 && <span className="gf-strike gf-spot num" style={{ top: at(priceAt) }}>{formatLevel(spot)}</span>}
        </div>
        <div role="grid" aria-label={`${name}: pull at each price, by time left`} className="gf-map" onKeyDown={onKey}>
          {cells}
          {drawn.map((d, i) => {
            const top = place(d, scale);
            return top > 0 && top < 1 && <i key={i} className="gf-drawn" style={{ top: at(top) }} aria-hidden="true" />;
          })}
        </div>
      </div>
    </section>
  );
}

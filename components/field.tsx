"use client";

import { Fragment, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowsOutSimple, DotsSixVertical } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import type { Pick } from "./heat-panel";
import { bands, heatStep, peak, place, REACH, sharedLevels, type LevelKind, type SharedLevel } from "@/lib/field";
import { BUCKETS, COLUMN_LABEL, explainCell, formatCell, heatUnit, MOVE_LIMIT, type MarketView } from "@/lib/heatmap";
import { calmIsAbove, direction, formatLevel, formatPct, pctFrom, spread, zoneOf } from "@/lib/levels";

/** Height on wide screens. Phones use a shorter field through --h. */
const HEIGHT = 432;
/** Text has to clear its neighbours at the phone height too. */
const TIGHT = 368;
const SHORT = { "0dte": "D", weekly: "W", monthly: "M", quarterly: "Q" } as const;
const NAME: Record<LevelKind, string> = { slow: "Slow-Down", tip: "Tipping Point", speed: "Speed-Up" };
/** 4.4, 10, 129 */
const short = (n: number) => (n < 9.95 ? n.toFixed(1) : n.toFixed(0));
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
}

/**
 * Three heatmaps on one scale. Because every market is measured in percent,
 * one price line crosses all three, and levels that agree join into one band.
 */
export function Field({ markets, pick, active, twins, onPick, onHover, onOpen }: Props) {
  const { move, setMove, expiryFilter } = useChain();
  const shared = sharedLevels(markets);
  const drag = useRef<{ y: number; move: number; height: number } | null>(null);
  const lit = (m: MarketView) => (m.id === pick.market ? pick.strike : twins[m.id] ?? null);

  const panels = markets.map((m) => {
    const list = bands(m);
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
      const pct = drag.current.move - ((e.clientY - drag.current.y) / drag.current.height) * 2 * REACH;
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

  /** Where a shared level sits between two markets: solid when they agree. */
  const bridge = (left: number | null, right: number) => (
    <svg className="gf-bridge" viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
      {(["speed", "slow"] as const).map((kind) => {
        const level = shared[kind];
        const b = panels[right].find(level.levels[right]);
        const a = left === null ? b : panels[left].find(level.levels[left]);
        if (!a || !b || (left !== null && !level.agree)) return null;
        const [a1, a2, b1, b2] = [px(a.top), px(a.top + a.height), px(b.top), px(b.top + b.height)];
        return (
          <path key={kind} data-kind={kind} data-agree={level.agree || undefined}
            d={`M0 ${a1}C50 ${a1} 50 ${b1} 100 ${b1}V${b2}C50 ${b2} 50 ${a2} 0 ${a2}Z`} />
        );
      })}
      {active && left !== null && (() => {
        const a = panels[left].find(lit(markets[left]));
        const b = panels[right].find(lit(markets[right]));
        if (!a || !b) return null;
        const [y1, y2] = [px(a.top + a.height / 2), px(b.top + b.height / 2)];
        return <path className="gf-link" d={`M0 ${y1}C50 ${y1} 50 ${y2} 100 ${y2}`} />;
      })()}
    </svg>
  );

  return (
    <>
    <Key shared={shared} />
    <div className="gf" onPointerLeave={() => onHover(null)}>
      <Labels shared={shared} markets={markets} move={move} />
      {panels.map(({ m, list }, i) => (
        <Fragment key={m.id}>
          {bridge(i === 0 ? null : i - 1, i)}
          <Panel view={m} list={list} filter={expiryFilter} agree={{ slow: shared.slow.agree, speed: shared.speed.agree }} lit={active ? lit(m) : null} pick={pick} onPick={onPick} onHover={onHover} onOpen={() => onOpen(m.id)} />
        </Fragment>
      ))}
      <div className="gf-end" aria-hidden="true" />
      <div className="gf-price" style={{ top: at(place(move)) }}>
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
    </>
  );
}

/** The same three names above the field, where there is no room beside it. */
function Key({ shared }: { shared: Record<LevelKind, SharedLevel> }) {
  return (
    <ul className="gf-key">
      {(["slow", "tip", "speed"] as const).map((kind) => {
        const { pct } = shared[kind];
        return (
          <li key={kind} data-kind={kind}>
            <b>{NAME[kind]}</b>
            <span className="num">{pct === null ? "None Near" : <>{arrow(pct)} {formatPct(pct)}</>}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** What each line means, beside the field on wide screens. */
function Labels({ shared, markets, move }: { shared: Record<LevelKind, SharedLevel>; markets: MarketView[]; move: number }) {
  const first = markets[0];
  const items = (["slow", "tip", "speed"] as const).flatMap((kind) => {
    const level = shared[kind].levels[0];
    if (level === null || Math.abs(pctFrom(first.base, level)) > REACH) return [];
    return [{ kind, y: px(place(pctFrom(first.base, level))), pct: shared[kind].pct }];
  });
  const rows = [...items, { kind: "price" as const, y: px(place(move)), pct: move }];
  const ys = spread(rows.map((r) => r.y), 46, 22, HEIGHT - 22);
  return (
    <div className="gf-labels">
      {rows.map((r, i) => (
        <div key={r.kind} data-kind={r.kind} style={{ top: ys[i] }}>
          <b>{r.kind === "price" ? "Price Now" : NAME[r.kind]}</b>
          <span className="num">
            {r.kind === "price" ? (move === 0 ? "Drag to Move" : `${formatPct(move)} Today`) : <>{arrow(r.pct ?? 0)} About {formatPct(r.pct ?? 0)}</>}
          </span>
        </div>
      ))}
    </div>
  );
}

const arrow = (pct: number) => ({ up: "▲", down: "▼", level: "" })[direction(pct)];

interface PanelProps {
  view: MarketView;
  list: ReturnType<typeof bands>;
  filter: string;
  agree: { slow: boolean; speed: boolean };
  lit: number | null;
  pick: Pick;
  onPick: (p: Pick) => void;
  onHover: (p: Pick | null) => void;
  onOpen: () => void;
}

function Panel({ view, list, filter, agree, lit, pick, onPick, onHover, onOpen }: PanelProps) {
  const { profile, spot, base, name } = view;
  const { flip, callWall, putWall } = profile;
  const counted = BUCKETS.filter((c) => filter === "all" || filter === c);
  const max = peak(view, counted);
  const calmAbove = calmIsAbove(profile);
  const zone = zoneOf(profile);
  const priceAt = place(pctFrom(base, spot));
  const tipAt = flip === null ? null : place(pctFrom(base, flip));
  const tipShown = tipAt !== null && tipAt > 0.02 && tipAt < 0.98;
  const every = view.base >= 1000 ? 100 : 10;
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
  /** How strong each marked level is right now, at the right edge of its row. */
  const pills = ([["slow", callWall], ["speed", putWall]] as const).flatMap(([kind, strike]) => {
    const b = list.find((x) => x.row.strike === strike);
    const gex = b?.row.total.gex ?? 0;
    if (!b || gex === 0 || gex > 0 !== (kind === "slow")) return [];
    const mid = (b.top + b.height / 2) * HEIGHT;
    const line = priceAt * HEIGHT;
    // Sit just off the price line instead of under it.
    const y = Math.abs(mid - line) < 15 ? line + (mid > line ? 15 : -15) : mid;
    const { size, word } = heatUnit(Math.abs(gex));
    return [<span key={kind} className="gf-pill num" data-sign={gex < 0 ? "neg" : "pos"} style={{ top: at(y / HEIGHT) }} aria-hidden="true">${short(Math.abs(gex) / size)}{word[0].toUpperCase()}</span>];
  });

  return (
    <section className="gf-panel" aria-label={`${name} Heatmap`} style={{ "--n": counted.length } as CSSProperties}>
      <button type="button" className="gf-name" onClick={onOpen} aria-label={`Open ${name} Up Close`}>
        <span>{name}</span>
        <ArrowsOutSimple size={15} weight="bold" aria-hidden />
      </button>
      <div className="gf-cols" aria-hidden="true">
        {counted.length === 1 ? <span>{COLUMN_LABEL[counted[0]]}</span> : counted.map((c) => <span key={c}><i>1</i>{SHORT[c]}</span>)}
      </div>
      <div className="gf-body">
        <div className="gf-axis" aria-hidden="true">
          {labels}
          {tipShown && <span className="gf-strike gf-tipchip num" style={{ top: at(tipAt + nudge / TIGHT) }}>{formatLevel(flip as number)}</span>}
          <span className="gf-strike gf-spot num" style={{ top: at(priceAt) }}>{formatLevel(spot)}</span>
        </div>
        <div role="grid" aria-label={`${name}: pull at each price, by time left`} className="gf-map" onKeyDown={onKey}>
          {cells}
          {tipShown && <i className="gf-tip" style={{ top: at(tipAt) }} aria-hidden="true" />}
          {pills}
        </div>
      </div>
    </section>
  );
}

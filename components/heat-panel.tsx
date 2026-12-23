"use client";

import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowsOutSimple, DotsSixVertical, Star } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import { Pct } from "./pct";
import {
  COLUMN_LABEL, COLUMNS, formatCell, gridItems, heatLevel, heatUnit, MOVE_LIMIT, strongest, visibleRows,
  type Column, type MarketView,
} from "@/lib/heatmap";
import { calmIsAbove, formatLevel, formatPct, zoneOf } from "@/lib/levels";

export interface Pick {
  market: string;
  strike: number;
  column: Column;
}

const ROW = 28;
const LINE = 24;

interface Props {
  view: MarketView;
  rows: number;
  step?: number;
  /** the cell being explained, in any market */
  pick: Pick | null;
  /** this market's row at the same distance as the picked one */
  twin: number | null;
  onPick: (p: Pick) => void;
  onHover: (p: Pick | null) => void;
  onOpen?: () => void;
  /** a single large panel, which always has every column */
  large?: boolean;
}

export function HeatPanel({ view, rows: count, step, pick, twin, onPick, onHover, onOpen, large }: Props) {
  const { expiryFilter, move, setMove } = useChain();
  const panel = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; move: number; moved: boolean } | null>(null);
  const { profile, spot, base, name } = view;
  const { flip, callWall, putWall } = profile;
  const zone = zoneOf(profile);
  const rows = visibleRows(view, count, step);
  const top = strongest(view);
  const max = Math.abs(top?.total.gex ?? 0);
  const { size: unit, word } = heatUnit(max);
  const items = gridItems(rows, spot, flip);
  const calmAbove = calmIsAbove(profile);
  const counted = (c: Column) => c === "total" || expiryFilter === "all" || expiryFilter === c;

  const mine = pick?.market === view.id ? pick : null;
  // One Tab stop per panel: the picked cell, or the strongest total.
  const stop = mine && rows.some((r) => r.strike === mine.strike)
    ? mine
    : { strike: rows.find((r) => r.strike === top?.strike)?.strike ?? rows[0]?.strike, column: "total" as Column };

  const isCompact = () => getComputedStyle(panel.current!).getPropertyValue("--compact").trim() === "1";

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>("[data-strike]");
    if (!cell) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen?.();
      return;
    }
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-strike]")].filter((el) => el.offsetParent !== null);
    const wide = new Set(all.map((el) => el.dataset.column)).size;
    const at = all.indexOf(cell);
    const col = at % wide;
    const next: Record<string, number> = {
      ArrowUp: at - wide,
      ArrowDown: at + wide,
      ArrowLeft: col > 0 ? at - 1 : at,
      ArrowRight: col < wide - 1 ? at + 1 : at,
      Home: at - col,
      End: at - col + wide - 1,
    };
    if (!(e.key in next)) return;
    e.preventDefault();
    all[next[e.key]]?.focus();
  };

  /** On small screens a tap opens the panel, starting on the tapped price. */
  const openAt = (x: number, y: number) => {
    const cell = document.elementsFromPoint(x, y).find((el) => (el as HTMLElement).dataset?.strike) as HTMLElement | undefined;
    onOpen?.();
    if (cell) onPick({ market: view.id, strike: Number(cell.dataset.strike), column: "total" });
  };

  // The Price Now bar can be dragged. One row of travel is one strike.
  const rowPct = rows.length > 1 ? ((rows[0].strike - rows[rows.length - 1].strike) / (rows.length - 1) / base) * 100 : 1;
  const bar = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { y: e.clientY, move, moved: false };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (!d) return;
      const dy = e.clientY - d.y;
      if (Math.abs(dy) > 3) d.moved = true;
      if (d.moved) setMove(Math.max(-MOVE_LIMIT, Math.min(MOVE_LIMIT, d.move - (dy / ROW) * rowPct)));
    },
    onPointerUp: () => {
      const tapped = drag.current && !drag.current.moved;
      drag.current = null;
      if (tapped && isCompact()) onOpen?.();
    },
    onPointerCancel: () => {
      drag.current = null;
    },
  };

  let y = 0;
  // The two lines come first in the page and are only placed by position, so
  // the price bar never moves in the document while it is being dragged.
  const lines: Record<"price" | "tip", ReactNode> = { price: null, tip: null };
  const cells: ReactNode[] = [];
  for (const item of items) {
    const at = y;
    y += item.kind === "strike" ? ROW : LINE;
    if (item.kind === "price") {
      lines.price = (
        <div key="price" role="row" className="hm-line hm-price" style={{ top: at }} {...bar}>
          <div role="gridcell" aria-colspan={COLUMNS.length + 1}>
            <DotsSixVertical size={15} weight="bold" aria-hidden />
            <span>Price<em> Now</em></span>
            {move !== 0 && <i className="num">{formatPct(move)}</i>}
            <b className="num">{formatLevel(spot)}</b>
          </div>
        </div>
      );
      continue;
    }
    if (item.kind === "tip") {
      lines.tip = (
        <div key="tip" role="row" className="hm-line hm-tip" style={{ top: at }}>
          <div role="gridcell" aria-colspan={COLUMNS.length + 1}>
            <span>Tip<em>ping Point</em></span>
            {item.where === "above" && <i>↑<em> Higher Up</em></i>}
            {item.where === "below" && <i>↓<em> Lower Down</em></i>}
            <b className="num">{flip === null ? "None" : formatLevel(flip)}</b>
          </div>
        </div>
      );
      continue;
    }
    const { row } = item;
    const calm = flip === null ? zone === "calm" : row.strike >= flip === calmAbove;
    const tag = row.strike === callWall ? "slow" : row.strike === putWall ? "speed" : undefined;
    const lit = mine?.strike === row.strike || twin === row.strike;
    cells.push(
      <div key={row.strike} role="row" className="hm-row" style={{ top: at }} data-lit={lit || undefined}>
        <div role="rowheader" className="hm-strike num" data-zone={calm ? "calm" : "jumpy"} data-tag={tag}>
          {formatLevel(row.strike)}
        </div>
        {COLUMNS.map((c) => {
          const { gex } = row[c];
          const star = c === "total" && row.strike === top?.strike;
          const here = { market: view.id, strike: row.strike, column: c };
          return (
            <div
              key={c}
              role="gridcell"
              className="hm-cell num"
              data-strike={row.strike}
              data-column={c}
              data-sign={gex < 0 ? "neg" : "pos"}
              data-heat={heatLevel(gex, max)}
              data-off={!counted(c) || undefined}
              data-picked={(mine?.strike === row.strike && mine.column === c) || undefined}
              tabIndex={stop.strike === row.strike && stop.column === c ? 0 : -1}
              aria-label={`${formatLevel(row.strike)}, ${COLUMN_LABEL[c]}: ${formatCell(gex, unit)}, ${gex < 0 ? "speeds up" : "slows"} moves${star ? ", strongest level" : ""}`}
              onClick={() => onPick(here)}
              onFocus={() => onPick(here)}
              onPointerEnter={(e) => e.pointerType === "mouse" && onHover(here)}
            >
              {star && <Star size={11} weight="fill" aria-hidden />}
              {formatCell(gex, unit)}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <section className="hm" ref={panel} data-large={large || undefined} aria-label={`${name} Heatmap`}>
      <header className="hm-head">
        <h3>{name}</h3>
        <p className="num">{formatLevel(spot)}</p>
        <span className="hm-badge" data-zone={zone}>{zone === "calm" ? "Calm" : "Jumpy"}</span>
        {large && <span className="hm-unit">Pull in $ {word[0].toUpperCase() + word.slice(1)}</span>}
        {onOpen && (
          <button
            type="button"
            className="hm-open"
            onClick={(e) => (isCompact() && e.detail > 0 ? openAt(e.clientX, e.clientY) : onOpen())}
            aria-label={`Open ${name} Up Close`}
          >
            <ArrowsOutSimple size={17} weight="bold" aria-hidden />
          </button>
        )}
      </header>
      {rows.length === 0 ? (
        <p className="p-6 text-center text-ink-dim">No contracts to show.</p>
      ) : (
        <div role="grid" aria-label={`${name}: pull at each price, by time left`} className="hm-grid" onKeyDown={onKey} onPointerLeave={() => onHover(null)}>
          <div role="row" className="hm-cols">
            <span role="columnheader">Price</span>
            {COLUMNS.map((c) => (
              <span key={c} role="columnheader" data-column={c} data-off={!counted(c) || undefined}>
                {COLUMN_LABEL[c].replace("Quarter", "Qtr").replace("Month", "Mo").replace("Week", "Wk")}
              </span>
            ))}
          </div>
          <div role="rowgroup" className="hm-body" style={{ height: y }}>{lines.price}{lines.tip}{cells}</div>
        </div>
      )}
      <dl className="hm-tags">
        <Tag name="Slow-Down" kind="slow" spot={spot} level={callWall} />
        <Tag name="Tipping Point" kind="tip" spot={spot} level={flip} />
        <Tag name="Speed-Up" kind="speed" spot={spot} level={putWall} />
      </dl>
    </section>
  );
}

function Tag({ name, kind, spot, level }: { name: string; kind: "slow" | "tip" | "speed"; spot: number; level: number | null }) {
  return (
    <div data-tag={kind}>
      <dt>{name}</dt>
      <dd>
        {level === null ? "None" : (
          <>
            <b className="num">{formatLevel(level)}</b>
            <Pct price={spot} level={level} color={kind === "slow" ? "var(--pos-text)" : kind === "speed" ? "var(--neg-text)" : "var(--s-ink)"} />
          </>
        )}
      </dd>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowUUpLeft, Hand, LineSegment, Minus, MinusCircle, PencilSimple, PlusCircle, Rectangle, Trash, X } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import { AHEAD, candleTime, HISTORY, DAY, timeMarks } from "@/lib/candles";
import { TICKERS } from "@/lib/chain";
import { keepInside, shift, snap, worthKeeping, zoomRange, type Drawing, type Point, type Range, type Tool } from "@/lib/drawing";
import { bands, place, REACH } from "@/lib/field";
import { formatDollars } from "@/lib/gex";
import { movePrice, type MarketView } from "@/lib/heatmap";
import { direction, formatLevel, formatPct, niceTicks, pctFrom, spread } from "@/lib/levels";

const AXIS_X = 24;
const AXIS_Y = 54;
/** how far left and right the chart can be moved, in candles */
const ENDS = [-4, HISTORY + AHEAD + 8] as const;
const TOOLS: [Tool, string, typeof Hand][] = [
  ["move", "Move", Hand],
  ["line", "Line", LineSegment],
  ["level", "Level", Minus],
  ["box", "Box", Rectangle],
  ["pen", "Draw", PencilSimple],
];
const arrow = (pct: number) => ({ up: "▲ ", down: "▼ ", level: "" })[direction(pct)];
const near = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Where the S&P 500 ended the day before. */
const CLOSE = TICKERS.SPX.spot / (1 + TICKERS.SPX.day / 100);
/** The highest and lowest candle so far, for their labels. */
const ends = [
  { name: "High", up: true, i: DAY.reduce((b, c, i) => (c.high > DAY[b].high ? i : b), 0) },
  { name: "Low", up: false, i: DAY.reduce((b, c, i) => (c.low < DAY[b].low ? i : b), 0) },
].map((e) => ({ ...e, price: TICKERS.SPX.spot * (1 + (e.up ? DAY[e.i].high : DAY[e.i].low) / 100) }));

interface Props {
  view: MarketView;
  /** the part of the percent scale in view, shared with the boards */
  y: Range;
  setY: (y: Range | null) => void;
  drawings: Drawing[];
  /** pass false for the later steps of one drag, so Undo takes it back whole */
  setDrawings: (d: Drawing[], step?: boolean) => void;
  /** null when there is nothing to take back */
  onUndo: (() => void) | null;
  /** the strike being pointed at, here or on the board */
  lit: number | null;
  onHover: (strike: number | null) => void;
  onPick: (strike: number) => void;
}

type Drag =
  | { kind: "pan"; x: number; y: number; from: Range; fromY: Range; touch: boolean; moved: boolean }
  | { kind: "draft" }
  | { kind: "price"; y: number; move: number }
  | { kind: "shape"; x: number; y: number; at: Point; shape: Drawing; point: number | null; moved: boolean };

/** Candles with the gamma levels drawn through them, and tools to mark them up. */
export function PriceChart({ view, y, setY, drawings, setDrawings, onUndo, lit, onHover, onPick }: Props) {
  const { move, setMove, candles, playing } = useChain();
  const box = useRef<HTMLDivElement>(null);
  const [{ w, h }, setSize] = useState({ w: 540, h: 456 });
  const [tool, setTool] = useState<Tool>("move");
  const [x, setX] = useState<Range | null>(null);
  const [draft, setDraft] = useState<Drawing | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [cross, setCross] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<Drag | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const seen = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  useEffect(() => { if (playing) setX(null); }, [playing]);

  const plotW = Math.max(40, w - AXIS_Y);
  const plotH = Math.max(40, h - AXIS_X);
  const home: Range = { lo: -1, hi: HISTORY + (plotW < 400 ? 12 : AHEAD) };
  const xs = x ?? home;

  const px = (i: number) => ((i - xs.lo) / (xs.hi - xs.lo)) * plotW;
  const py = (pct: number) => place(pct, y) * plotH;
  const atX = (p: number) => xs.lo + (p / plotW) * (xs.hi - xs.lo);
  const atY = (p: number) => y.hi - (p / plotH) * (y.hi - y.lo);
  const toPx = (p: Point): [number, number] => [px(p.x), py(p.y)];
  const pct = (level: number) => pctFrom(view.base, level);
  const priceAt = (p: number) => movePrice(view.base, p);

  const { callWall, putWall } = view.profile;
  const rows = bands(view, y);
  const rowOf = (strike: number | null) => rows.find((b) => b.row.strike === strike);
  const marks = [callWall, putWall].map((l) => (l === null ? null : pct(l)));
  const nearestStrike = (at: number) => view.heat.reduce((best, r) => (Math.abs(pct(r.strike) - at) < Math.abs(pct(best) - at) ? r.strike : best), view.heat[0].strike);

  const zoom = (factor: number, around = { x: plotW * 0.6, y: plotH / 2 }) => {
    setX(keepInside(zoomRange(xs, atX(around.x), factor, 10, ENDS[1] - ENDS[0]), ...ENDS));
    setY(keepInside(zoomRange(y, atY(around.y), factor, 0.4, 2 * REACH), -REACH, REACH));
  };
  const pan = (from: Range, fromY: Range | null, dx: number, dy: number) => {
    const slide = (dx / plotW) * (from.hi - from.lo);
    setX(keepInside({ lo: from.lo - slide, hi: from.hi - slide }, ...ENDS));
    if (!fromY) return;
    const lift = (dy / plotH) * (fromY.hi - fromY.lo);
    setY(keepInside({ lo: fromY.lo + lift, hi: fromY.hi + lift }, -REACH, REACH));
  };
  const reset = () => { setX(null); setY(null); };

  // New candles stay in view when the chart is zoomed or moved.
  const last = candles.length;
  const before = useRef(last);
  useEffect(() => {
    if (last !== before.current && last > HISTORY) {
      setX((r) => (r && (last + 2 > r.hi || last - 2 < r.lo) ? keepInside({ lo: last + 3 - (r.hi - r.lo), hi: last + 3 }, ...ENDS) : r));
    }
    before.current = last;
  }, [last]);

  const takeBack = () => {
    setChosen(null);
    onUndo?.();
  };

  // Pinching a trackpad zooms and a sideways swipe pans. Plain scrolling still scrolls the page.
  const live = useRef({ zoom, pan, xs, tool, takeBack, canUndo: onUndo !== null });
  live.current = { zoom, pan, xs, tool, takeBack, canUndo: onUndo !== null };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const { left, top } = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        live.current.zoom(Math.exp(near(e.deltaY, -40, 40) * 0.008), { x: e.clientX - left, y: e.clientY - top });
      } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
        live.current.pan(live.current.xs, null, -e.deltaX, 0);
      }
    };
    // Browsers ignore touch-action inside an SVG, so a finger on the price or a
    // drawing has to claim the touch here, or the page would scroll instead.
    const onTouch = (e: TouchEvent) => {
      const on = e.target as Element;
      if (on.closest("button")) return;
      if (live.current.tool !== "move" || on.closest("[data-shape], [data-price]")) e.preventDefault();
    };
    const onUndoKey = (e: globalThis.KeyboardEvent) => {
      const typing = (e.target as Element).closest?.("input:not([type=radio]), textarea, dialog");
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== "z" || typing || !live.current.canUndo) return;
      e.preventDefault();
      live.current.takeBack();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchstart", onTouch, { passive: false });
    window.addEventListener("keydown", onUndoKey);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouch);
      window.removeEventListener("keydown", onUndoKey);
    };
  }, []);

  const spot = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: near(e.clientX - r.left, 0, plotW), y: near(e.clientY - r.top, 0, plotH) };
  };
  const point = (at: { x: number; y: number }, sticky = true): Point => {
    const v = atY(at.y);
    return { x: atX(at.x), y: sticky ? snap(v, [...marks, move], (7 / plotH) * (y.hi - y.lo)) : v };
  };
  const save = (shape: Drawing, step: boolean) => setDrawings(drawings.map((d) => (d.id === shape.id ? shape : d)), step);

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const at = spot(e);
    fingers.current.set(e.pointerId, at);
    if (fingers.current.size === 2) {
      drag.current = null;
      setDraft(null);
      return;
    }
    const hit = (e.target as Element).closest<SVGElement>("[data-shape], [data-price]");
    box.current?.setPointerCapture(e.pointerId);
    if (tool !== "move") {
      const p = point(at, tool !== "pen");
      drag.current = { kind: "draft" };
      setDraft({ id: `d${Date.now().toString(36)}`, tool, points: tool === "level" || tool === "pen" ? [p] : [p, p] });
      setChosen(null);
    } else if (hit?.dataset.price !== undefined) {
      drag.current = { kind: "price", y: at.y, move };
    } else if (hit) {
      const shape = drawings.find((d) => d.id === hit.dataset.shape);
      if (!shape) return;
      setChosen(shape.id);
      drag.current = { kind: "shape", ...at, at: point(at, false), shape, point: hit.dataset.point === undefined ? null : Number(hit.dataset.point), moved: false };
    } else {
      drag.current = { kind: "pan", ...at, from: xs, fromY: y, touch: e.pointerType === "touch", moved: false };
    }
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const at = spot(e);
    const others = fingers.current;
    if (others.has(e.pointerId)) {
      if (others.size === 2) {
        const [a, b] = [...others.values()];
        const before = Math.hypot(a.x - b.x, a.y - b.y);
        others.set(e.pointerId, at);
        const [c, d] = [...others.values()];
        const after = Math.hypot(c.x - d.x, c.y - d.y);
        if (before > 10 && after > 10) zoom(before / after, { x: (c.x + d.x) / 2, y: (c.y + d.y) / 2 });
        return;
      }
      others.set(e.pointerId, at);
    }
    const now = drag.current;
    if (e.pointerType === "mouse" || now) {
      if (now?.kind === "pan" || now?.kind === "price") setCross(null);
      else setCross(at);
    }
    if (!now) {
      if (e.pointerType === "mouse") onHover(nearestStrike(atY(at.y)));
    } else if (now.kind === "price") {
      setMove(now.move - ((at.y - now.y) / plotH) * (y.hi - y.lo));
    } else if (now.kind === "pan") {
      const [dx, dy] = [at.x - now.x, at.y - now.y];
      if (!now.moved && Math.hypot(dx, dy) < 4) return;
      now.moved = true;
      pan(now.from, now.touch ? null : now.fromY, dx, dy);
    } else if (now.kind === "draft") {
      setDraft((d) => {
        if (!d) return d;
        const p = point(at, d.tool !== "pen");
        if (d.tool === "level") return { ...d, points: [p] };
        if (d.tool === "pen") return { ...d, points: [...d.points, p] };
        return { ...d, points: [d.points[0], p] };
      });
    } else {
      if (!now.moved && Math.hypot(at.x - now.x, at.y - now.y) < 3) return;
      const first = !now.moved;
      now.moved = true;
      const { shape, point: which } = now;
      const to = point(at, false);
      const points = which === null
        ? shift(shape.points, to.x - now.at.x, to.y - now.at.y)
        : shape.points.map((p, i) => (i === which ? point(at) : p));
      save({ ...shape, points: shape.tool === "level" ? [{ ...points[0], y: point(at).y }] : points }, first);
    }
  };

  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    fingers.current.delete(e.pointerId);
    const now = drag.current;
    drag.current = null;
    if (now?.kind === "pan" && !now.moved && e.type === "pointerup") {
      setChosen(null);
      onPick(nearestStrike(atY(now.y)));
    }
    if (now?.kind === "draft" && draft) {
      if (e.type === "pointerup" && worthKeeping(draft, toPx)) {
        setDrawings([...drawings, draft]);
        if (draft.tool !== "pen") {
          setChosen(draft.id);
          setTool("move");
        }
      }
      setDraft(null);
    }
    if (e.pointerType !== "mouse") setCross(null);
  };

  const remove = (id: string) => {
    setDrawings(drawings.filter((d) => d.id !== id));
    setChosen(null);
    box.current?.focus({ preventScroll: true });
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const shape = drawings.find((d) => d.id === chosen);
    const step = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (step && shape) save({ ...shape, points: shift(shape.points, step[0], step[1] * 0.02) }, !e.repeat);
    else if (step) pan(xs, y, -step[0] * 30, step[1] * 24);
    else if (e.key === "+" || e.key === "=") zoom(0.8);
    else if (e.key === "-") zoom(1.25);
    else if (e.key === "0") reset();
    else if (e.key === "Enter" && tool === "level") {
      const d: Drawing = { id: `d${Date.now().toString(36)}`, tool: "level", points: [{ x: HISTORY, y: move }] };
      setDrawings([...drawings, d]);
      setChosen(d.id);
      setTool("move");
    } else if ((e.key === "Delete" || e.key === "Backspace") && shape) remove(shape.id);
    else if (e.key === "Escape") { setTool("move"); setChosen(null); }
    else return;
    e.preventDefault();
  };

  /* ---------- What to draw ---------- */
  const body = Math.max(2, (plotW / (xs.hi - xs.lo)) * 0.66);
  const ticks = niceTicks(priceAt(y.lo), priceAt(y.hi), plotH / 58);
  const priceY = py(move);
  /** from yesterday's close */
  const today = ((1 + TICKERS.SPX.day / 100) * (1 + move / 100) - 1) * 100;
  const total = Math.max(...rows.map((b) => Math.abs(b.row.total.gex)), 1);
  const barRoom = Math.min(96, plotW * 0.24);

  const named = [
    { kind: "slow", name: "Call Wall", strike: callWall },
    { kind: "speed", name: "Put Wall", strike: putWall },
  ].flatMap((l) => (l.strike === null || py(pct(l.strike)) < 6 || py(pct(l.strike)) > plotH - 6 ? [] : [{ ...l, strike: l.strike, y: py(pct(l.strike)) }]));
  // The higher level has its name above its band and the lower one below, so names never swap sides.
  const NAME_W = 112;
  const half = (rows[1]?.height ?? 0) * plotH * 0.5;
  const nameY = spread(named.map((l) => (named.some((o) => o.y > l.y) || (named.length === 1 && l.y > 40) ? l.y - half - 9 : l.y + half + 11)), 19, 12, plotH - 12);

  // Each name takes the side where it covers fewer candles. It goes by the whole day, so it holds still in a replay.
  const nameX = nameY.map((ny) => {
    const covers = (right: number) => DAY.filter((c, i) => {
      const cx = px(i + 0.5);
      return cx > right - NAME_W && cx < right && py(c.high) < ny + 9 && py(c.low) > ny - 9;
    }).length;
    const [left, right] = [NAME_W + 9, plotW - barRoom - 8];
    return covers(left) < covers(right) ? left : right;
  });

  const closeY = py(pct(CLOSE));

  const at = cross && !drag.current ? { i: Math.floor(atX(cross.x)), pct: atY(cross.y) } : null;
  const read = candles[at ? near(at.i, 0, candles.length - 1) : candles.length - 1];
  const readAt = at ? near(at.i, 0, candles.length - 1) : candles.length - 1;
  const change = read.close - read.open;
  const picked = drawings.find((d) => d.id === chosen);
  const litY = lit === null ? null : py(pct(lit));

  // The marked levels keep their numbers on the axis unless the price is there.
  const onAxis = named.filter((l) => Math.abs(l.y - priceY) > 20);

  /** The key rows, running on into the boards. */
  const marked = (width: number) => ([["slow", callWall], ["speed", putWall]] as const).map(([kind, strike]) => {
    const b = rowOf(strike);
    return b && <rect key={kind} className="pc-band" data-kind={kind} y={b.top * plotH} width={width} height={b.height * plotH} />;
  });

  // Drawing labels take the first free spot, so they never sit on a level's name.
  const used: [number, number, number, number][] = named.map((_, i) => [nameX[i] - NAME_W, nameY[i] - 10, nameX[i], nameY[i] + 10]);
  const settle = (text: string, spots: [number, number][]) => {
    const wide = text.length * 7.6;
    const free = spots.find(([x, y]) => x - wide > 0 && x < plotW && y > 14 && y < plotH - 4 &&
      used.every(([l, t, r, b]) => x < l || x - wide > r || y + 4 < t || y - 12 > b));
    const [x, y] = free ?? [near(spots[0][0], wide, plotW - 4), near(spots[0][1], 14, plotH - 4)];
    used.push([x - wide, y - 12, x, y + 4]);
    return { x, y, text };
  };
  const shapeLabel = (d: Drawing): { x: number; y: number; text: string } | null => {
    const [a, b] = [toPx(d.points[0]), toPx(d.points[d.points.length - 1])];
    if (d.tool === "level") {
      const gap = pctFrom(view.spot, priceAt(d.points[0].y));
      const right = plotW - 8;
      return settle(`${formatLevel(priceAt(d.points[0].y))}  ${arrow(gap)}${formatPct(gap)}`, [[right, a[1] - 7], [right, a[1] + 17], [right - 130, a[1] - 7], [right - 130, a[1] + 17]]);
    }
    if (d.tool === "pen") return null;
    const size = pctFrom(priceAt(d.points[0].y), priceAt(d.points[1].y));
    const text = `${arrow(size)}${formatPct(size)}`;
    if (d.tool === "line") return settle(text, [[b[0] + 6, b[1] - 9], [b[0] + 6, b[1] + 19], [b[0] + 66, b[1] + 4], [a[0] + 6, a[1] + 19], [a[0] + 6, a[1] - 9]]);
    const [side, over, under] = [Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    return settle(text, [[side, over - 7], [side, under + 17], [side + 66, (over + under) / 2 + 4], [side - 6, over + 17]]);
  };
  const drawShape = (d: Drawing): ReactNode => {
    const p = d.points.map(toPx);
    const on = d.id === chosen;
    const label = shapeLabel(d);
    const path = d.tool === "level" ? `M0 ${p[0][1]}H${plotW}` : `M${p.map((q) => q.map((n) => n.toFixed(1)).join(" ")).join("L")}`;
    return (
      <g key={d.id} className="pc-shape" data-on={on || undefined} data-tool={d.tool}>
        {d.tool === "box" ? (
          <rect data-shape={d.id} x={Math.min(p[0][0], p[1][0])} y={Math.min(p[0][1], p[1][1])} width={Math.abs(p[0][0] - p[1][0])} height={Math.abs(p[0][1] - p[1][1])} rx={4} />
        ) : (
          <>
            <path className="pc-hit" data-shape={d.id} d={path} />
            <path className="pc-ink" d={path} />
          </>
        )}
        {label && <text x={label.x} y={label.y} textAnchor="end">{label.text}</text>}
        {on && d.tool !== "pen" && p.map(([cx, cy], i) => (
          <g key={i}>
            <circle className="pc-hit" data-shape={d.id} data-point={i} cx={d.tool === "level" ? plotW / 2 : cx} cy={cy} r={15} />
            <circle className="pc-dot" cx={d.tool === "level" ? plotW / 2 : cx} cy={cy} r={5} />
          </g>
        ))}
      </g>
    );
  };
  const bin = picked && (() => {
    const [bx, by] = toPx(picked.points[0]);
    return { left: near((picked.tool === "level" ? plotW / 2 : bx) - 38, 4, plotW - 36), top: near(by - 36, 4, plotH - 36) };
  })();

  return (
    <section className="pc" data-playing={playing || undefined} aria-label={`${view.name} Price Chart`}>
      <div className="pc-head">
        <h2>{view.name}</h2>
        <b className="num">{formatLevel(view.spot)}</b>
        <span className="num pc-move" data-dir={direction(today)}>{arrow(today)}{formatPct(today)}</span>
        {candles.length <= HISTORY && <span className="num pc-time">{candleTime(candles.length)}</span>}
        <div className="pc-zoom">
          <button type="button" onClick={() => zoom(1.25)} aria-label="Zoom Out"><MinusCircle size={20} aria-hidden /></button>
          <button type="button" onClick={() => zoom(0.8)} aria-label="Zoom In"><PlusCircle size={20} aria-hidden /></button>
          <button type="button" onClick={reset} disabled={x === null}>Fit</button>
        </div>
      </div>
      <p className="pc-info num" data-tool={at ? undefined : tool}>
        {at ? (
          <><b>{readAt < HISTORY ? candleTime(readAt) : "Your Move"}</b> Open {formatLevel(priceAt(read.open))} <i>High {formatLevel(priceAt(read.high))}</i> <i>Low {formatLevel(priceAt(read.low))}</i> Close {formatLevel(priceAt(read.close))} {arrow(change)}{formatPct(change)}</>
        ) : tool !== "move" ? { line: "Drag to draw a line.", level: "Tap a price. It crosses all three boards.", box: "Drag to mark an area.", pen: "Draw freely on the chart." }[tool]
          : "Drag to move around, or pick a tool and draw."}
      </p>
      <div className="pc-rail" role="toolbar" aria-label="Drawing Tools">
        {TOOLS.map(([id, name, Icon]) => (
          <button key={id} type="button" aria-pressed={tool === id} onClick={() => setTool(id)}><Icon size={19} weight={tool === id ? "bold" : "regular"} aria-hidden />{name}</button>
        ))}
        <button type="button" disabled={onUndo === null} onClick={takeBack}><ArrowUUpLeft size={19} aria-hidden />Undo</button>
        <button type="button" disabled={drawings.length === 0} onClick={() => { setDrawings([]); setChosen(null); }}><Trash size={19} aria-hidden />Clear</button>
      </div>
      <div
        ref={box} className="pc-plot" data-tool={tool} tabIndex={0} role="group"
        aria-label={`${view.name} prices, now ${formatLevel(view.spot)}. Arrow keys move the chart, plus and minus zoom, 0 fits it. With the Level tool, Enter adds a level.`}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey}
        onPointerLeave={() => { if (!drag.current) { setCross(null); onHover(null); } }}
      >
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
          {marked(w)}
          <defs><clipPath id="pc-clip"><rect width={plotW} height={plotH} rx={10} /></clipPath></defs>
          <g clipPath="url(#pc-clip)">
            <rect width={plotW} height={plotH} fill="var(--s-bg)" />
            {timeMarks.map((d) => <line key={d.label} className="pc-grid" x1={px(d.at)} x2={px(d.at)} y1={0} y2={plotH} />)}
            {ticks.map((t) => <line key={t} className="pc-grid" x1={0} x2={plotW} y1={py(pct(t))} y2={py(pct(t))} />)}
            {marked(plotW)}
            {rows.map((b) => {
              const { gex } = b.row.total;
              const key = b.row.strike === callWall || b.row.strike === putWall;
              const size = (Math.abs(gex) / total) ** 0.7 * barRoom;
              return size > 1 && <rect key={b.row.strike} className="pc-bar" data-sign={gex < 0 ? "neg" : "pos"} data-key={key || undefined} x={plotW - size} width={size + 6} y={b.top * plotH + 1} height={Math.max(1, b.height * plotH - 2)} rx={3} />;
            })}
            {candles.map((c, i) => {
              const cx = px(i + 0.5);
              if (cx < -10 || cx > plotW + 10) return null;
              const [top, bottom] = [py(Math.max(c.open, c.close)), py(Math.min(c.open, c.close))];
              return (
                <g key={i} className="pc-candle" data-down={c.close < c.open || undefined}>
                  <line x1={cx} x2={cx} y1={py(c.high)} y2={py(c.low)} />
                  <rect x={cx - body / 2} width={body} y={top} height={Math.max(1.5, bottom - top)} rx={1} />
                </g>
              );
            })}
            {closeY > 0 && closeY < plotH && (
              <>
                <line className="pc-close" x1={0} x2={plotW} y1={closeY} y2={closeY} />
                <text className="pc-note" x={plotW - barRoom - 8} y={closeY + 16} textAnchor="end">Yesterday’s Close {formatLevel(CLOSE)}</text>
              </>
            )}
            {ends.map(({ i, price, name, up }) => candles.length > i && (
              <text key={name} className="pc-note" data-end="" textAnchor={px(i + 0.5) > plotW / 2 ? "end" : "start"} x={px(i + 0.5) > plotW / 2 ? near(px(i + 0.5) + (up ? 8 : -9), 90, plotW - 4) : near(px(i + 0.5) + (up ? -8 : 9), 4, plotW - 90)} y={py(pct(price)) + (up ? -8 : 5)}>{name} {formatLevel(price)}</text>
            ))}
            {litY !== null && <line className="pc-lit" x1={0} x2={plotW} y1={litY} y2={litY} />}
            <line className="pc-now" x1={0} x2={plotW} y1={priceY} y2={priceY} />
            {named.map((l, i) => (
              <text key={l.kind} className="pc-name" data-kind={l.kind} x={nameX[i]} y={nameY[i] + 5} textAnchor="end">{l.name} {formatLevel(l.strike)}</text>
            ))}
            {([["slow", callWall], ["speed", putWall]] as const).map(([kind, strike]) => {
              const b = rowOf(strike);
              const gex = b?.row.total.gex ?? 0;
              if (!b || gex === 0 || gex > 0 !== (kind === "slow")) return null;
              const size = (Math.abs(gex) / total) ** 0.7 * barRoom;
              const inside = size > 52 && b.height * plotH > 13;
              return <text key={kind} className="pc-pull" data-kind={kind} data-in={inside || undefined} x={plotW - (inside ? 7 : size + 6)} y={(b.top + b.height / 2) * plotH + 4.5} textAnchor="end">{formatDollars(Math.abs(gex))}</text>;
            })}
            {drawings.map(drawShape)}
            {draft && drawShape(draft)}
            {cross && <g className="pc-cross"><line x1={cross.x} x2={cross.x} y1={0} y2={plotH} /><line x1={0} x2={plotW} y1={cross.y} y2={cross.y} /></g>}
          </g>
          {ticks.map((t) => {
            const ty = py(pct(t));
            return ty > 8 && ty < plotH - 6 && [priceY, ...onAxis.map((l) => l.y)].every((t2) => Math.abs(ty - t2) > 21) && <text key={t} className="pc-tick" x={plotW + 7} y={ty + 4.5}>{formatLevel(t)}</text>;
          })}
          {onAxis.map((l) => (
            <g key={l.kind} className="pc-level" data-kind={l.kind}>
              <text x={plotW + 7} y={l.y + 4.5}>{formatLevel(l.strike)}</text>
            </g>
          ))}
          {timeMarks.filter((_, i) => i % 2 === 0 || px(timeMarks[1].at) - px(timeMarks[0].at) > 46).map((d) => {
            const dx = px(d.at);
            return dx > -4 && dx < plotW - 26 && <text key={d.label} className="pc-tick" x={Math.max(0, dx) + 4} y={plotH + 17}>{d.label}</text>;
          })}
          {cross && !drag.current && Math.abs(cross.y - priceY) > 20 && (
            <g className="pc-chip"><rect x={plotW + 2} y={cross.y - 11} width={AXIS_Y - 4} height={22} rx={6} /><text x={plotW + 2 + (AXIS_Y - 4) / 2} y={cross.y + 4.5} textAnchor="middle">{formatLevel(priceAt(atY(cross.y)))}</text></g>
          )}
          <g className="pc-chip" data-price="" data-now="">
            <rect className="pc-reach" x={plotW - 6} y={priceY - 22} width={AXIS_Y + 6} height={44} />
            <rect x={plotW + 1} y={priceY - 12} width={AXIS_Y - 2} height={24} rx={7} />
            <text x={plotW + AXIS_Y / 2} y={priceY + 4.5} textAnchor="middle">{formatLevel(view.spot)}</text>
          </g>
        </svg>
        {picked && bin && (
          <button type="button" className="pc-bin" style={bin} onPointerDown={(e) => e.stopPropagation()} onClick={() => remove(picked.id)} aria-label="Delete Drawing"><X size={15} weight="bold" aria-hidden /></button>
        )}
      </div>
    </section>
  );
}

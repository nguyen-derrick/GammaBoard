"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowUUpLeft, DotsSixVertical, Hand, LineSegment, Minus, MinusCircle, PencilSimple, PlusCircle, Rectangle, Trash, X } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import { DayPicker } from "./pickers";
import { AXIS_Y, Studies } from "./studies";
import { AHEAD, candleTime, dayMarks, HISTORY, type Candle } from "@/lib/candles";
import { keepInside, shift, snap, worthKeeping, zoomRange, type Drawing, type Point, type Range, type Tool } from "@/lib/drawing";
import { place, REACH } from "@/lib/field";
import { MOVE_LIMIT, movePrice, type MarketView } from "@/lib/heatmap";
import { ema } from "@/lib/indicators";
import { calmIsAbove, direction, formatLevel, formatPct, niceTicks, pctFrom, stepAside, zoneOf } from "@/lib/levels";
import { dotStep, STEPS, trailOf } from "@/lib/trail";

const AXIS_X = 24;
/** room for one candle */
const SLOT = 7.4;
/** empty candles kept free on the right, for the labels */
const ROOM = 23;
const FAR = HISTORY + AHEAD + 24;
const TOOLS: [Tool, string, typeof Hand][] = [
  ["move", "Move", Hand],
  ["line", "Line", LineSegment],
  ["level", "Level", Minus],
  ["box", "Box", Rectangle],
  ["pen", "Draw", PencilSimple],
];
const arrow = (pct: number) => ({ up: "▲ ", down: "▼ ", level: "" })[direction(pct)];
const near = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const newId = () => `d${Date.now().toString(36)}`;

interface Props {
  view: MarketView;
  week: Candle[];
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

/** Candles over a trail of pull, with the levels as named lines and tools to mark it all up. */
export function PriceChart({ view, week, y, setY, drawings, setDrawings, onUndo, lit, onHover, onPick }: Props) {
  const { move, setMove, moved, scenario, expiryFilter, rowsOf } = useChain();
  const box = useRef<HTMLDivElement>(null);
  const [{ w, h }, setSize] = useState({ w: 620, h: 524 });
  const [tool, setTool] = useState<Tool>("move");
  const [x, setX] = useState<Range | null>(null);
  const [draft, setDraft] = useState<Drawing | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [cross, setCross] = useState<{ x: number; y: number } | null>(null);
  const [show, setShow] = useState({ trail: true, averages: true, momentum: true });
  // Small screens start without the lower charts. Styles hide them until that is known.
  const [ready, setReady] = useState(false);
  const drag = useRef<Drag | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const seen = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    seen.observe(el);
    if (matchMedia("(max-width: 899px)").matches) setShow((s) => ({ ...s, momentum: false }));
    setReady(true);
    return () => seen.disconnect();
  }, []);
  useEffect(() => setX(null), [scenario]);

  const plotW = Math.max(40, w - AXIS_Y);
  const plotH = Math.max(40, h - AXIS_X);
  const candles = useMemo(() => [...week, ...moved], [week, moved]);
  const room = Math.min(ROOM, Math.round((plotW * 0.3) / SLOT));
  // Played candles push the view along when there is little room for them.
  const end = Math.max(HISTORY + room, candles.length + 3);
  const home: Range = { lo: end - plotW / SLOT, hi: end };
  const xs = x ?? home;

  const px = (i: number) => ((i - xs.lo) / (xs.hi - xs.lo)) * plotW;
  const py = (pct: number) => place(pct, y) * plotH;
  const atX = (p: number) => xs.lo + (p / plotW) * (xs.hi - xs.lo);
  const atY = (p: number) => y.hi - (p / plotH) * (y.hi - y.lo);
  const toPx = (p: Point): [number, number] => [px(p.x), py(p.y)];
  const pct = (level: number) => pctFrom(view.base, level);
  const priceAt = (p: number) => movePrice(view.base, p);

  const { flip, callWall, putWall } = view.profile;
  const marks = [callWall, putWall, flip].map((l) => (l === null ? null : pct(l)));
  const nearestStrike = (at: number) => view.heat.reduce((best, r) => (Math.abs(pct(r.strike) - at) < Math.abs(pct(best) - at) ? r.strike : best), view.heat[0].strike);

  const zoom = (factor: number, around = { x: near(px(candles.length), 0, plotW), y: near(py(move), 0, plotH) }) => {
    setX(keepInside(zoomRange(xs, atX(around.x), factor, 20, 150), -6, FAR));
    setY(keepInside(zoomRange(y, atY(around.y), factor, 2.4, 2 * REACH), -REACH, REACH));
  };
  const pan = (from: Range, fromY: Range | null, dx: number, dy: number) => {
    const slide = (dx / plotW) * (from.hi - from.lo);
    setX(keepInside({ lo: from.lo - slide, hi: from.hi - slide }, -6, FAR));
    if (!fromY) return;
    const lift = (dy / plotH) * (fromY.hi - fromY.lo);
    setY(keepInside({ lo: fromY.lo + lift, hi: fromY.hi + lift }, -REACH, REACH));
  };
  const reset = () => { setX(null); setY(null); };

  // New candles stay in view when the chart is zoomed or moved.
  const last = candles.length;
  const before = useRef(last);
  useEffect(() => {
    if (last !== before.current && moved.length > 0) {
      setX((r) => (r && (last + 2 > r.hi || last - 2 < r.lo) ? keepInside({ lo: last + 6 - (r.hi - r.lo), hi: last + 6 }, -6, FAR) : r));
    }
    before.current = last;
  }, [last, moved.length]);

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
      if (on.closest("[data-shape], [data-price]")) e.preventDefault();
      else if (live.current.tool !== "move" && !on.closest("button, input")) e.preventDefault();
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
    const hit = (e.target as Element).closest<HTMLElement | SVGElement>("[data-shape], [data-price]");
    box.current?.setPointerCapture(e.pointerId);
    if (hit?.dataset.price !== undefined) {
      drag.current = { kind: "price", y: at.y, move };
    } else if (tool !== "move") {
      const p = point(at, tool !== "pen");
      drag.current = { kind: "draft" };
      setDraft({ id: newId(), tool, points: tool === "level" || tool === "pen" ? [p] : [p, p] });
      setChosen(null);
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
        const was = Math.hypot(a.x - b.x, a.y - b.y);
        others.set(e.pointerId, at);
        const [c, d] = [...others.values()];
        const now = Math.hypot(c.x - d.x, c.y - d.y);
        if (was > 10 && now > 10) zoom(was / now, { x: (c.x + d.x) / 2, y: (c.y + d.y) / 2 });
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
      setMove(near(now.move - ((at.y - now.y) / plotH) * (y.hi - y.lo), -MOVE_LIMIT, MOVE_LIMIT));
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
    if (step && shape) save({ ...shape, points: shift(shape.points, step[0], step[1] * 0.1) }, !e.repeat);
    else if (step) pan(xs, y, -step[0] * 30, step[1] * 24);
    else if (e.key === "+" || e.key === "=") zoom(0.8);
    else if (e.key === "-") zoom(1.25);
    else if (e.key === "0") reset();
    else if (e.key === "Enter" && tool === "level") {
      const d: Drawing = { id: newId(), tool: "level", points: [{ x: HISTORY, y: move }] };
      setDrawings([...drawings, d]);
      setChosen(d.id);
      setTool("move");
    } else if ((e.key === "Delete" || e.key === "Backspace") && shape) remove(shape.id);
    else if (e.key === "Escape") { setTool("move"); setChosen(null); }
    else return;
    e.preventDefault();
  };
  const onPriceKey = (e: KeyboardEvent) => {
    const step = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, PageUp: 1, PageDown: -1 }[e.key];
    const next = e.key === "Home" ? 0 : step === undefined ? null : move + step;
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    setMove(near(next, -MOVE_LIMIT, MOVE_LIMIT));
  };

  /* ---------- The trail of pull ---------- */
  const rows = rowsOf[view.id];
  const past = useMemo(() => trailOf(rows, view.base, week, 0, expiryFilter), [rows, view.base, week, expiryFilter]);
  const fresh = useMemo(() => trailOf(rows, view.base, moved, HISTORY, expiryFilter), [rows, view.base, moved, expiryFilter]);
  // Dots are measured against the week, so a played move can glow brighter than anything before it.
  const top = useMemo(() => Math.max(...past.flatMap((m) => [...m.values()].map(Math.abs)), 1), [past]);
  const slot = plotW / (xs.hi - xs.lo);
  const dots = useMemo(() => {
    const paths = new Map<string, string>();
    if (!show.trail) return paths;
    [...past, ...fresh].forEach((m, i) => {
      const cx = ((i + 0.5 - xs.lo) / (xs.hi - xs.lo)) * plotW;
      if (cx < -8 || cx > plotW + 8) return;
      for (const [strike, gex] of m) {
        const step = dotStep(gex, top);
        const cy = place(pctFrom(view.base, strike), y) * plotH;
        if (step === 0 || cy < -8 || cy > plotH + 8) continue;
        const [rx, ry] = [Math.min(5.5, slot * 0.43), 1.4 + step * 1.35];
        const key = `${gex < 0 ? "neg" : "pos"}${step}`;
        paths.set(key, `${paths.get(key) ?? ""}M${(cx - rx).toFixed(1)} ${cy.toFixed(1)}a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(2 * rx).toFixed(1)} 0a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(-2 * rx).toFixed(1)} 0Z`);
      }
    });
    return paths;
  }, [past, fresh, top, show.trail, xs.lo, xs.hi, y.lo, y.hi, plotW, plotH, slot, view.base]); // eslint-disable-line react-hooks/exhaustive-deps

  const closes = useMemo(() => candles.map((c) => c.close), [candles]);
  const averages = useMemo(() => [{ name: "Fast", list: ema(closes, 9) }, { name: "Slow", list: ema(closes, 21) }], [closes]);

  /* ---------- What to draw ---------- */
  const calmAbove = calmIsAbove(view.profile);
  const tipY = flip === null ? null : near(py(pct(flip)), 0, plotH);
  const upper = tipY === null ? zoneOf(view.profile) === "calm" : calmAbove;
  const body = Math.max(2, slot * 0.68);
  const ticks = niceTicks(priceAt(y.lo), priceAt(y.hi), plotH / 62);
  const priceY = py(move);

  const at = cross && !drag.current ? { i: Math.floor(atX(cross.x)), pct: atY(cross.y) } : null;
  const readAt = at ? near(at.i, 0, candles.length - 1) : candles.length - 1;
  const read = candles[readAt];
  const picked = drawings.find((d) => d.id === chosen);
  const litY = lit === null ? null : py(pct(lit));

  const named = [
    { kind: "slow", name: "Slow-Down", strike: callWall },
    { kind: "speed", name: "Speed-Up", strike: putWall },
    { kind: "tip", name: "Tipping Point", strike: flip },
  ].flatMap((l) => {
    if (l.strike === null) return [];
    const ly = py(pct(l.strike));
    return ly < 6 || ly > plotH - 6 ? [] : [{ ...l, strike: l.strike, y: ly, away: pctFrom(view.spot, l.strike) }];
  });

  // Every label takes the first spot that is clear of the price, the candles and other labels.
  const used: [number, number, number, number][] = [];
  const clear = (l: number, t: number, r: number, b: number, strict: boolean) =>
    l > 0 && r < plotW && t > 2 && b < plotH - 2 &&
    used.every(([ul, ut, ur, ub]) => r < ul || l > ur || b < ut || t > ub) &&
    !(priceY > t - 2 && priceY < b + 2) &&
    (!strict || !candles.some((c, i) => { const cx = px(i + 0.5); return cx > l - 3 && cx < r + 3 && py(c.high) < b && py(c.low) > t; }));
  const tagged = (text: string, spots: [number, number][]) => {
    const wide = Math.round(text.length * 7.05 + 16);
    const box4 = ([rx, cy]: [number, number]) => [rx - wide, cy - 11, rx, cy + 11] as const;
    const spotAt = spots.find((s) => clear(...box4(s), true)) ?? spots.find((s) => clear(...box4(s), false)) ?? spots[0];
    const cx = near(spotAt[0], wide + 2, plotW - 2);
    const cy = near(spotAt[1], 13, plotH - 13);
    used.push([cx - wide, cy - 11, cx, cy + 11]);
    return { x: cx - wide, y: cy - 11, wide, text };
  };
  const beside = (ly: number, wide: number): [number, number][] => [[plotW - 6, ly - 15], [plotW - 6, ly + 15], [wide, ly - 15], [wide, ly + 15]];
  const nameTags = named.map((l) => ({ ...l, tag: tagged(`${l.name}  ${arrow(l.away)}${formatPct(l.away)}`, beside(l.y, 176)) }));

  const shapeTag = (d: Drawing) => {
    const [a, b] = [toPx(d.points[0]), toPx(d.points[d.points.length - 1])];
    if (d.tool === "level") {
      const gap = pctFrom(view.spot, priceAt(d.points[0].y));
      return a[1] < 0 || a[1] > plotH ? null : tagged(`${d.name || "My Level"}  ${arrow(gap)}${formatPct(gap)}`, beside(a[1], 190));
    }
    if (d.tool === "pen") return null;
    const size = pctFrom(priceAt(d.points[0].y), priceAt(d.points[1].y));
    const text = `${d.name ? `${d.name}  ` : ""}${arrow(size)}${formatPct(size)}`;
    if (d.tool === "line") return tagged(text, [[b[0] + 30, b[1] - 17], [b[0] + 30, b[1] + 17], [b[0] + 84, b[1]], [a[0] + 30, a[1] + 17], [a[0] + 30, a[1] - 17]]);
    const [side, over, under] = [Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    return tagged(text, [[side, over - 14], [side, under + 14], [side + 80, (over + under) / 2], [side - 4, over + 15]]);
  };
  const Tag = ({ kind, tag }: { kind: string; tag: ReturnType<typeof tagged> | null }) => tag && (
    <g className="pc-tag" data-kind={kind}>
      <rect x={tag.x} y={tag.y} width={tag.wide} height={22} rx={7} />
      <text x={tag.x + tag.wide / 2} y={tag.y + 15.5} textAnchor="middle">{tag.text}</text>
    </g>
  );

  const drawShape = (d: Drawing): ReactNode => {
    const p = d.points.map(toPx);
    const on = d.id === chosen;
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
        {Tag({ kind: "drawn", tag: shapeTag(d) })}
        {on && d.tool !== "pen" && p.map(([cx, cy], i) => (
          <g key={i}>
            <circle className="pc-hit" data-shape={d.id} data-point={i} cx={d.tool === "level" ? plotW / 2 : cx} cy={cy} r={15} />
            <circle className="pc-dot" cx={d.tool === "level" ? plotW / 2 : cx} cy={cy} r={5} />
          </g>
        ))}
      </g>
    );
  };
  const panel = picked && (() => {
    const [bx, by] = toPx(picked.points[0]);
    const wide = picked.tool === "pen" ? 32 : 178;
    return { left: near((picked.tool === "level" ? plotW / 2 : bx) - wide / 2, 4, plotW - wide - 4), top: by > 60 ? by - 50 : by + 18 };
  })();

  // Price tags on the axis: the price first, then whatever still fits around it.
  const taken = [priceY];
  const onAxis = [
    ...named.map((l) => ({ kind: l.kind, y: l.y, text: formatLevel(l.strike) })),
    ...drawings.flatMap((d) => (d.tool === "level" ? [{ kind: "drawn", y: py(d.points[0].y), text: formatLevel(priceAt(d.points[0].y)) }] : [])),
  ].flatMap((l) => {
    if (l.y < 0 || l.y > plotH) return [];
    const spotY = l.y + stepAside(l.y, taken, 22, 10, plotH - 10);
    if (taken.some((t) => Math.abs(t - spotY) < 21)) return [];
    taken.push(spotY);
    return [{ ...l, y: spotY }];
  });

  const line = (list: number[]) => {
    const from = Math.max(0, Math.floor(xs.lo) - 1);
    return `M${list.slice(from, Math.ceil(xs.hi) + 2).map((v, i) => `${px(from + i + 0.5).toFixed(1)} ${py(v).toFixed(1)}`).join("L")}`;
  };
  const toggle = (key: keyof typeof show, name: string) => (
    <button type="button" aria-pressed={show[key]} onClick={() => setShow({ ...show, [key]: !show[key] })}><i data-key={key} aria-hidden />{name}</button>
  );

  return (
    <section className="pc" aria-label={`${view.name} Price Chart`}>
      <div className="pc-head">
        <h2>{view.name}</h2>
        <b className="num">{formatLevel(view.spot)}</b>
        <span className="num gf-pill" data-dir={direction(move)}>{arrow(move)}{formatPct(move)}</span>
        <div className="pc-day"><DayPicker quiet /></div>
        <div className="pc-zoom">
          <button type="button" onClick={() => zoom(1.25)} aria-label="Zoom Out"><MinusCircle size={20} aria-hidden /></button>
          <button type="button" onClick={() => zoom(0.8)} aria-label="Zoom In"><PlusCircle size={20} aria-hidden /></button>
          <button type="button" onClick={reset} disabled={x === null}>Fit</button>
        </div>
      </div>
      <div className="pc-row">
        <p className="pc-info num" data-tool={at ? undefined : tool}>
          {!at && tool !== "move" ? { line: "Drag to draw a line.", level: "Tap to add a price level.", box: "Drag to mark an area.", pen: "Draw freely on the chart." }[tool] : (
            <><b>{candleTime(readAt) || "Now"}</b> {([["O", "Open", read.open], ["H", "High", read.high], ["L", "Low", read.low], ["C", "Close", read.close]] as const).map(([k, full, v]) => <span key={k}><abbr title={full}>{k}</abbr> {formatLevel(priceAt(v))}</span>)}</>
          )}
        </p>
        <div className="pc-show" role="group" aria-label="Show on the Chart">
          {toggle("trail", "Pull Trail")}
          {toggle("averages", "Averages")}
          {toggle("momentum", "Momentum")}
        </div>
      </div>
      <div className="pc-rail" role="toolbar" aria-label="Drawing Tools">
        {TOOLS.map(([id, name, Icon]) => (
          <button key={id} type="button" aria-pressed={tool === id} onClick={() => setTool(id)}><Icon size={19} weight={tool === id ? "bold" : "regular"} aria-hidden />{name}</button>
        ))}
        <button type="button" disabled={onUndo === null} onClick={takeBack}><ArrowUUpLeft size={19} aria-hidden />Undo</button>
        <button type="button" disabled={drawings.length === 0} onClick={() => { setDrawings([]); setChosen(null); }}><Trash size={19} aria-hidden />Clear</button>
      </div>
      <div
        ref={box} className="pc-plot" data-tool={tool} tabIndex={0} role="group"
        aria-label={`${view.name} sample prices, now ${formatLevel(view.spot)}. Arrow keys move the chart, plus and minus zoom, 0 fits it. With the Level tool, Enter adds a level.`}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey}
        onPointerLeave={() => { if (!drag.current) { setCross(null); onHover(null); } }}
      >
        <svg viewBox={`0 0 ${plotW + AXIS_Y} ${plotH + AXIS_X}`} preserveAspectRatio="none" aria-hidden="true">
          <defs><clipPath id="pc-clip"><rect width={plotW} height={plotH} rx={10} /></clipPath></defs>
          <g clipPath="url(#pc-clip)">
            <rect width={plotW} height={tipY ?? plotH} fill={upper ? "var(--c0)" : "var(--w0)"} />
            {tipY !== null && <rect y={tipY} width={plotW} height={plotH - tipY} fill={upper ? "var(--w0)" : "var(--c0)"} />}
            {dayMarks.map((d) => <line key={d.label} className="pc-grid" x1={px(d.at)} x2={px(d.at)} y1={0} y2={plotH} />)}
            {ticks.map((t) => <line key={t} className="pc-grid" x1={0} x2={plotW} y1={py(pct(t))} y2={py(pct(t))} />)}
            {Array.from({ length: STEPS }, (_, i) => i + 1).flatMap((s) => ["pos", "neg"].map((sign) => {
              const d = dots.get(`${sign}${s}`);
              return d && <path key={sign + s} className="pc-trail" data-sign={sign} data-step={s} d={d} />;
            }))}
            {named.map((l) => <line key={l.kind} className="pc-level" data-kind={l.kind} x1={0} x2={plotW} y1={l.y} y2={l.y} />)}
            {candles.map((c, i) => {
              const cx = px(i + 0.5);
              if (cx < -10 || cx > plotW + 10) return null;
              const [above, below] = [py(Math.max(c.open, c.close)), py(Math.min(c.open, c.close))];
              return (
                <g key={i} className="pc-candle" data-down={c.close < c.open || undefined}>
                  <line x1={cx} x2={cx} y1={py(c.high)} y2={py(c.low)} />
                  <rect x={cx - body / 2} width={body} y={above} height={Math.max(1.5, below - above)} rx={1} />
                </g>
              );
            })}
            {show.averages && averages.map((a) => <path key={a.name} className="pc-avg" data-name={a.name} d={line(a.list)} />)}
            {litY !== null && <line className="pc-lit" x1={0} x2={plotW} y1={litY} y2={litY} />}
            <line className="pc-now" x1={0} x2={plotW} y1={priceY} y2={priceY} />
            {nameTags.map((l) => <Tag key={l.kind} kind={l.kind} tag={l.tag} />)}
            {drawings.map(drawShape)}
            {draft && drawShape(draft)}
            {cross && <g className="pc-cross"><line x1={cross.x} x2={cross.x} y1={0} y2={plotH} /><line x1={0} x2={plotW} y1={cross.y} y2={cross.y} /></g>}
          </g>
          {ticks.map((t) => {
            const ty = py(pct(t));
            return ty > 8 && ty < plotH - 6 && taken.every((o) => Math.abs(ty - o) > 19) && <text key={t} className="pc-tick" x={plotW + 8} y={ty + 4.5}>{formatLevel(t)}</text>;
          })}
          {onAxis.map((l, i) => (
            <g key={i} className="pc-chip" data-kind={l.kind}>
              <rect x={plotW + 1} y={l.y - 10.5} width={AXIS_Y - 5} height={21} rx={6} />
              <text x={plotW + 1 + (AXIS_Y - 5) / 2} y={l.y + 4.5} textAnchor="middle">{l.text}</text>
            </g>
          ))}
          {dayMarks.map((d) => {
            const dx = px(d.at);
            return dx > -4 && dx < plotW - 26 && <text key={d.label} className="pc-tick" x={Math.max(0, dx) + 4} y={plotH + 17}>{d.label}</text>;
          })}
          {cross && !drag.current && Math.abs(cross.y - priceY) > 22 && (
            <g className="pc-chip" data-kind="cross"><rect x={plotW + 1} y={cross.y - 10.5} width={AXIS_Y - 5} height={21} rx={6} /><text x={plotW + 1 + (AXIS_Y - 5) / 2} y={cross.y + 4.5} textAnchor="middle">{formatLevel(priceAt(atY(cross.y)))}</text></g>
          )}
        </svg>
        <button
          type="button" role="slider" className="pc-price num" data-price="" style={{ top: priceY }} onKeyDown={onPriceKey}
          aria-label="Move All Three Prices" aria-orientation="vertical"
          aria-valuemin={-MOVE_LIMIT} aria-valuemax={MOVE_LIMIT} aria-valuenow={move} aria-valuetext={`${formatPct(move)} from the starting price`}
        >
          <DotsSixVertical size={13} weight="bold" aria-hidden />{formatLevel(view.spot)}
        </button>
        {picked && panel && (
          <div className="pc-panel" style={panel} onPointerDown={(e) => e.stopPropagation()}>
            {picked.tool !== "pen" && (
              <input
                key={picked.id} type="text" maxLength={18} defaultValue={picked.name ?? ""} placeholder="Name It" aria-label="Name This Drawing" autoComplete="off"
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") { e.currentTarget.blur(); setChosen(null); } }}
                onBlur={(e) => { const name = e.target.value.trim(); if (name !== (picked.name ?? "")) save({ ...picked, name: name || undefined }, true); }}
              />
            )}
            <button type="button" onClick={() => remove(picked.id)} aria-label="Delete Drawing"><X size={15} weight="bold" aria-hidden /></button>
          </div>
        )}
      </div>
      {show.momentum && <Studies ready={ready} prices={closes.map((c) => view.base * (1 + c / 100))} x={xs} width={plotW} cross={cross && !drag.current ? cross.x : null} />}
    </section>
  );
}

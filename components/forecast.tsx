"use client";

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { DotsSixVertical } from "@phosphor-icons/react";
import { Pct } from "./pct";
import { useWidth } from "./use-width";
import { about, chanceAbove, CHECKED, MONTHS, outlook, pastMonths, TODAY, VIX_NOW } from "@/lib/forecast";
import { formatLevel, formatPct, niceTicks, pctFrom } from "@/lib/levels";

const AXIS = 66;
const TOP = 26;
const BOTTOM = 46;
/** The same on every screen, so nothing moves while the page loads. */
const H = 370;
const RANGES: [number, string][] = [[6, "6 Months"], [12, "1 Year"], [24, "2 Years"]];
const near = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Past months, then the spread of prices up to June 2027, with a target price to drag. */
export function Forecast() {
  const [ref, W] = useWidth(1080);
  const [target, setTarget] = useState(8000);
  const [month, setMonth] = useState(6);
  const [vix, setVix] = useState(VIX_NOW);
  const [back, setBack] = useState(12);
  const drag = useRef<{ y: number; target: number } | null>(null);
  const id = useId();

  const plotW = W - AXIS;
  const plotH = H - TOP - BOTTOM;
  const past = pastMonths(back - 1);
  const ahead = [0, 1, 2, 3, 4, 5, 6].map((m) => outlook(m, vix));
  const june = ahead[6];
  const now = past.length;
  const slot = plotW / (now + 7);
  const x = (i: number) => (i + 0.5) * slot;

  const lows = [...past.map((p) => p.price), ...ahead.map((o) => o.low)];
  const highs = [...past.map((p) => p.price), ...ahead.map((o) => o.high)];
  // Room above and below for the number labels.
  const pad = (Math.max(...highs) - Math.min(...lows)) * 0.08;
  const lo = Math.floor((Math.min(...lows) - pad) / 250) * 250;
  const hi = Math.ceil((Math.max(...highs) + pad * 0.6) / 250) * 250;
  const y = (price: number) => TOP + ((hi - price) / (hi - lo)) * plotH;
  const mark = near(target, lo + 50, hi - 50);
  const markY = y(mark);

  const chosen = ahead[month];
  const up = Math.round(chanceAbove(mark, month, vix) * 100);
  const odds = (n: number) => (n <= 1 ? "Under 2%" : n >= 99 ? "Over 98%" : `${n}%`);
  const name = MONTHS[month - 1];

  const fan = (top: "high" | "innerHigh", bottom: "low" | "innerLow") =>
    `M${ahead.map((o, m) => `${x(now + m)} ${y(o[top])}`).join("L")}L${ahead.map((o, m) => `${x(now + m)} ${y(o[bottom])}`).reverse().join("L")}Z`;

  // Every month has its number when there is room. Small screens keep the highest, the lowest and the chosen one.
  const roomy = slot >= 43;
  const peak = past.reduce((best, p, i) => (p.price > past[best].price ? i : best), 0);
  const dip = past.reduce((best, p, i) => (p.price < past[best].price ? i : best), 0);
  const labelled = past.flatMap((p, i) => {
    if (!roomy && i !== peak && i !== dip) return [];
    const around = [past[i - 1]?.price, past[i + 1]?.price ?? TODAY].filter((v): v is number => v !== undefined);
    const above = p.price >= around.reduce((a, b) => a + b, 0) / around.length;
    return [{ i, price: p.price, above }];
  });

  // On small screens, numbers beside today lean left to leave room for the forecast.
  const byNow = (i: number) => !roomy && x(now) - x(i) < 48;

  const move = (price: number) => setTarget(near(Math.round(price / 50) * 50, lo + 50, hi - 50));
  const hold = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { y: e.clientY, target: mark };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (drag.current) move(drag.current.target - ((e.clientY - drag.current.y) / plotH) * (hi - lo));
    },
    onPointerUp: () => { drag.current = null; },
    onPointerCancel: () => { drag.current = null; },
  };
  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowUp: 50, ArrowRight: 50, ArrowDown: -50, ArrowLeft: -50, PageUp: 250, PageDown: -250 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    move(mark + step);
  };

  return (
    <section className="s-card fc" aria-labelledby={id}>
      <div className="fc-head">
        <h2 id={id}>Where It Could Head by June 2027</h2>
        <p>
          The middle path ends June near {about(june.middle)}, with a likely range of {about(june.low)} to {about(june.high)}. In {CHECKED.checks} checks on past years, the price landed inside that range {CHECKED.inside}% of the time.
        </p>
      </div>

      <div className="fc-odds" role="img" aria-label={`In ${name} 2027: ${odds(100 - up)} chance below ${formatLevel(mark)}, good for puts, and ${odds(up)} chance above, good for calls.`}>
        <div className="fc-bar">
          <i data-side="puts" style={{ flexGrow: near(100 - up, 3, 97) }} />
          <i data-side="calls" style={{ flexGrow: near(up, 3, 97) }} />
        </div>
        <p data-side="puts"><b className="num">{odds(100 - up)}</b> Below {formatLevel(mark)}<span>Good for Puts</span></p>
        <p data-side="calls"><b className="num">{odds(up)}</b> Above {formatLevel(mark)}<span>Good for Calls</span></p>
      </div>

      <div className="fc-chart" ref={ref} style={{ height: H }}>
        <svg width={W} height={H} role="img" aria-label={`S&P 500 by month: ${formatLevel(past[0].price)} in ${past[0].label} ${past[0].year}, ${formatLevel(TODAY)} today, and about ${about(june.middle)} in June 2027, between ${about(june.low)} and ${about(june.high)}.`}>
          <clipPath id="fc-up"><rect width={plotW} height={Math.max(0, markY)} /></clipPath>
          <clipPath id="fc-down"><rect y={markY} width={plotW} height={Math.max(0, H - markY)} /></clipPath>
          {niceTicks(lo, hi, 6).map((t) => (
            <g key={t}>
              <line x1={0} x2={plotW} y1={y(t)} y2={y(t)} className="fc-grid" />
              {Math.abs(y(t) - markY) > 26 && <text x={plotW + 10} y={y(t) + 4.5}>{formatLevel(t)}</text>}
            </g>
          ))}
          <rect className="fc-pick" x={x(now + month) - slot / 2} width={slot} y={TOP - 6} height={plotH + 32} rx={8} />
          {(["up", "down"] as const).map((side) => (
            <g key={side} clipPath={`url(#fc-${side})`} className="fc-fan" data-side={side}>
              <path d={fan("high", "low")} />
              <path d={fan("innerHigh", "innerLow")} data-inner="" />
            </g>
          ))}
          <path className="fc-middle" d={`M${ahead.map((o, m) => `${x(now + m)} ${y(o.middle)}`).join("L")}`} />
          <path className="fc-line" d={`M${[...past.map((p, i) => `${x(i)} ${y(p.price)}`), `${x(now)} ${y(TODAY)}`].join("L")}`} />
          <line className="fc-mark" x1={0} x2={plotW} y1={markY} y2={markY} />
          {past.map((p, i) => <circle key={i} className="fc-dot" cx={x(i)} cy={y(p.price)} r={back > 12 && !roomy ? 0 : 3.5} />)}
          {labelled.map(({ i, price, above }) => <text key={i} className="fc-num" x={near(x(i), 18, plotW) + (byNow(i) ? 5 : 0)} y={y(price) + (above ? -11 : 21)} textAnchor={byNow(i) ? "end" : "middle"}>{formatLevel(price)}</text>)}
          <circle className="fc-now" cx={x(now)} cy={y(TODAY)} r={6} />
          <text className="fc-num" data-now="" x={x(now) - (roomy ? 0 : slot < 14 ? 11 : -7)} y={y(TODAY) + 27} textAnchor={roomy ? "middle" : "end"}>{formatLevel(TODAY)}</text>
          {ahead.slice(1).map((o, k) => (
            <g key={k}>
              <circle className="fc-dot" data-ahead="" cx={x(now + k + 1)} cy={y(o.middle)} r={month === k + 1 ? 6 : 4} />
              {(roomy || month === k + 1) && <text className="fc-num" x={near(x(now + k + 1), 0, plotW - 20)} y={y(o.middle) - 12} textAnchor="middle">{about(o.middle)}</text>}
            </g>
          ))}
          <text className="fc-num" x={near(x(now + month), 0, plotW - 20)} y={y(chosen.high) - 8} textAnchor="middle">{about(chosen.high)}</text>
          <text className="fc-num" x={near(x(now + month), 0, plotW - 20)} y={y(chosen.low) + 18} textAnchor="middle">{about(chosen.low)}</text>
          {[...past, { label: "Dec", year: 2026 }, ...MONTHS.map((m) => ({ label: m.slice(0, 3), year: 2027 }))].map((m, i) => {
            const every = Math.ceil(34 / slot);
            const show = (i - now) % every === 0;
            const newYear = i === 0 || m.label === "Jan";
            return (
              <g key={i} className="fc-month" data-on={i === now + month || undefined}>
                {show && <text x={x(i)} y={H - 24} textAnchor="middle">{i === now ? "Now" : m.label}</text>}
                {newYear && <text className="fc-year" x={i === 0 ? Math.max(2, x(0) - 14) : x(i)} y={H - 6} textAnchor={i === 0 ? "start" : "middle"}>{m.year}</text>}
              </g>
            );
          })}
          {MONTHS.map((m, k) => <rect key={m} className="fc-tap" x={x(now + k + 1) - slot / 2} width={slot} y={0} height={H} onClick={() => setMonth(k + 1)} />)}
        </svg>
        <button
          type="button" role="slider" className="fc-knob num" style={{ top: markY }} {...hold} onKeyDown={onKey}
          aria-label="Target Price" aria-orientation="vertical" aria-valuemin={lo + 50} aria-valuemax={hi - 50} aria-valuenow={mark} aria-valuetext={formatLevel(mark)}
        >
          <DotsSixVertical size={16} weight="bold" aria-hidden />{formatLevel(mark)}
        </button>
      </div>

      <div className="fc-months" role="group" aria-label="Month">
        {MONTHS.map((m, k) => {
          const o = ahead[k + 1];
          return (
            <button key={m} type="button" aria-pressed={month === k + 1} onClick={() => setMonth(k + 1)}>
              <span>{m}</span>
              <b className="num">{about(o.middle)}</b>
              <Pct price={TODAY} level={o.middle} color="currentColor" />
              <small className="num">{about(o.low)} to {about(o.high)}</small>
            </button>
          );
        })}
      </div>

      <div className="fc-tune">
        <div className="gb-slide">
          <div>
            <div className="gb-top">
              <label htmlFor={`${id}v`}>Expected Swings (VIX)</label>
              <output htmlFor={`${id}v`} className="num">{vix}{vix === VIX_NOW && ", Latest"}</output>
            </div>
            <input id={`${id}v`} type="range" min={10} max={45} value={vix} onChange={(e) => setVix(Number(e.target.value))} aria-valuetext={`${vix}. June range ${formatPct(pctFrom(TODAY, june.low))} to ${formatPct(pctFrom(TODAY, june.high))}`} />
          </div>
        </div>
        <fieldset className="gb-pick">
          <legend>Look Back</legend>
          <div className="gb-seg">
            {RANGES.map(([months, label]) => (
              <label key={months}>
                <input type="radio" name={`${id}r`} checked={back === months} onChange={() => setBack(months)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </section>
  );
}

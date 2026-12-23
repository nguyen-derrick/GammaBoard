"use client";

import { useMemo } from "react";
import type { Range } from "@/lib/drawing";
import { macd, rsi } from "@/lib/indicators";

/** Room for the price axis, the same under the main chart. */
export const AXIS_Y = 58;
const H = 82;
const PAD = 6;
/** kept clear for the name */
const TOP = 22;

/** Two small charts under the price, on the same time scale: RSI and MACD. */
export function Studies({ ready, prices, x, width, cross }: { ready: boolean; prices: number[]; x: Range; width: number; cross: number | null }) {
  const strength = useMemo(() => rsi(prices), [prices]);
  const trend = useMemo(() => macd(prices), [prices]);
  const px = (i: number) => ((i + 0.5 - x.lo) / (x.hi - x.lo)) * width;
  const from = Math.max(0, Math.floor(x.lo) - 1);
  const to = Math.min(prices.length, Math.ceil(x.hi) + 1);
  const path = (list: number[], y: (v: number) => number) => (to - from < 2 ? "" : `M${list.slice(from, to).map((v, i) => `${px(from + i).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}`);

  const ry = (v: number) => TOP + ((85 - v) / 70) * (H - TOP - PAD);
  const seen = [...trend.line.slice(from, to), ...trend.signal.slice(from, to), ...trend.bars.slice(from, to)].map(Math.abs);
  const most = Math.max(...seen, 1e-9);
  const my = (v: number) => (H + TOP - PAD) / 2 - (v / most) * ((H - TOP - PAD) / 2);
  const bar = Math.max(1.5, (width / (x.hi - x.lo)) * 0.6);
  const read = cross === null ? prices.length - 1 : Math.max(0, Math.min(prices.length - 1, Math.floor(x.lo + (cross / width) * (x.hi - x.lo))));
  const mood = strength[read] >= 70 ? "Running Hot" : strength[read] <= 30 ? "Running Cold" : "In Between";
  const text = (v: number) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(most < 10 ? 2 : 1)}`;

  return (
    <div className="pc-studies" data-ready={ready || undefined} role="group" aria-label={`Momentum. RSI ${strength[read].toFixed(0)}, ${mood}. MACD ${text(trend.line[read])}.`}>
      {([["rsi", "RSI", mood], ["macd", "MACD", trend.bars[read] >= 0 ? "Pointing Up" : "Pointing Down"]] as const).map(([id, name, note]) => (
        <svg key={id} viewBox={`0 0 ${width + AXIS_Y} ${H}`} height={H} aria-hidden="true">
          <defs><clipPath id={`pc-${id}`}><rect width={width} height={H} rx={10} /></clipPath></defs>
          <rect className="pc-study" width={width} height={H} rx={10} />
          <g clipPath={`url(#pc-${id})`}>
            {id === "rsi" ? (
              <>
                <rect className="pc-mid" y={ry(70)} width={width} height={ry(30) - ry(70)} />
                <line className="pc-limit" x1={0} x2={width} y1={ry(70)} y2={ry(70)} />
                <line className="pc-limit" x1={0} x2={width} y1={ry(30)} y2={ry(30)} />
                <path className="pc-avg" data-name="Fast" d={path(strength, ry)} />
              </>
            ) : (
              <>
                {trend.bars.slice(from, to).map((v, i) => <rect key={i} className="pc-hist" data-down={v < 0 || undefined} x={px(from + i) - bar / 2} width={bar} y={Math.min(my(v), my(0))} height={Math.max(0.5, Math.abs(my(v) - my(0)))} />)}
                <path className="pc-avg" data-name="Fast" d={path(trend.line, my)} />
                <path className="pc-avg" data-name="Slow" d={path(trend.signal, my)} />
              </>
            )}
            {cross !== null && <g className="pc-cross"><line x1={cross} x2={cross} y1={0} y2={H} /></g>}
          </g>
          <text className="pc-study-name" x={9} y={18}>{name} <tspan>{note}</tspan></text>
          {id === "rsi" ? (
            <>
              <text className="pc-tick" x={width + 8} y={ry(70) + 1}>70</text>
              <text className="pc-tick" x={width + 8} y={ry(30) + 9}>30</text>
              <g className="pc-chip" data-kind="fast"><rect x={width + 24 + 6} y={H / 2 - 10.5} width={27} height={21} rx={6} /><text x={width + 43.5} y={H / 2 + 4.5} textAnchor="middle">{strength[read].toFixed(0)}</text></g>
            </>
          ) : (
            <>
              <g className="pc-chip" data-kind="fast"><rect x={width + 1} y={H / 2 - 24} width={AXIS_Y - 5} height={21} rx={6} /><text x={width + 1 + (AXIS_Y - 5) / 2} y={H / 2 - 9} textAnchor="middle">{text(trend.line[read])}</text></g>
              <g className="pc-chip" data-kind="amber"><rect x={width + 1} y={H / 2 + 2} width={AXIS_Y - 5} height={21} rx={6} /><text x={width + 1 + (AXIS_Y - 5) / 2} y={H / 2 + 17} textAnchor="middle">{text(trend.signal[read])}</text></g>
            </>
          )}
        </svg>
      ))}
    </div>
  );
}

"use client";

import { useState, type PointerEvent } from "react";
import { useWidth } from "./use-width";
import { formatDollars, type GexProfile } from "@/lib/gex";
import { formatLevel, niceTicks } from "@/lib/levels";

const H = 270;
const LEFT = 64;
const RIGHT = 8;
const TOP = 24;
const BOTTOM = 26;

/** Every price level: columns up slow moves down, columns down speed them up. */
export function StrengthChart({ profile }: { profile: GexProfile }) {
  const [ref, W] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const { strikes, callWall, putWall, flip, spot } = profile;
  const n = strikes.length;
  if (n === 0) return <p className="py-16 text-center text-ink-dim">No contracts have this much time left. Choose another time.</p>;

  const first = Math.min(strikes[0].strike, spot);
  const last = Math.max(strikes[n - 1].strike, spot);
  const pad = (last - first || 1) / (2 * n);
  const x = (p: number) => LEFT + ((p - first + pad) / (last - first + 2 * pad)) * (W - LEFT - RIGHT);
  const gap = strikes.slice(1).reduce((min, s, i) => Math.min(min, x(s.strike) - x(strikes[i].strike)), 40);
  const barW = Math.max(1.5, Math.min(24, gap - 2));

  const max = Math.max(0, ...strikes.map((s) => s.gex));
  const min = Math.min(0, ...strikes.map((s) => s.gex));
  // Leave room under the lowest column for its label.
  const span = max - min || 1;
  const low = min - span * 0.1;
  const y = (v: number) => TOP + ((max - v) / (max - low)) * (H - TOP - BOTTOM);

  const row = active === null ? undefined : strikes[active];
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = 0;
    strikes.forEach((s, i) => {
      if (Math.abs(x(s.strike) - px) < Math.abs(x(strikes[best].strike) - px)) best = i;
    });
    setActive(best);
  };

  return (
    <div className="gb-chart" ref={ref}>
      <svg
        height={H}
        role="img"
        aria-label={`Estimated pull at ${n} price levels. Strongest slow-down pull at ${callWall === null ? "no level" : formatLevel(callWall)}, strongest speed-up pull at ${putWall === null ? "no level" : formatLevel(putWall)}. The table below has every number.`}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setActive(null)}
      >
        {niceTicks(low, max, 4).map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} stroke={v === 0 ? "var(--s-edge-2)" : "var(--s-edge)"} />
            <text x={LEFT - 8} y={y(v) + 4.5} textAnchor="end">{shortDollars(v)}</text>
          </g>
        ))}
        {niceTicks(first, last, Math.max(5, Math.floor(W / 110))).map((p) => (
          <text key={p} x={x(p)} y={H - 6} textAnchor="middle">{formatLevel(p)}</text>
        ))}
        {row && <rect x={x(row.strike) - barW / 2 - 2} width={barW + 4} y={TOP - 6} height={H - TOP - BOTTOM + 6} rx={4} fill="var(--s-well)" />}

        {strikes.map((s) => {
          const strong = s.strike === callWall || s.strike === putWall;
          const color = s.gex >= 0 ? "var(--pos)" : "var(--neg)";
          return (
            <rect
              key={s.strike}
              x={x(s.strike) - barW / 2}
              width={barW}
              y={Math.min(y(0), y(s.gex))}
              height={Math.max(1, Math.abs(y(s.gex) - y(0)))}
              rx={Math.min(3, barW / 3)}
              fill={strong ? color : `color-mix(in srgb, ${color} 45%, var(--s-panel))`}
            />
          );
        })}

        {flip !== null && flip >= first && flip <= last && (
          <line x1={x(flip)} x2={x(flip)} y1={TOP - 6} y2={H - BOTTOM} stroke="var(--s-dim)" strokeWidth={2} strokeDasharray="5 4" />
        )}
        <line x1={x(spot)} x2={x(spot)} y1={TOP - 6} y2={H - BOTTOM} stroke="var(--brand)" strokeWidth={2} />

        {callWall !== null && <text className="strong" x={x(callWall)} y={y(max) - 8} textAnchor="middle">{formatLevel(callWall)}</text>}
        {putWall !== null && <text className="strong" x={x(putWall)} y={y(min) + 16} textAnchor="middle">{formatLevel(putWall)}</text>}
      </svg>

      {row && (
        <div className="gb-tip" style={x(row.strike) > W / 2 ? { left: Math.max(0, x(row.strike) - 212 - 16) } : { left: Math.min(W - 212, x(row.strike) + 16) }}>
          <strong className="text-[15px]">{formatLevel(row.strike)}</strong>{" "}
          <span className={row.gex >= 0 ? "text-pos" : "text-neg"}>{row.gex >= 0 ? "slows moves" : "speeds up moves"}</span>
          <dl>
            <div><dt>Pull</dt><dd>{formatDollars(row.gex)}</dd></div>
            <div><dt>Open calls</dt><dd>{row.callOi.toLocaleString("en-US")}</dd></div>
            <div><dt>Open puts</dt><dd>{row.putOi.toLocaleString("en-US")}</dd></div>
          </dl>
        </div>
      )}
    </div>
  );
}

/** Axis labels: "$4Bn", "$500M". */
export function shortDollars(v: number): string {
  return formatDollars(v).replace(/\.0+(?=Bn)/, "").replace(/(\.\d)0(?=Bn)/, "$1").replace("-", "−");
}

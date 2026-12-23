"use client";

import { useState, type PointerEvent } from "react";
import { shortDollars } from "./strength-chart";
import { useWidth } from "./use-width";
import { formatDollars, type GexProfile } from "@/lib/gex";
import { formatLevel, niceTicks } from "@/lib/levels";

const H = 320;
const LEFT = 64;
const RIGHT = 14;
const TOP = 14;
const BOTTOM = 26;

export function RunningTotalChart({ profile }: { profile: GexProfile }) {
  const [ref, W] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const { cumulative, flip, cumCross, spot } = profile;
  const n = cumulative.length;
  if (n === 0) return <p className="py-16 text-center text-ink-dim">No contracts have this much time left. Choose another time.</p>;

  const first = Math.min(cumulative[0].strike, spot);
  const last = Math.max(cumulative[n - 1].strike, spot);
  const max = Math.max(0, ...cumulative.map((c) => c.cum));
  const min = Math.min(0, ...cumulative.map((c) => c.cum));
  const pad = (max - min) * 0.06 || 1;
  const x = (p: number) => LEFT + ((p - first) / (last - first || 1)) * (W - LEFT - RIGHT);
  const y = (v: number) => TOP + ((max + pad - v) / (max - min + 2 * pad)) * (H - TOP - BOTTOM);
  const zero = y(0);
  const points = cumulative.map((c) => `${x(c.strike).toFixed(1)},${y(c.cum).toFixed(1)}`).join("L");
  const area = `M${x(cumulative[0].strike)},${zero}L${points}L${x(cumulative[n - 1].strike)},${zero}Z`;
  const row = active === null ? undefined : cumulative[active];

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = 0;
    cumulative.forEach((c, i) => {
      if (Math.abs(x(c.strike) - px) < Math.abs(x(cumulative[best].strike) - px)) best = i;
    });
    setActive(best);
  };

  return (
    <div className="gb-chart" ref={ref}>
      <svg
        height={H}
        role="img"
        aria-label={`Running total from ${formatLevel(first)} to ${formatLevel(last)}, ending at ${formatDollars(profile.netGex)}. ${cumCross === null ? "It never crosses zero." : `It crosses zero at ${formatLevel(cumCross)}.`}`}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setActive(null)}
      >
        <clipPath id="gb-above"><rect x={0} y={0} width={W} height={Math.max(0, zero)} /></clipPath>
        <clipPath id="gb-below"><rect x={0} y={zero} width={W} height={Math.max(0, H - zero)} /></clipPath>
        {niceTicks(min - pad, max + pad, 5).map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} stroke={v === 0 ? "var(--s-edge-2)" : "var(--s-edge)"} />
            <text x={LEFT - 8} y={y(v) + 4.5} textAnchor="end">{shortDollars(v)}</text>
          </g>
        ))}
        {niceTicks(first, last, Math.max(5, Math.floor(W / 110))).map((p) => (
          <text key={p} x={Math.min(x(p), W - 20)} y={H - 6} textAnchor="middle">{formatLevel(p)}</text>
        ))}
        {(["above", "below"] as const).map((side) => (
          <g key={side} clipPath={`url(#gb-${side})`}>
            <path d={area} fill={side === "above" ? "var(--calm)" : "var(--jumpy)"} />
            <path d={`M${points}`} fill="none" stroke={side === "above" ? "var(--pos)" : "var(--neg)"} strokeWidth={2.5} strokeLinejoin="round" />
          </g>
        ))}
        {flip !== null && flip >= first && flip <= last && (
          <line x1={x(flip)} x2={x(flip)} y1={TOP} y2={H - BOTTOM} stroke="var(--s-dim)" strokeWidth={2} strokeDasharray="5 4" />
        )}
        <line x1={x(spot)} x2={x(spot)} y1={TOP} y2={H - BOTTOM} stroke="var(--brand)" strokeWidth={2} />
        {cumCross !== null && <circle cx={x(cumCross)} cy={zero} r={5.5} fill="var(--s-panel)" stroke="var(--s-ink)" strokeWidth={2.5} />}
        {row && (
          <>
            <line x1={x(row.strike)} x2={x(row.strike)} y1={TOP} y2={H - BOTTOM} stroke="var(--s-edge-2)" />
            <circle cx={x(row.strike)} cy={y(row.cum)} r={5} fill={row.cum >= 0 ? "var(--pos)" : "var(--neg)"} stroke="var(--s-panel)" strokeWidth={2} />
          </>
        )}
      </svg>
      {row && (
        <div className="gb-tip" style={x(row.strike) > W / 2 ? { left: Math.max(0, x(row.strike) - 212 - 16) } : { left: Math.min(W - 212, x(row.strike) + 16) }}>
          <strong className="text-[15px]">{formatLevel(row.strike)}</strong>
          <dl><div><dt>Total So Far</dt><dd>{formatDollars(row.cum)}</dd></div></dl>
        </div>
      )}
    </div>
  );
}

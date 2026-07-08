"use client";

import { useMemo, useState } from "react";
import { formatDollars, formatStrike, type GexProfile } from "@/lib/gex";

const W = 780;
const H = 380;
const LEFT = 70;
const RIGHT = 24;
const TOP = 20;
const BOTTOM = 34;

/**
 * Cumulative GEX across strikes. The zero crossing of this curve is the
 * gamma flip; the sign of the curve at spot tells you the current regime.
 */
export function CumulativeChart({ profile }: { profile: GexProfile }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const { cumulative, flip, cumCross, spot } = profile;
  const n = cumulative.length;

  const { xFor, yFor, path, areaPath, y0, ticksY, ticksX } = useMemo(() => {
    const strikesArr = cumulative.map((c) => c.strike);
    const cums = cumulative.map((c) => c.cum);
    const minX = Math.min(...strikesArr);
    const maxX = Math.max(...strikesArr);
    const rawMin = Math.min(0, ...cums);
    const rawMax = Math.max(0, ...cums);
    const pad = (rawMax - rawMin) * 0.08 || 1;
    const minY = rawMin - pad;
    const maxY = rawMax + pad;

    const plotW = W - LEFT - RIGHT;
    const plotH = H - TOP - BOTTOM;
    const xFor = (s: number) =>
      LEFT + ((s - minX) / (maxX - minX || 1)) * plotW;
    const yFor = (v: number) =>
      TOP + (1 - (v - minY) / (maxY - minY || 1)) * plotH;

    const pts = cumulative.map((c) => `${xFor(c.strike)},${yFor(c.cum)}`);
    const path = pts.length ? `M${pts.join("L")}` : "";
    const y0 = yFor(0);
    const areaPath = pts.length
      ? `M${xFor(strikesArr[0])},${y0}L${pts.join("L")}L${xFor(
          strikesArr[strikesArr.length - 1]
        )},${y0}Z`
      : "";

    const ticksY = [rawMin, rawMin / 2, 0, rawMax / 2, rawMax]
      .filter((v, i, a) => a.indexOf(v) === i)
      .map((v) => ({ v, y: yFor(v) }));

    const tickCount = 8;
    const ticksX: { s: number; x: number }[] = [];
    for (let i = 0; i <= tickCount; i++) {
      const s = minX + ((maxX - minX) * i) / tickCount;
      ticksX.push({ s, x: xFor(s) });
    }
    return { xFor, yFor, path, areaPath, y0, ticksY, ticksX };
  }, [cumulative]);

  if (n === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-edge text-sm text-ink-faint">
        No strikes in this view. Try a different expiry filter.
      </div>
    );
  }

  const hover = hoverIdx !== null ? cumulative[hoverIdx] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Cumulative gamma exposure across strikes"
        onMouseLeave={() => setHoverIdx(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * W;
          let best = 0;
          let bestDist = Infinity;
          cumulative.forEach((c, i) => {
            const d = Math.abs(xFor(c.strike) - px);
            if (d < bestDist) {
              bestDist = d;
              best = i;
            }
          });
          setHoverIdx(best);
        }}
      >
        <defs>
          <clipPath id="above-zero">
            <rect x={0} y={0} width={W} height={y0} />
          </clipPath>
          <clipPath id="below-zero">
            <rect x={0} y={y0} width={W} height={H - y0} />
          </clipPath>
        </defs>

        {/* y grid + labels */}
        {ticksY.map((t) => (
          <g key={t.v}>
            <line
              x1={LEFT}
              y1={t.y}
              x2={W - RIGHT}
              y2={t.y}
              stroke={t.v === 0 ? "var(--color-edge-strong)" : "var(--color-edge)"}
              strokeWidth={1}
            />
            <text
              x={LEFT - 8}
              y={t.y + 3}
              textAnchor="end"
              fontSize={10}
              fontFamily="var(--font-mono)"
              fill="var(--color-ink-faint)"
            >
              {formatDollars(t.v)}
            </text>
          </g>
        ))}

        {/* x labels */}
        {ticksX.map((t, i) => (
          <text
            key={i}
            x={t.x}
            y={H - 10}
            textAnchor="middle"
            fontSize={10}
            fontFamily="var(--font-mono)"
            fill="var(--color-ink-faint)"
          >
            {formatStrike(Math.round(t.s))}
          </text>
        ))}

        {/* signed area fills */}
        <path
          d={areaPath}
          fill="var(--color-pos)"
          opacity={0.14}
          clipPath="url(#above-zero)"
        />
        <path
          d={areaPath}
          fill="var(--color-neg)"
          opacity={0.14}
          clipPath="url(#below-zero)"
        />

        {/* the curve, tinted by sign */}
        <path
          d={path}
          fill="none"
          stroke="var(--color-pos)"
          strokeWidth={1.75}
          clipPath="url(#above-zero)"
        />
        <path
          d={path}
          fill="none"
          stroke="var(--color-neg)"
          strokeWidth={1.75}
          clipPath="url(#below-zero)"
        />

        {/* spot vertical */}
        <line
          x1={xFor(spot)}
          y1={TOP}
          x2={xFor(spot)}
          y2={H - BOTTOM}
          stroke="var(--color-ink)"
          strokeWidth={1}
        />
        <text
          x={xFor(spot)}
          y={TOP - 6}
          textAnchor="middle"
          fontSize={10}
          fontFamily="var(--font-mono)"
          fill="var(--color-ink)"
        >
          Spot {formatStrike(spot)}
        </text>

        {/* gamma flip (net-gamma sign change) */}
        {flip !== null && (
          <g>
            <line
              x1={xFor(flip)}
              y1={TOP}
              x2={xFor(flip)}
              y2={H - BOTTOM}
              stroke="var(--color-accent)"
              strokeWidth={1}
              strokeDasharray="5 4"
            />
            <text
              x={xFor(flip)}
              y={H - BOTTOM + 24}
              textAnchor="middle"
              fontSize={10}
              fontFamily="var(--font-mono)"
              fill="var(--color-accent)"
            >
              Flip {formatStrike(flip)}
            </text>
          </g>
        )}

        {/* zero crossing of THIS curve */}
        {cumCross !== null && (
          <circle
            cx={xFor(cumCross)}
            cy={y0}
            r={4}
            fill="var(--color-surface)"
            stroke="var(--color-accent)"
            strokeWidth={2}
          />
        )}

        {/* hover tracker */}
        {hover && (
          <g>
            <line
              x1={xFor(hover.strike)}
              y1={TOP}
              x2={xFor(hover.strike)}
              y2={H - BOTTOM}
              stroke="var(--color-edge-strong)"
              strokeWidth={1}
            />
            <circle
              cx={xFor(hover.strike)}
              cy={yFor(hover.cum)}
              r={3.5}
              fill={hover.cum >= 0 ? "var(--color-pos)" : "var(--color-neg)"}
            />
          </g>
        )}
      </svg>

      {hover && (
        <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 rounded-md border border-edge-strong bg-panel px-3 py-1.5 font-mono text-xs text-ink-dim">
          {formatStrike(hover.strike)} ·{" "}
          <span className={hover.cum >= 0 ? "text-pos" : "text-neg"}>
            {formatDollars(hover.cum)} cumulative
          </span>
        </div>
      )}
    </div>
  );
}

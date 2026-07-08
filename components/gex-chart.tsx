"use client";

import { useMemo, useState } from "react";
import {
  formatDollars,
  formatStrike,
  type GexProfile,
  type StrikeGex,
} from "@/lib/gex";

const W = 780;
const LEFT = 64;
const RIGHT = 96;
const TOP = 18;
const BOTTOM = 18;

interface Hover {
  row: StrikeGex;
  xPct: number;
  yPct: number;
}

/**
 * Horizontal GEX-by-strike profile. Strikes run down the left axis, positive
 * dealer gamma extends right, negative left. Flip, walls and spot annotated.
 */
export function GexChart({ profile }: { profile: GexProfile }) {
  const [hover, setHover] = useState<Hover | null>(null);

  const { strikes, flip, callWall, putWall, spot } = profile;
  const n = strikes.length;

  const rowH = n > 0 ? Math.max(9, Math.min(16, 620 / n)) : 12;
  const H = TOP + BOTTOM + n * rowH;
  const plotW = W - LEFT - RIGHT;
  const maxAbs = useMemo(
    () => Math.max(1, ...strikes.map((s) => Math.abs(s.gex))),
    [strikes]
  );

  const x = (g: number) => LEFT + plotW * (0.5 + g / (2 * maxAbs));
  const x0 = x(0);
  // strikes ascending; highest strike renders at the top
  const yTop = (i: number) => TOP + (n - 1 - i) * rowH;

  const yForPrice = (price: number): number | null => {
    if (n === 0) return null;
    const first = strikes[0].strike;
    const last = strikes[n - 1].strike;
    if (price <= first) return yTop(0) + rowH / 2;
    if (price >= last) return yTop(n - 1) + rowH / 2;
    for (let i = 0; i < n - 1; i++) {
      const a = strikes[i].strike;
      const b = strikes[i + 1].strike;
      if (price >= a && price <= b) {
        const frac = (price - a) / (b - a);
        const idx = i + frac;
        return TOP + (n - 1 - idx) * rowH + rowH / 2;
      }
    }
    return null;
  };

  const labelEvery = Math.max(1, Math.ceil(n / 22));
  const spotY = yForPrice(spot);
  const flipY = flip !== null ? yForPrice(flip) : null;

  if (n === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-edge text-sm text-ink-faint">
        No strikes in this view. Try a different expiry filter.
      </div>
    );
  }

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Dealer gamma exposure by strike"
        onMouseLeave={() => setHover(null)}
      >
        {/* zero axis */}
        <line
          x1={x0}
          y1={TOP - 6}
          x2={x0}
          y2={H - BOTTOM + 6}
          stroke="var(--color-edge-strong)"
          strokeWidth={1}
        />

        {/* bars */}
        {strikes.map((s, i) => {
          const isWall = s.strike === callWall || s.strike === putWall;
          const bx = Math.min(x0, x(s.gex));
          const bw = Math.max(1, Math.abs(x(s.gex) - x0));
          return (
            <g key={s.strike}>
              <rect
                x={bx}
                y={yTop(i) + 1.5}
                width={bw}
                height={Math.max(1, rowH - 3)}
                rx={1.5}
                fill={s.gex >= 0 ? "var(--color-pos)" : "var(--color-neg)"}
                opacity={isWall ? 1 : hover?.row.strike === s.strike ? 0.95 : 0.62}
              />
              {i % labelEvery === 0 && (
                <text
                  x={LEFT - 8}
                  y={yTop(i) + rowH / 2 + 3}
                  textAnchor="end"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  fill="var(--color-ink-faint)"
                >
                  {formatStrike(s.strike)}
                </text>
              )}
              {/* hover hit area across the full row */}
              <rect
                x={0}
                y={yTop(i)}
                width={W}
                height={rowH}
                fill="transparent"
                onMouseEnter={() =>
                  setHover({
                    row: s,
                    xPct: (x(s.gex) / W) * 100,
                    yPct: ((yTop(i) + rowH / 2) / H) * 100,
                  })
                }
              />
            </g>
          );
        })}

        {/* wall tags */}
        {callWall !== null && (
          <WallTag
            y={yForPrice(callWall)}
            label="Call wall"
            color="var(--color-pos)"
          />
        )}
        {putWall !== null && (
          <WallTag
            y={yForPrice(putWall)}
            label="Put wall"
            color="var(--color-neg)"
          />
        )}

        {/* flip */}
        {flipY !== null && (
          <g>
            <line
              x1={LEFT}
              y1={flipY}
              x2={W - RIGHT}
              y2={flipY}
              stroke="var(--color-accent)"
              strokeWidth={1}
              strokeDasharray="5 4"
            />
            <text
              x={LEFT + 6}
              y={flipY - 5}
              fontSize={10}
              fontFamily="var(--font-mono)"
              fill="var(--color-accent)"
            >
              Flip {formatStrike(flip as number)}
            </text>
          </g>
        )}

        {/* spot */}
        {spotY !== null && (
          <g>
            <line
              x1={LEFT}
              y1={spotY}
              x2={W - RIGHT}
              y2={spotY}
              stroke="var(--color-ink)"
              strokeWidth={1.25}
            />
            <text
              x={W - RIGHT + 6}
              y={spotY + 3}
              fontSize={10}
              fontFamily="var(--font-mono)"
              fill="var(--color-ink)"
            >
              Spot {formatStrike(spot)}
            </text>
          </g>
        )}
      </svg>

      {hover && (
        <div
          className="pointer-events-none absolute z-10 w-48 -translate-y-1/2 rounded-md border border-edge-strong bg-panel p-3 text-xs shadow-lg shadow-black/40"
          style={{
            left: `min(max(${hover.xPct}%, 12%), 72%)`,
            top: `${hover.yPct}%`,
          }}
        >
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="font-mono text-sm text-ink">
              {formatStrike(hover.row.strike)}
            </span>
            <span
              className={`font-mono ${
                hover.row.gex >= 0 ? "text-pos" : "text-neg"
              }`}
            >
              {formatDollars(hover.row.gex)}
            </span>
          </div>
          <dl className="space-y-0.5 font-mono text-ink-dim">
            <div className="flex justify-between">
              <dt>Call GEX</dt>
              <dd>{formatDollars(hover.row.callGex)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Put GEX</dt>
              <dd>{formatDollars(hover.row.putGex)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Call OI</dt>
              <dd>{hover.row.callOi.toLocaleString("en-US")}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Put OI</dt>
              <dd>{hover.row.putOi.toLocaleString("en-US")}</dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
}

function WallTag({
  y,
  label,
  color,
}: {
  y: number | null;
  label: string;
  color: string;
}) {
  if (y === null) return null;
  return (
    <text
      x={W - RIGHT + 6}
      y={y + 3}
      fontSize={10}
      fontFamily="var(--font-mono)"
      fill={color}
    >
      {label}
    </text>
  );
}

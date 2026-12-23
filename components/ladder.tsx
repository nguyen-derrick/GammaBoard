"use client";

import { useEffect, useRef, useState } from "react";
import { Pct } from "./pct";
import type { GexProfile } from "@/lib/gex";
import { calmIsAbove, formatLevel, formatPct, niceTicks, pctFrom, spread, zoneOf } from "@/lib/levels";

interface Tag {
  kind: "slow" | "price" | "tip" | "speed";
  level: number;
  label: string;
  fill: string;
  ink: string;
  text: string;
}

/**
 * The main picture: price runs up the side, a bar at each level is the
 * estimated pull there, and the four levels that matter are labelled.
 * The scale is fixed around the starting price so only the price moves.
 */
export function Ladder({ profile, baseSpot, market }: { profile: GexProfile; baseSpot: number; market: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [H, setH] = useState(424);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const seen = new ResizeObserver(() => setH(el.clientHeight));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  const { strikes, callWall, putWall, flip, spot } = profile;

  if (strikes.length === 0) {
    return (
      <div className="gb-ladder" ref={box}>
        <p className="inset-0 grid place-items-center p-6 text-center text-ink-dim">
          No contracts have this much time left. Choose another time.
        </p>
      </div>
    );
  }

  const walls = [callWall, putWall].filter((v): v is number => v !== null);
  const shown = flip !== null && Math.abs(flip / baseSpot - 1) < 0.09 ? [...walls, flip] : walls;
  const lo = Math.min(baseSpot * 0.93, ...shown.map((v) => v - baseSpot * 0.01));
  const hi = Math.max(baseSpot * 1.07, ...shown.map((v) => v + baseSpot * 0.01));
  const y = (price: number) => ((hi - price) / (hi - lo)) * H;

  const rows = strikes.filter((s) => s.strike > lo && s.strike < hi);
  const longest = Math.max(1, ...rows.map((s) => Math.abs(s.gex)));
  const gap = rows.slice(1).reduce((min, s, i) => Math.min(min, s.strike - rows[i].strike), Infinity);
  const barH = Math.max(3, Math.min(12, (Number.isFinite(gap) ? (gap / (hi - lo)) * H : 12) * 0.62));

  const flipInView = flip !== null && flip > lo && flip < hi;
  const calmAbove = calmIsAbove(profile);
  const zone = zoneOf(profile);

  const tags: Tag[] = [];
  if (callWall !== null)
    tags.push({ kind: "slow", level: callWall, label: "Slows Moves", fill: "var(--pos)", ink: "var(--on-pos)", text: "var(--pos-text)" });
  tags.push({ kind: "price", level: spot, label: `Price Now ${formatLevel(spot)}`, fill: "var(--brand)", ink: "var(--on-brand)", text: "" });
  if (flipInView)
    tags.push({ kind: "tip", level: flip, label: "Tipping Point", fill: "var(--s-panel)", ink: "var(--s-ink)", text: "var(--s-ink)" });
  if (putWall !== null)
    tags.push({ kind: "speed", level: putWall, label: "Speeds Up", fill: "var(--neg)", ink: "var(--on-neg)", text: "var(--neg-text)" });

  const tagY = spread(tags.map((t) => y(t.level)), 32, 46, H - 46);
  const keys = [...new Set(tags.map((t) => formatLevel(t.level)))].map((label) => ({
    label,
    level: tags.find((t) => formatLevel(t.level) === label)!.level,
    price: label === formatLevel(spot),
  }));
  const keyY = spread(keys.map((k) => y(k.level)), 17, 10, H - 10);
  const ticks = niceTicks(lo, hi, 8).filter((t) => {
    const at = y(t);
    return at > 12 && at < H - 12 && keyY.every((k) => Math.abs(k - at) > 16);
  });

  const describe = (level: number | null) =>
    level === null ? "not found" : `${formatLevel(level)} (${formatPct(pctFrom(spot, level))})`;

  return (
    <div
      className="gb-ladder"
      ref={box}
      role="img"
      aria-label={`${market} price ladder. Price now ${formatLevel(spot)}, in the ${zone} zone. Slow-Down Level ${describe(callWall)}. Tipping Point ${flip === null ? "none in range" : describe(flip)}. Speed-Up Level ${describe(putWall)}.`}
    >
      {flipInView ? (
        <>
          <div className="gb-tint" data-at="top" data-zone={calmAbove ? "calm" : "jumpy"} style={{ top: 0, height: y(flip) }}>
            <span>{calmAbove ? "Calm Zone" : "Jumpy Zone"}</span>
          </div>
          <div className="gb-tint" data-at="bottom" data-zone={calmAbove ? "jumpy" : "calm"} style={{ top: y(flip), height: H - y(flip) }}>
            <span>{calmAbove ? "Jumpy Zone" : "Calm Zone"}</span>
          </div>
        </>
      ) : (
        <div className="gb-tint" data-at="top" data-zone={zone} style={{ top: 0, height: H }}>
          <span>{zone === "calm" ? "Calm Zone" : "Jumpy Zone"}</span>
        </div>
      )}

      {ticks.map((t) => (
        <span key={t} className="gb-tick" style={{ top: y(t) }}>{formatLevel(t)}</span>
      ))}
      {keys.map((k, i) => (
        <span key={i} className="gb-key" style={{ top: keyY[i], color: k.price ? "var(--brand)" : undefined }}>{k.label}</span>
      ))}

      {callWall !== null && <div className="gb-reach" style={{ top: y(callWall) - 1, background: "var(--pos)" }} />}
      {putWall !== null && <div className="gb-reach" style={{ top: y(putWall) - 1, background: "var(--neg)" }} />}

      {rows.map((s) => {
        const strong = s.strike === callWall || s.strike === putWall;
        const color = s.gex >= 0 ? "var(--pos)" : "var(--neg)";
        return (
          <div key={s.strike} className="gb-row" style={{ top: y(s.strike) }}>
            <i
              style={{
                width: `${(Math.abs(s.gex) / longest) * 100}%`,
                height: strong ? Math.min(18, barH * 1.8) : barH,
                background: strong ? color : `color-mix(in srgb, ${color} 38%, var(--s-panel))`,
              }}
            />
          </div>
        );
      })}
      <div className="gb-axis" />

      {flipInView && <div className="gb-line" style={{ top: y(flip) - 1 }} />}
      <div className="gb-line" data-kind="price" style={{ top: y(spot) - 1 }} />

      <svg className="gb-leaders" height={H} aria-hidden="true">
        {tags.map((t, i) => (
          <path
            key={t.kind}
            d={`M0 ${y(t.level)}L16 ${tagY[i]}`}
            stroke={t.kind === "tip" ? "var(--s-dim)" : t.fill}
            strokeWidth={2}
          />
        ))}
      </svg>

      {tags.map((t, i) => (
        <div key={t.kind} className="gb-tag" data-kind={t.kind} style={{ top: tagY[i] }}>
          <b style={{ background: t.fill, color: t.ink, boxShadow: t.kind === "tip" ? "inset 0 0 0 1.5px var(--s-dim)" : undefined }}>{t.label}</b>
          {t.kind !== "price" && <Pct price={spot} level={t.level} color={t.text} />}
        </div>
      ))}
    </div>
  );
}

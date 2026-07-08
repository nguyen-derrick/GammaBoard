"use client";

import { useChain } from "./chain-provider";
import { formatDollars, formatStrike } from "@/lib/gex";

export function KpiRow() {
  const { profile } = useChain();
  const { netGex, flip, callWall, putWall, spot, strikes } = profile;

  const positive = netGex >= 0;
  const aboveFlip = flip !== null ? spot > flip : positive;
  const wallGex = (strike: number | null) =>
    strike === null
      ? null
      : strikes.find((s) => s.strike === strike)?.gex ?? null;

  const callWallGex = wallGex(callWall);
  const putWallGex = wallGex(putWall);

  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Kpi
        label="Net GEX / 1% move"
        value={formatDollars(netGex)}
        tone={positive ? "pos" : "neg"}
        sub={positive ? "Positive gamma regime" : "Negative gamma regime"}
      />
      <Kpi
        label="Gamma flip"
        value={flip !== null ? formatStrike(flip) : "None in range"}
        tone="plain"
        sub={
          flip !== null
            ? aboveFlip
              ? "Spot above flip: hedging dampens moves"
              : "Spot below flip: hedging amplifies moves"
            : "Net gamma keeps one sign across the range"
        }
      />
      <Kpi
        label="Call wall"
        value={callWall !== null ? formatStrike(callWall) : "n/a"}
        tone="pos"
        sub={
          callWallGex !== null
            ? `${formatDollars(callWallGex)} at strike · likely resistance`
            : "No positive strikes"
        }
      />
      <Kpi
        label="Put wall"
        value={putWall !== null ? formatStrike(putWall) : "n/a"}
        tone="neg"
        sub={
          putWallGex !== null
            ? `${formatDollars(putWallGex)} at strike · likely support`
            : "No negative strikes"
        }
      />
    </section>
  );
}

function Kpi({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone: "pos" | "neg" | "plain";
}) {
  return (
    <div className="rounded-lg border border-edge bg-panel/60 p-4">
      <div className="text-xs text-ink-faint">{label}</div>
      <div
        className={`mt-1.5 font-mono text-2xl tracking-tight ${
          tone === "pos"
            ? "text-pos"
            : tone === "neg"
              ? "text-neg"
              : "text-ink"
        }`}
      >
        {value}
      </div>
      <div className="mt-1.5 text-xs leading-snug text-ink-dim">{sub}</div>
    </div>
  );
}

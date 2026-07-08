"use client";

import { useChain } from "@/components/chain-provider";
import { Controls } from "@/components/controls";
import { CumulativeChart } from "@/components/cumulative-chart";
import { formatDollars, formatStrike } from "@/lib/gex";

export default function CumulativePage() {
  const { profile } = useChain();
  const { flip, netGex, spot } = profile;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-medium tracking-tight text-ink">
          Cumulative GEX across strikes
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-dim">
          Summing per-strike GEX from the lowest strike upward. The circle
          marks where this curve crosses zero; the dashed line is the true
          gamma flip, the spot level where dealers&apos; net gamma would change
          sign. On calm days the two nearly agree; on put-heavy days only the
          flip survives.
        </p>
      </div>

      <Controls />

      <section className="rounded-lg border border-edge bg-panel/60 p-4">
        <CumulativeChart profile={profile} />
      </section>

      <section className="rounded-lg border border-edge bg-panel/40 p-4 text-sm leading-relaxed text-ink-dim">
        {flip !== null ? (
          <p>
            Net dealer gamma changes sign at{" "}
            <span className="font-mono text-accent">{formatStrike(flip)}</span>
            . With spot at{" "}
            <span className="font-mono text-ink">{formatStrike(spot)}</span>{" "}
            and net GEX at{" "}
            <span className={`font-mono ${netGex >= 0 ? "text-pos" : "text-neg"}`}>
              {formatDollars(netGex)}
            </span>
            , dealers are net {netGex >= 0 ? "long" : "short"} gamma:{" "}
            {netGex >= 0
              ? "their hedging sells rallies and buys dips, which compresses realized volatility."
              : "their hedging buys rallies and sells dips, which feeds trends and widens realized volatility."}
          </p>
        ) : (
          <p>
            Net dealer gamma keeps one sign across the whole strike range, so
            there is no flip level on the board: the entire visible profile is{" "}
            {netGex >= 0 ? "positive" : "negative"} gamma territory.
          </p>
        )}
      </section>
    </div>
  );
}

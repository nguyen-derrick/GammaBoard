"use client";

import { useChain } from "@/components/chain-provider";
import { Controls } from "@/components/controls";
import { GexChart } from "@/components/gex-chart";
import { KpiRow } from "@/components/kpi-row";

export default function DashboardPage() {
  const { profile, sourceLabel } = useChain();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-medium tracking-tight text-ink">
            Dealer gamma exposure by strike
          </h1>
          <p className="mt-1 text-sm text-ink-dim">{sourceLabel}</p>
        </div>
        <div className="flex items-center gap-4 text-xs text-ink-dim">
          <span className="flex items-center gap-1.5">
            <i className="inline-block h-2.5 w-2.5 rounded-[2px] bg-pos" />
            Positive GEX
          </span>
          <span className="flex items-center gap-1.5">
            <i className="inline-block h-2.5 w-2.5 rounded-[2px] bg-neg" />
            Negative GEX
          </span>
        </div>
      </div>

      <Controls />
      <KpiRow />

      <section className="rounded-lg border border-edge bg-panel/60 p-4">
        <GexChart profile={profile} />
      </section>

      <p className="rounded-lg border border-edge bg-panel/40 p-4 text-xs leading-relaxed text-ink-dim">
        <span className="text-ink">Positioning assumption.</span> This board
        uses the standard public convention: call open interest counts as
        positive dealer gamma, put open interest as negative, because dealers
        typically hold the calls customers sell and are short the puts
        customers buy. Real dealer books depend on trade direction data this
        convention cannot see, so treat levels as structure, not gospel. GEX is
        quoted in dollars per 1% move in spot.
      </p>
    </div>
  );
}

"use client";

import type { Pick } from "./heat-panel";
import { Pct } from "./pct";
import { COLUMN_LABEL, explainCell, formatCell, heatLevel, heatUnit, sameDistance, strongest, type HeatRow, type MarketView } from "@/lib/heatmap";
import { pctFrom } from "@/lib/levels";

/** One plain sentence and the facts for the cell being pointed at. */
export function Readout({ markets, pick }: { markets: MarketView[]; pick: Pick }) {
  const view = markets.find((m) => m.id === pick.market) ?? markets[0];
  const row = view.heat.find((r) => r.strike === pick.strike) ?? strongest(view);
  if (!row) return null;
  const cell = row[pick.column];
  const max = Math.abs(strongest(view)?.total.gex ?? 0);
  const unit = heatUnit(max);
  return (
    <div className="gb-readout" data-sign={heatLevel(cell.gex, max) === 0 ? "none" : cell.gex > 0 ? "pos" : "neg"}>
      <p>
        <b>{view.name}{pick.column !== "total" && `, ${COLUMN_LABEL[pick.column]}`}:</b> {explainCell(cell, row.strike, max)}
      </p>
      <dl className="num">
        <div><dt>Pull</dt><dd>{formatCell(cell.gex, unit.size)} {unit.word.slice(0, -1)}</dd></div>
        <div><dt>From Price</dt><dd><Pct price={view.spot} level={row.strike} color="var(--s-ink)" /></dd></div>
        <div><dt>Open Calls</dt><dd>{cell.callOi.toLocaleString("en-US")}</dd></div>
        <div><dt>Open Puts</dt><dd>{cell.putOi.toLocaleString("en-US")}</dd></div>
      </dl>
    </div>
  );
}

const nearest = (m: MarketView, pct: number) =>
  m.heat.reduce<HeatRow | null>((best, r) => (best === null || Math.abs(pctFrom(m.spot, r.strike) - pct) < Math.abs(pctFrom(m.spot, best.strike) - pct) ? r : best), null);

/** For each other market, the strike at the same distance from its price. 0 rows means any strike. */
export function twins(markets: MarketView[], pick: Pick, rows: number): Record<string, number | null> {
  const view = markets.find((m) => m.id === pick.market);
  if (!view) return {};
  const pct = pctFrom(view.spot, pick.strike);
  return Object.fromEntries(markets.filter((m) => m !== view).map((m) => [m.id, (rows > 0 ? sameDistance(m, pct, rows) : nearest(m, pct))?.strike ?? null]));
}

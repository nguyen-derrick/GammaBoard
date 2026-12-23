"use client";

import { useChain } from "./chain-provider";
import { BackToSample, DayPicker, MarketPicker, TimeLeftPicker } from "./pickers";
import { PriceMover } from "./price-mover";
import { RunningTotalChart } from "./running-total-chart";
import { formatDollars } from "@/lib/gex";
import { formatLevel } from "@/lib/levels";

export function RunningTotal() {
  const { current, imported, scenarioBlurb } = useChain();
  const { profile } = current;
  const { netGex, flip, cumCross } = profile;
  const calm = netGex >= 0;

  return (
    <section className="s-card gb-board" aria-label="Running Total">
      <div className="gb-bar">
        {!imported && <MarketPicker />}
        <DayPicker />
        <p className="gb-note">{scenarioBlurb}</p>
        <BackToSample />
      </div>
      <div className="p-4 min-[900px]:p-5">
        <h2 className="s-h2">
          The Total Ends at <span className={calm ? "text-pos" : "text-neg"}>{formatDollars(netGex)}</span>, on the {calm ? "Calm" : "Jumpy"} Side
        </h2>
        <p className="s-sub mt-1">Estimated amount big trading firms may need to buy or sell for each 1% move in price.</p>
        <div className="mt-3"><RunningTotalChart profile={profile} /></div>
        <ul className="gb-legend">
          <li><i style={{ background: "var(--pos)" }} />Calm Side</li>
          <li><i style={{ background: "var(--neg)" }} />Jumpy Side</li>
          <li><i data-line="" />Price Now</li>
          <li><i data-line="dash" />Tipping Point</li>
          <li><i style={{ borderRadius: 99, boxShadow: "inset 0 0 0 3px var(--s-ink)" }} />Total Crosses Zero</li>
        </ul>
        <p className="mt-4 max-w-[80ch] leading-relaxed text-ink-dim">
          <b className="font-semibold text-ink">Why two crossing points?</b>{" "}
          {cumCross === null
            ? "This total never crosses zero here."
            : `This quick method crosses zero at ${formatLevel(cumCross)}.`}{" "}
          {flip === null
            ? "The full method, which prices every contract again at each possible price, finds no tipping point in range either way."
            : `The full method prices every contract again at each possible price, and puts the tipping point at ${formatLevel(flip)}. The Price Levels page uses the full method.`}
        </p>
      </div>
      <div className="gb-move">
        <PriceMover label="Move the Price" />
        <TimeLeftPicker />
      </div>
    </section>
  );
}

"use client";

import { useId } from "react";
import { ArrowCounterClockwise, Play, Stop } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import { MOVE_LIMIT, MOVE_STEP } from "@/lib/heatmap";
import { formatPct } from "@/lib/levels";

/** Drag the price, or press play to walk it across the tipping points. */
export function PriceMover({ label }: { label?: string }) {
  const { move, setMove, markets } = useChain();
  const id = useId();
  return (
    <div className="gb-slide">
      <div>
        <div className="gb-top">
          <label htmlFor={id}>{label ?? (markets.length > 1 ? "Move All Three Prices" : "Move the Price")}</label>
          <output htmlFor={id} className="num">{formatPct(move)}</output>
        </div>
        <input
          id={id}
          type="range"
          min={-MOVE_LIMIT}
          max={MOVE_LIMIT}
          step={MOVE_STEP}
          value={move}
          aria-valuetext={`${formatPct(move)} from the starting price`}
          onChange={(e) => setMove(Number(e.target.value))}
        />
      </div>
      <PlayButton />
    </div>
  );
}

/** Plays the move, stops it, or puts the prices back. */
export function PlayButton() {
  const { move, setMove, playing, play, stop, target } = useChain();
  return playing ? (
    <button type="button" className="s-btn s-btn-main" onClick={stop}>
      <Stop size={17} weight="fill" aria-hidden /> Stop
    </button>
  ) : move !== 0 ? (
    <button type="button" className="s-btn s-btn-main" onClick={() => setMove(0)}>
      <ArrowCounterClockwise size={17} weight="bold" aria-hidden /> Back to Start
    </button>
  ) : (
    <button type="button" className="s-btn s-btn-main" onClick={play}>
      <Play size={17} weight="fill" aria-hidden /> {target < 0 ? "Play a Price Drop" : "Play a Price Rise"}
    </button>
    );
}

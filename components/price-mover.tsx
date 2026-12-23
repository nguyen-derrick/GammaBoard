"use client";

import { useId } from "react";
import { ArrowCounterClockwise, Play, Stop } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import { formatPct } from "@/lib/levels";

/** Drag the price, or press play to see the morning again. */
export function PriceMover({ label }: { label?: string }) {
  const { move, setMove, markets, reach, imported } = useChain();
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
          min={-reach.limit}
          max={reach.limit}
          step={reach.step}
          value={move}
          aria-valuetext={`${formatPct(move)} from ${imported ? "the starting price" : "the real one"}`}
          onChange={(e) => setMove(Number(e.target.value))}
        />
      </div>
      <PlayButton />
    </div>
  );
}

/** Replays the morning, stops it, or puts a moved price back. */
export function PlayButton() {
  const { move, setMove, playing, replay, stop, imported } = useChain();
  if (playing) return (
    <button type="button" className="s-btn s-btn-main" onClick={stop}>
      <Stop size={17} weight="fill" aria-hidden /> Skip to the End
    </button>
  );
  if (move !== 0 || imported) return (
    <button type="button" className="s-btn s-btn-main" disabled={move === 0} onClick={() => setMove(0)}>
      <ArrowCounterClockwise size={17} weight="bold" aria-hidden /> Reset the Price
    </button>
  );
  return (
    <button type="button" className="s-btn s-btn-main" onClick={replay}>
      <Play size={17} weight="fill" aria-hidden /> Replay the Morning
    </button>
  );
}

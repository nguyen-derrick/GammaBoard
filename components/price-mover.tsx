"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowCounterClockwise, Play, Stop } from "@phosphor-icons/react";
import { useChain } from "./chain-provider";
import { TimeLeftPicker } from "./pickers";
import { formatLevel, playTarget } from "@/lib/levels";

const FRAME_MS = 50;
const FRAMES = 70;

/** Drag the price, or press play to walk it across the tipping point. */
export function PriceMover() {
  const { ticker, scenario, expiryFilter, imported, spot, baseSpot, range, spotOverride, setSpotOverride, profile } = useChain();
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setPlaying(false);
  };

  // A new market, day or data set ends any walk in progress.
  useEffect(() => stop, [ticker, scenario, expiryFilter, imported]);

  const target = playTarget(baseSpot, profile.flip, range);

  const play = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSpotOverride(target);
      return;
    }
    let frame = 0;
    setPlaying(true);
    timer.current = setInterval(() => {
      frame += 1;
      const steps = Math.round(((target - baseSpot) * (frame / FRAMES)) / range.step);
      setSpotOverride(Number((baseSpot + steps * range.step).toFixed(6)));
      if (frame >= FRAMES) stop();
    }, FRAME_MS);
  };

  const moved = spotOverride !== null && spotOverride !== baseSpot;

  return (
    <div className="gb-move">
      <div className="gb-slide">
        <div>
          <div className="gb-top">
            <label htmlFor="price">Move the Price</label>
            <output htmlFor="price" className="num">{formatLevel(spot)}</output>
          </div>
          <input
            id="price"
            type="range"
            min={range.min}
            max={range.max}
            step={range.step}
            value={spot}
            aria-valuetext={formatLevel(spot)}
            onChange={(e) => {
              stop();
              setSpotOverride(Number(e.target.value));
            }}
          />
        </div>
        {playing ? (
          <button type="button" className="s-btn s-btn-main" onClick={stop}>
            <Stop size={17} weight="fill" aria-hidden /> Stop
          </button>
        ) : moved ? (
          <button type="button" className="s-btn s-btn-main" onClick={() => setSpotOverride(null)}>
            <ArrowCounterClockwise size={17} weight="bold" aria-hidden /> Back to {formatLevel(baseSpot)}
          </button>
        ) : (
          <button type="button" className="s-btn s-btn-main" onClick={play}>
            <Play size={17} weight="fill" aria-hidden /> {target < baseSpot ? "Play a Price Drop" : "Play a Price Rise"}
          </button>
        )}
      </div>
      <TimeLeftPicker />
    </div>
  );
}

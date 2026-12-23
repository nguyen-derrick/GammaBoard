"use client";

import { useEffect, useState } from "react";
import { useChain } from "./chain-provider";
import { Ladder } from "./ladder";
import { Pct } from "./pct";
import { PickerBar } from "./pickers";
import { PriceMover } from "./price-mover";
import { formatLevel, readPicture } from "@/lib/levels";

/** The answer: one sentence, the price ladder and the three levels. */
export function Board() {
  const { profile, baseSpot, market } = useChain();
  const { callWall, putWall, flip, spot } = profile;
  const reading = readPicture(profile);
  const calm = reading.zone === "calm";

  return (
    <section className="s-card gb-board gb-home" aria-label="Price Levels">
      <PickerBar />
      <div className="gb-main">
        <div className="gb-reading">
          <div className="gb-zone" data-zone={reading.zone}>
            <ZoneIcon calm={calm} />
            <p><b>{reading.name}:</b> {reading.text}</p>
          </div>
          <Spoken text={`${reading.name}: ${reading.text}`} />
        </div>

        <div className="gb-ladder-wrap">
          <Ladder profile={profile} baseSpot={baseSpot} market={market} />
        </div>

        <div className="gb-list">
          <ul>
            <Level
              name="Slow-Down Level" trader="call wall" color="var(--pos)" text="var(--pos-text)" price={spot} level={callWall}
              about="Moves tend to lose steam near this price."
            />
            <Level
              name="Tipping Point" trader="gamma flip" color="var(--s-dim)" text="var(--s-ink)" price={spot} level={flip} about="The line between a calm market and a jumpy one."
            />
            <Level
              name="Speed-Up Level" trader="put wall" color="var(--neg)" text="var(--neg-text)" price={spot} level={putWall}
              about="Moves may pick up speed near this price."
            />
          </ul>
        </div>
      </div>
      <PriceMover />
    </section>
  );
}

function Level({ name, trader, color, text, price, level, about }: {
  name: string; trader: string; color: string; text: string; price: number; level: number | null; about: string;
}) {
  return (
    <li>
      <h3>
        <i style={{ background: color }} aria-hidden="true" />
        {name}
        <small>Traders say “{trader}”</small>
      </h3>
      <div className="gb-fig">
        {level === null ? (
          <strong>None in Range</strong>
        ) : (
          <>
            <strong>{formatLevel(level)}</strong>
            <Pct price={price} level={level} color={text} />
          </>
        )}
      </div>
      <p>{about}</p>
    </li>
  );
}

/** Screen readers hear the sentence once the price settles, not every step. */
function Spoken({ text }: { text: string }) {
  const [said, setSaid] = useState("");
  const [first] = useState(text);
  useEffect(() => {
    if (text === first && said === "") return;
    const wait = setTimeout(() => setSaid(text), 700);
    return () => clearTimeout(wait);
  }, [text, first, said]);
  return <p className="sr-only" role="status">{said}</p>;
}

/** A gentle wave for calm, a sharp zigzag for jumpy. */
function ZoneIcon({ calm }: { calm: boolean }) {
  return (
    <svg viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="10" fill="currentColor" />
      <path
        d={calm ? "M6 18c3.7-4 7.300-4 11 0s7.300 4 11 0" : "M6 20l4.500-9 5 14 5-16 4 12 3.500-5"}
        fill="none" stroke="var(--s-panel)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  );
}

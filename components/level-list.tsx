import { Pct } from "./pct";
import type { GexProfile } from "@/lib/gex";
import { formatLevel } from "@/lib/levels";

/** The three levels in words, plain name first and trader term second. */
export function LevelList({ profile }: { profile: GexProfile }) {
  const { callWall, putWall, flip, spot } = profile;
  return (
    <div className="gb-list">
      <ul>
        <Level name="Slow-Down Level" trader="call wall" color="var(--pos)" text="var(--pos-text)" price={spot} level={callWall} about="Moves tend to lose steam near this price." />
        <Level name="Tipping Point" trader="gamma flip" color="var(--s-dim)" text="var(--s-ink)" price={spot} level={flip} about="The line between a calm market and a jumpy one." />
        <Level name="Speed-Up Level" trader="put wall" color="var(--neg)" text="var(--neg-text)" price={spot} level={putWall} about="Moves may pick up speed near this price." />
      </ul>
    </div>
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
        {level === null ? <strong>None in Range</strong> : (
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

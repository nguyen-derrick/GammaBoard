import { Pct } from "./pct";
import type { GexProfile } from "@/lib/gex";
import { formatLevel } from "@/lib/levels";

/** The three levels in words, each with what it does. */
export function LevelList({ profile }: { profile: GexProfile }) {
  const { callWall, putWall, flip, spot } = profile;
  return (
    <div className="gb-list">
      <ul>
        <Level name="Call Wall" note="Slows Moves" color="var(--pos)" text="var(--pos-text)" price={spot} level={callWall} about="Calls outweigh puts the most here, so moves tend to lose steam." />
        <Level name="Tipping Point" note="Gamma Flip" color="var(--s-dim)" text="var(--s-ink)" price={spot} level={flip} about="Where the total pull switches sides." />
        <Level name="Put Wall" note="Speeds Moves Up" color="var(--neg)" text="var(--neg-text)" price={spot} level={putWall} about="Puts outweigh calls the most here, so moves may pick up speed." />
      </ul>
    </div>
  );
}

function Level({ name, note, color, text, price, level, about }: {
  name: string; note: string; color: string; text: string; price: number; level: number | null; about: string;
}) {
  return (
    <li>
      <h3>
        <i style={{ background: color }} aria-hidden="true" />
        {name}
        <small>{note}</small>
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

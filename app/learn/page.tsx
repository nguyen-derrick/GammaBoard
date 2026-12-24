import type { Metadata } from "next";
import Link from "next/link";
import { Intro } from "@/components/shell";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = pageMeta(
  "How to Read the Heatmaps",
  "Three short ideas that explain how calls and puts can slow the market down or speed it up."
);

const WORDS: [string, string][] = [
  ["Call", "A contract that gains when the price rises."],
  ["Put", "A contract that gains when the price falls."],
  ["Call Wall", "Where calls outweigh puts the most. Moves may slow here."],
  ["Put Wall", "Where puts outweigh calls the most. Moves may speed up here."],
  ["Tipping Point", "Where the total pull switches sides. Also called the gamma flip."],
  ["Pull", "Trading for each 1% move. Also called gamma exposure, or GEX."],
  ["Expiry", "The day a batch of options runs out, usually the third Friday of the month. Also called OpEx."],
  ["VIX", "The size of swings that option prices expect over a year."],
];

const LIMITS: [string, string][] = [
  ["It describes the size of moves, not the direction.", "The heatmaps say how a market may behave near a price, never where it goes next."],
  ["It relies on one common assumption.", "Calls are counted as slowing moves and puts as speeding them up. Public data does not reveal who holds which side."],
  ["It opens on one real day, with modelled contracts.", "Prices are from December 23, 2026, 9:30 AM to 4 PM. The contracts are built to fit the pattern that morning, and real option data can be loaded on the Price Levels page."],
  ["The forecast is a range, not a promise.", "It is built from past moves since 1990, up to two years long, scaled to the swings expected now. A rare event can land outside it."],
];

export default function LearnPage() {
  return (
    <>
      <Intro title="How to Read the Heatmaps" actions={<Link href="/" className="s-btn s-btn-main">See the Price Levels</Link>}>
        Three short ideas behind how calls and puts move the market.
      </Intro>

      <div className="grid gap-5 min-[900px]:grid-cols-3">
        <Idea title="1. Every Option Needs Balancing" picture={<Balance />}>
          An option is a contract to buy or sell later at a set price. The firms on the other side don’t want to bet, so they trade the market itself to stay balanced. The more contracts at a price, the more they may need to trade near it.
        </Idea>
        <Idea title="2. Calls Slow, Puts Speed Up" picture={<Sides />}>
          Where calls lead, firms tend to trade against the move, which may keep swings small. Where puts lead, they tend to trade with the move, which may make swings bigger.
        </Idea>
        <Idea title="3. Busy Prices Hold On" picture={<Settle />}>
          Near the Call Wall, each push away tends to meet trading that pulls it back. The effect is often strongest just before contracts end, and can fade once they do.
        </Idea>
      </div>

      <div className="mt-5 grid gap-5 pb-10 min-[900px]:grid-cols-[1.35fr_1fr]">
        <section className="s-card">
          <h2>Words to Know</h2>
          <dl className="mt-2">
            {WORDS.map(([word, means]) => (
              <div key={word} className="grid gap-x-4 border-t border-edge py-3 first:border-0 sm:grid-cols-[136px_1fr]">
                <dt className="font-semibold">{word}</dt>
                <dd className="text-ink-dim">{means}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="s-card">
          <h2>What to Keep in Mind</h2>
          <ul className="mt-2">
            {LIMITS.map(([title, text]) => (
              <li key={title} className="border-t border-edge py-3 leading-relaxed text-ink-dim [text-wrap:pretty] first:border-0">
                <b className="block font-semibold text-ink">{title}</b> {text}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

function Idea({ title, picture, children }: { title: string; picture: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="s-card flex flex-col">
      <div className="mb-4 grid h-[170px] place-items-center rounded-xl bg-[var(--stage)] px-4">{picture}</div>
      <h2>{title}</h2>
      <p className="mt-2 leading-relaxed text-ink-dim [text-wrap:pretty]">{children}</p>
    </section>
  );
}

/* Small pictures. HTML text, so words stay readable at any width. */

function Balance() {
  return (
    <div className="w-full max-w-[280px]" role="img" aria-label="Contracts on one side, a firm's own trades on the other, kept level">
      <div className="flex items-end justify-between gap-3 px-1 text-center text-sm font-semibold">
        <span className="flex-1 rounded-lg bg-[var(--brand)] py-2.5 text-[var(--on-brand)]">Contracts</span>
        <span className="flex-1 rounded-lg border-2 border-[var(--brand)] bg-panel py-2 text-brand">Firm’s Trades</span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-edge-strong" />
      <svg viewBox="0 0 40 24" className="mx-auto h-7 w-12" aria-hidden="true"><path d="M20 0l17 24H3z" fill="var(--s-edge-2)" /></svg>
    </div>
  );
}

function Sides() {
  const rows = [
    { name: "Calls Lead", bg: "var(--slow-soft)", color: "var(--pos)", text: "text-pos", firm: "Firms Sell", d: "M12 3v18M5 14l7 7 7-7" },
    { name: "Puts Lead", bg: "var(--fast-soft)", color: "var(--neg)", text: "text-neg", firm: "Firms Buy", d: "M12 21V3M5 10l7-7 7 7" },
  ];
  return (
    <div className="grid w-full max-w-[300px] grid-cols-2 gap-2 text-center text-[13px]" role="img" aria-label="When the price rises, firms tend to sell where calls lead and buy where puts lead">
      {rows.map((r) => (
        <div key={r.name} className="rounded-xl px-1 py-3" style={{ background: r.bg }}>
          <b className={`block text-sm font-semibold ${r.text}`}>{r.name}</b>
          <div className="mt-2 flex justify-center gap-3">
            <Arrow d="M12 21V3M5 10l7-7 7 7" color="var(--s-dim)" />
            <Arrow d={r.d} color={r.color} />
          </div>
          <span className="mt-2 block leading-snug text-ink-dim">Price Rises,<br />{r.firm}</span>
        </div>
      ))}
    </div>
  );
}

function Arrow({ d, color }: { d: string; color: string }) {
  return <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true"><path d={d} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function Settle() {
  return (
    <div className="w-full max-w-[290px]" role="img" aria-label="A price swinging less and less as it settles near a busy level">
      <div className="mb-1 flex items-center justify-between text-[13px]">
        <span className="text-ink-dim">Price</span>
        <b className="rounded-lg bg-[var(--pos)] px-2.5 py-1 font-semibold text-[var(--on-pos)]">Busy Level</b>
      </div>
      <svg viewBox="0 0 290 86" className="block w-full" aria-hidden="true">
        <path d="M0 43h290" stroke="var(--pos)" strokeWidth="2" strokeDasharray="6 5" />
        <path d="M2 6c26 0 30 72 60 72s32-62 60-62 30 48 56 48 28-32 50-32 24 11 50 11" fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="280" cy="43" r="6" fill="var(--brand)" stroke="var(--stage)" strokeWidth="3" />
      </svg>
      <div className="mt-1 flex justify-between text-[13px] text-ink-dim"><span>Days Before</span><span>Contracts End</span></div>
    </div>
  );
}

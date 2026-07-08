import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Learn · GammaBoard",
};

export default function LearnPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-12">
      <header>
        <h1 className="text-2xl font-medium tracking-tight text-ink">
          What this board is telling you
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-dim">
          Market makers sell options to the market and hedge the risk with
          stock. That hedging is mechanical, so when you know roughly what they
          hold, you know roughly what they must do. Three ideas cover most of
          it.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-base font-medium text-ink">
          1. Gamma is the speed of a hedge
        </h2>
        <p className="text-sm leading-relaxed text-ink-dim">
          An option&apos;s delta says how much stock offsets it right now.
          Gamma says how fast that delta changes as the index moves. A dealer
          who is long options gains delta as the market rises and loses it as
          the market falls, and must trade the index in the opposite direction
          to stay flat. A dealer who is short options has it backwards: the
          hedge chases the market instead of leaning against it.
        </p>
        <p className="text-sm leading-relaxed text-ink-dim">
          GEX (gamma exposure) just adds this up across every strike, weighted
          by open interest, to estimate which side dealers are on and how big
          the mechanical flow is.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-medium text-ink">
          2. The flip point divides two very different markets
        </h2>
        <p className="text-sm leading-relaxed text-ink-dim">
          Put-heavy strikes sit below the market, call-heavy strikes above.
          Because gamma concentrates wherever spot is, dealers&apos; net gamma
          depends on where the index trades: negative down in put territory,
          positive up among the calls. The level where the sign changes is the
          gamma flip.
        </p>
        <RegimeDiagram />
        <p className="text-sm leading-relaxed text-ink-dim">
          Above the flip, dealers are net long gamma: rallies force them to
          sell and dips force them to buy. Their flow leans against price, so
          moves stall and chop. Below the flip they are net short gamma:
          rallies force buying and dips force selling. The same flow now
          amplifies price, which is why negative-gamma days trend hard and feel
          slippery.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-medium text-ink">
          3. Big strikes act like magnets and walls
        </h2>
        <p className="text-sm leading-relaxed text-ink-dim">
          The largest positive-GEX strike (the call wall) and largest
          negative-GEX strike (the put wall) carry the most hedging pressure.
          Near a heavy strike in positive gamma, every push away from it gets
          faded by dealer flow, so price gets pinned, most visibly on
          expiration days when gamma at that strike is at its peak.
        </p>
        <PinDiagram />
        <p className="text-sm leading-relaxed text-ink-dim">
          This is also why OPEX matters: when a big monthly expiration rolls
          off, the OI behind these levels vanishes overnight, dealer hedges
          unwind, and a market that was pinned can suddenly travel. The OPEX
          scenario on the dashboard shows it: filter out the monthly bucket and
          watch the walls shrink and the flip move.
        </p>
      </section>

      <section className="space-y-3 border-t border-edge pt-8">
        <h2 className="text-base font-medium text-ink">Honest limitations</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-dim">
          <li>
            Open interest does not reveal who is long. The call-positive /
            put-negative convention is a decent prior, not the truth; heavy
            customer call buying inverts it.
          </li>
          <li>
            This demo runs on a synthetic chain shaped like real SPX
            positioning (round-number OI, put skew, call walls). A production
            version needs an OPRA-derived feed.
          </li>
          <li>
            GEX describes mechanical flow, not direction. It says how the
            market is likely to move, never where.
          </li>
        </ul>
      </section>
    </article>
  );
}

/* Two small instructional diagrams. Pure geometry, same palette as charts. */

function RegimeDiagram() {
  return (
    <svg
      viewBox="0 0 640 200"
      className="w-full rounded-lg border border-edge bg-panel/60"
      role="img"
      aria-label="Above the flip dealer hedging dampens moves, below it hedging amplifies them"
    >
      <line x1={320} y1={24} x2={320} y2={176} stroke="var(--color-edge-strong)" strokeDasharray="5 4" />
      <text x={320} y={16} textAnchor="middle" fontSize={11} fontFamily="var(--font-mono)" fill="var(--color-accent)">
        gamma flip
      </text>

      {/* left: negative gamma */}
      <text x={160} y={52} textAnchor="middle" fontSize={12} fill="var(--color-neg)">
        below flip · short gamma
      </text>
      <text x={160} y={70} textAnchor="middle" fontSize={10} fill="var(--color-ink-faint)">
        hedge trades with the move
      </text>
      <line x1={100} y1={120} x2={150} y2={120} stroke="var(--color-ink-dim)" strokeWidth={2} markerEnd="url(#arrow-dim)" />
      <line x1={160} y1={120} x2={225} y2={120} stroke="var(--color-neg)" strokeWidth={2} markerEnd="url(#arrow-neg)" />
      <text x={160} y={148} textAnchor="middle" fontSize={10} fill="var(--color-ink-faint)">
        price move, then dealer flow: same direction
      </text>

      {/* right: positive gamma */}
      <text x={480} y={52} textAnchor="middle" fontSize={12} fill="var(--color-pos)">
        above flip · long gamma
      </text>
      <text x={480} y={70} textAnchor="middle" fontSize={10} fill="var(--color-ink-faint)">
        hedge trades against the move
      </text>
      <line x1={420} y1={120} x2={470} y2={120} stroke="var(--color-ink-dim)" strokeWidth={2} markerEnd="url(#arrow-dim)" />
      <line x1={545} y1={120} x2={490} y2={120} stroke="var(--color-pos)" strokeWidth={2} markerEnd="url(#arrow-pos)" />
      <text x={480} y={148} textAnchor="middle" fontSize={10} fill="var(--color-ink-faint)">
        price move, then dealer flow: opposite direction
      </text>

      <defs>
        <marker id="arrow-dim" viewBox="0 0 8 8" refX={7} refY={4} markerWidth={6} markerHeight={6} orient="auto">
          <path d="M0,0L8,4L0,8Z" fill="var(--color-ink-dim)" />
        </marker>
        <marker id="arrow-neg" viewBox="0 0 8 8" refX={7} refY={4} markerWidth={6} markerHeight={6} orient="auto">
          <path d="M0,0L8,4L0,8Z" fill="var(--color-neg)" />
        </marker>
        <marker id="arrow-pos" viewBox="0 0 8 8" refX={7} refY={4} markerWidth={6} markerHeight={6} orient="auto">
          <path d="M0,0L8,4L0,8Z" fill="var(--color-pos)" />
        </marker>
      </defs>
    </svg>
  );
}

function PinDiagram() {
  return (
    <svg
      viewBox="0 0 640 190"
      className="w-full rounded-lg border border-edge bg-panel/60"
      role="img"
      aria-label="Price oscillating toward a high open interest strike as expiration approaches"
    >
      {/* the big OI strike */}
      <line x1={60} y1={95} x2={580} y2={95} stroke="var(--color-accent)" strokeWidth={1} strokeDasharray="5 4" />
      <text x={70} y={84} fontSize={10} fontFamily="var(--font-mono)" fill="var(--color-accent)">
        6,800 · heaviest OI strike
      </text>

      {/* decaying oscillation toward the strike */}
      <path
        d="M70,40 C120,40 130,150 180,150 C230,150 240,55 290,55 C340,55 350,132 400,132 C450,132 460,72 510,72 C545,72 560,95 580,95"
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth={1.75}
      />
      <circle cx={580} cy={95} r={4} fill="var(--color-accent)" />
      <text x={520} y={170} fontSize={10} fill="var(--color-ink-faint)" textAnchor="middle">
        expiration
      </text>
      <text x={100} y={170} fontSize={10} fill="var(--color-ink-faint)" textAnchor="middle">
        days before
      </text>
      <text x={320} y={30} fontSize={11} fill="var(--color-ink-dim)" textAnchor="middle">
        every excursion meets opposing hedge flow, so swings decay into the strike
      </text>
    </svg>
  );
}

# GammaBoard

Options market structure dashboard. Visualizes dealer gamma exposure (GEX) across strikes for SPX, SPY, and QQQ, finds the gamma flip point and the call/put walls, and explains what the positioning means for intraday behavior.

- **Dashboard**: GEX-by-strike profile with flip, walls and spot annotated, live spot slider, expiry filter, scenario presets
- **Cumulative**: cumulative GEX curve with the zero cross
- **Learn**: plain-language explainer of gamma, the flip, and pinning

## Stack

Next.js (App Router) + TypeScript + Tailwind v4. All math lives in a dependency-free, unit-tested library ([lib/gex.ts](lib/gex.ts)); charts are hand-built SVG so annotations (flip line, walls, spot marker) are exact.

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # vitest: Black-Scholes + GEX unit tests
npm run build
```

## The math

**Black-Scholes gamma** (implemented from scratch in `lib/gex.ts`, no packages):

```
d1    = (ln(S/K) + (r + σ²/2)·T) / (σ·√T)
gamma = φ(d1) / (S·σ·√T)          φ = standard normal pdf
```

Gamma is identical for calls and puts at the same strike; sign comes entirely from the positioning convention.

**Per-strike GEX**, quoted in dollars per 1% move in spot:

```
GEX(K) = Σ over expiries  gamma · OI · 100 · S² · 0.01     (calls)
       - Σ over expiries  gamma · OI · 100 · S² · 0.01     (puts)
```

`lib/gex.ts` also implements the simpler per-point convention (`gamma · OI · 100 · S`) and the tests pin down the exact `S · 0.01` factor between the two.

**Derived levels**

- **Net GEX**: sum over all strikes
- **Gamma flip**: the spot level where dealers' *net* gamma changes sign, found by sweeping a hypothetical spot across the strike range and revaluing every option's gamma at each level. This is the definition practitioners mean by "flip": it exists even on put-heavy days when the book is net short gamma at the current spot.
- **Cumulative zero cross**: the simpler proxy (per-strike GEX summed from the lowest strike up, zero crossing interpolated). Shown on the Cumulative page next to the true flip; the two nearly agree on calm days and the proxy disappears entirely on trend days — which is itself a nice illustration of why the sweep definition is the right one.
- **Call wall / put wall**: largest positive and largest negative per-strike GEX

## Dealer positioning assumption (and its limits)

The board uses the standard public convention: **call OI counts as positive dealer gamma, put OI as negative**, on the theory that dealers hold the calls customers overwrite and are short the puts customers buy for protection.

This is a prior, not the truth:

- OI is direction-blind. Heavy customer *call buying* (meme-stock style) makes dealers short call gamma, inverting the sign at those strikes.
- No vanna/charm: the board isolates gamma and ignores IV- and time-driven hedge flow.
- Strike-level hedging is treated as if it happens at the strike; in reality it is smeared around it.

The UI states the assumption directly on the dashboard.

## Data

Live chains are paywalled, so the app ships with a seeded synthetic generator ([lib/chain.ts](lib/chain.ts)):

- Strikes across ±10% of spot in each product's real increment (SPX 25-wide, SPY/QQQ 5-wide)
- Four expiry buckets (0DTE, weekly, monthly, quarterly) with per-bucket OI weights
- OI shaped like the real thing: bell around spot, boosts at round strikes, put skew below spot, a call wall ~2% above and a put shelf ~4.5% below, deterministic jitter
- IV smile with put skew, richer wings for 0DTE

**Scenario presets**: Baseline, Positive gamma pin (OI stacked at the nearest round strike), Negative gamma trend (heavy put OI, spot below the flip), OPEX unwind (monthly bucket dominates; filter it out to preview the post-OPEX profile).

**Real data**: the dashboard imports chain CSVs (`Import chain CSV`), columns `expiry,strike,type,open_interest,iv`. Any source that can export strike/type/OI works: a broker chain export, CBOE delayed quotes, Polygon/Tradier/ORATS API dumps. A production version would want an OPRA-derived feed with per-trade direction inference to fix the positioning assumption above.

## Tests

`npm test` covers: the textbook ATM gamma value (S=100, K=100, σ=20%, T=1y → Γ≈0.019848), gamma peaking ATM and exploding near expiry, put negation, OI linearity, the per-1%/per-point factor, flip interpolation (including multiple crossings and no-crossing), wall detection, and cumulative/net consistency.

## Deploy

Push to GitHub and import into Vercel, or `npx vercel`. No env vars needed.

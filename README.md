# GammaBoard

A map of the stock market prices where moves may slow down or speed up, with each level explained in plain language. Built by [Derrick Nguyen](https://derricknguyen.vercel.app/).

**Live:** https://gammaboard.vercel.app

It opens on sample data shaped like a typical S&P 500 day. It is for learning, not financial advice.

## What It Does

- **Price Levels** (home): a price ladder with the price now, the level that tends to slow moves, the level that may speed them up, and the tipping point between a calm and a jumpy market. One sentence reads the whole picture, and it changes with the price, the market and the kind of day.
- **Play a Price Drop** walks the price across the tipping point and recalculates everything on the way.
- **Running Total**: the pull at every price added up from lowest to highest.
- **Learn**: three short ideas and a plain-words glossary.
- **Use Your Own Data**: paste or load a CSV of real option contracts. It stays in the browser.

| On the page | What traders call it |
| --- | --- |
| Slow-Down Level | Call wall |
| Speed-Up Level | Put wall |
| Tipping Point | Gamma flip |
| Pull | Gamma exposure (GEX), in dollars per 1% move |
| Normal, Quiet, Jumpy, Big Expiry | Baseline, positive gamma pin, negative gamma trend, OPEX |

## How the Numbers Work

All the calculations are in [lib/gex.ts](lib/gex.ts), written from scratch.

1. **Gamma** for each contract comes from the Black-Scholes formula:

   ```
   d1    = (ln(S/K) + (r + σ²/2)·T) / (σ·√T)
   gamma = φ(d1) / (S·σ·√T)
   ```

2. **Pull at each price** is the dollars of trading per 1% move:

   ```
   pull(K) = Σ gamma · open interest · 100 · S² · 0.01     calls count as +, puts as −
   ```

3. **Slow-Down and Speed-Up Levels** are the prices with the largest positive and largest negative pull.
4. **Tipping Point** is the market price where the total pull changes sign. It is found by pricing every contract again at 141 prices across the range.

The Running Total page also marks where the simple sum crosses zero. That is a quicker estimate and it can sit well away from the tipping point: 6,735 against 6,613 in the opening view.

**The main assumption:** calls are counted as slowing moves and puts as speeding them up. This is the usual convention for public data, which does not reveal who holds which side. It can be the wrong way round when customers buy a lot of calls.

## Data

[lib/chain.ts](lib/chain.ts) generates the sample contracts for the S&P 500 index, SPY and QQQ. The same choice always gives the same data.

To load your own, use a CSV with `strike`, `type` and `open_interest`. `expiry` (`0dte`, `weekly`, `monthly`, `quarterly` or a number of days) and `iv` are optional.

## Run It

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # calculations, wording, import and label layout
npm run build
```

Built with TypeScript, Next.js, React and Tailwind CSS.

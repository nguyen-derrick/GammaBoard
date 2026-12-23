# GammaBoard

A price chart to draw on, with three gamma heatmaps beside it on the same scale. It marks the prices where moves may slow down or speed up, in plain language. Built by [Derrick Nguyen](https://derricknguyen.vercel.app/).

**Live:** https://gammaboard.vercel.app

It opens on the morning of December 23, 2026 in the S&P 500, SPY and QQQ. Prices are real, contracts are modelled. It is for learning, not financial advice.

## What It Does

- **Price Chart** (home): S&P 500 candles, one a minute from 9:30 to 10:08 AM, with the Slow-Down and Speed-Up levels drawn through them. Drag to pan, pinch or use the buttons to zoom.
- **Drawing Tools**: Line, Level, Box and Draw, with move, delete and undo. A drawn level snaps to the marked levels and crosses all three boards. Drawings are saved in the browser.
- **Three Boards**: the S&P 500, SPY and QQQ on the chart's own scale, in percent from the starting price. Cool colours tend to slow moves and hot colours may speed them up.
- **Agreement**: when a level sits at the same distance in all three markets, a band joins it across the page.
- **Replay the Morning** plays the candles again, minute by minute, while all three boards recalculate.
- **One price line** crosses all three markets. Drag it or use the arrow keys to see what a different price would do.
- **Any cell** explains itself in one sentence, with its pull, its distance from the price and its open contracts, and lights up its match in the other markets.
- **Any market opens up close**, with every column, a price ladder and its three main levels.
- **Running Total**: the pull at every price added up from lowest to highest.
- **Learn**: three short ideas and a plain-words glossary.
- **Use Your Own Data**: paste or load a CSV of real option contracts. It stays in the browser.

| On the page | What traders call it |
| --- | --- |
| Slow-Down Level | Call wall |
| Speed-Up Level | Put wall |
| Tipping Point | Gamma flip |
| Pull | Gamma exposure (GEX), in dollars per 1% move |

## How the Numbers Work

The formulas are in [lib/gex.ts](lib/gex.ts), written from scratch. The shared scale, colours and agreement check are in [lib/field.ts](lib/field.ts). The morning's candles are in [lib/candles.ts](lib/candles.ts) and the drawing logic is in [lib/drawing.ts](lib/drawing.ts). The chart is plain SVG, with no charting library.

Slow-Down and Speed-Up levels are set at the starting price and hold still while the price moves.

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

The Running Total page also marks where the simple sum crosses zero. That is a quicker estimate, and it can sit well away from the tipping point.

**The main assumption:** calls are counted as slowing moves and puts as speeding them up. This is the usual convention for public data, which does not reveal who holds which side. It can be the wrong way round when customers buy a lot of calls.

## Data

- **Prices** are from December 23, 2026 at 10:08 AM in New York. The minute candles were read from a chart, so they are close, not exact.
- **Contracts** are modelled in [lib/chain.ts](lib/chain.ts). It takes how strongly each price stood out that morning, rounded to a scale of 10, and works back to option contracts that give that pattern. Dollar amounts and contract counts are GammaBoard's own estimates.

To load your own, use a CSV with `strike`, `type` and `open_interest`. `expiry` (`0dte`, `weekly`, `monthly`, `quarterly` or a number of days) and `iv` are optional.

## Run It

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # calculations, heatmaps, wording, import and label layout
npm run build
```

Built with TypeScript, Next.js, React and Tailwind CSS.

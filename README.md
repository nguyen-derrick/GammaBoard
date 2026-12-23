# GammaBoard

A price chart to draw on, with three gamma heatmaps beside it on the same scale. It marks the prices where moves may slow down or speed up, in plain language. Built by [Derrick Nguyen](https://derricknguyen.vercel.app/).

**Live:** https://gammaboard.vercel.app

It opens on sample data shaped like a typical day in the S&P 500, SPY and QQQ. It is for learning, not financial advice.

## What It Does

- **Price Chart** (home): 15-minute candles with the Slow-Down, Speed-Up and Tipping Point levels as named lines and price tags. Drag to pan, pinch or use the buttons to zoom.
- **Pull Trail**: dots behind the candles for how strong the pull was at each price, at each moment. Every contract is priced again at that candle's price and time left.
- **Averages and Momentum**: two moving averages (EMA 9 and 21), with RSI and MACD charts underneath.
- **Drawing Tools**: Line, Level, Box and Draw, with move, name, delete and undo. A drawn level snaps to the marked levels and crosses all three boards. Drawings are saved in the browser.
- **Three Boards**: the S&P 500, SPY and QQQ on the chart's own scale, in percent from the starting price. Each row has its price, its pull in dollars and the change in an hour, with a star on the strongest. Switch between Grid and Bars, or keep only the contracts with a day, week, month or quarter left. Tap a name to put that market on the chart.
- **Agreement**: when a level sits at the same distance in all three markets, a band joins it across the page.
- **One price line** crosses all three markets. Drag it, use the arrow keys or press Play, and new candles form while every market recalculates.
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
| Normal, Quiet, Jumpy, Big Expiry | Baseline, positive gamma pin, negative gamma trend, OPEX |

## How the Numbers Work

The formulas are in [lib/gex.ts](lib/gex.ts), written from scratch. The shared scale, colours and agreement check are in [lib/field.ts](lib/field.ts). Sample candles are in [lib/candles.ts](lib/candles.ts), the pull trail and hourly change in [lib/trail.ts](lib/trail.ts), the averages, RSI and MACD in [lib/indicators.ts](lib/indicators.ts) and the drawing logic is in [lib/drawing.ts](lib/drawing.ts). The chart is plain SVG, with no charting library.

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

The Running Total page also marks where the simple sum crosses zero. That is a quicker estimate and it can sit well away from the tipping point: 6,735 against 6,613 in the opening view.

**The main assumption:** calls are counted as slowing moves and puts as speeding them up. This is the usual convention for public data, which does not reveal who holds which side. It can be the wrong way round when customers buy a lot of calls.

## Data

[lib/chain.ts](lib/chain.ts) generates the sample contracts for the S&P 500 index, SPY and QQQ. The same choice always gives the same data.

To load your own, use a CSV with `strike`, `type` and `open_interest`. `expiry` (`0dte`, `weekly`, `monthly`, `quarterly` or a number of days) and `iv` are optional.

## Run It

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # calculations, heatmaps, wording, import and label layout
npm run build
```

Built with TypeScript, Next.js, React and Tailwind CSS.

# GammaBoard

A price chart to draw on, with three gamma heatmaps beside it on the same scale and a forecast through 2028. It marks where calls and puts pull the market, in plain language. Built by [Derrick Nguyen](https://derricknguyen.vercel.app/).

**Live:** https://gammaboard.vercel.app

![GammaBoard's main page: S&P 500 candles for the day with the Call Wall at 7,330 and the Put Wall at 7,345, beside heatmaps for the S&P 500, SPY and QQQ joined by a blue band](docs/images/board.png)

It opens on the full trading day of December 23, 2026 in the S&P 500, SPY and QQQ. Prices are real, contracts are modelled. It is for learning, not financial advice.

## What It Does

- **Price Chart** (home): S&P 500 candles, one every five minutes from 9:30 AM to 4 PM, with the Call Wall, Put Wall, high, low and yesterday’s close labelled. Drag to pan, pinch or use the buttons to zoom.
- **Forecast Through 2028**: an estimate for each monthly options expiry (OpEx) from January 15, 2027 to December 15, 2028: a target, a likely range and the odds of ending above or below any price. Drag the price or change the expected swings.
- **Drawing Tools**: Line, Level, Box and Draw, with move, delete and undo. A drawn level snaps to the marked levels and crosses all three boards. Drawings are saved in the browser.

  ![The price chart with a box, a trend line and a level at 7,395 drawn on it; the level carries on across all three heatmaps](docs/images/drawing.png)

- **Three Boards**: the S&P 500, SPY and QQQ on the chart's own scale, in percent from the starting price. Blue is where calls lead, which tends to slow moves. Orange is where puts lead, which may speed them up.
- **Agreement**: when a level sits at the same distance in all three markets, a band joins it across the page.
- **Replay the Day** plays the candles again in about eight seconds, while all three boards recalculate. All three markets follow the S&P 500’s percent move during a replay, and end on their own real closes.
- **One price line** crosses all three markets. Drag it or use the arrow keys to see what a different price would do.
- **Any cell** explains itself in one sentence, with its pull, its distance from the price and its open contracts, and lights up its match in the other markets.
- **Any market opens up close**, with every column, a price ladder and its three main levels.

  ![The S&P 500 up close: the pull at each price by time left, and a price ladder marking the Put Wall, Tipping Point and Call Wall](docs/images/up-close.png)

- **Running Total**: the pull at every price added up from lowest to highest.
- **Learn**: three short ideas and a plain-words glossary.
- **Use Your Own Data**: paste or load a CSV of real option contracts. It stays in the browser.

| On the page | What it means |
| --- | --- |
| Call Wall | Where calls outweigh puts the most |
| Put Wall | Where puts outweigh calls the most |
| Tipping Point | Where the total pull switches sides, also called the gamma flip |
| Pull | Gamma exposure (GEX), in dollars per 1% move |

## How the Numbers Work

The formulas are in [lib/gex.ts](lib/gex.ts), written from scratch. The shared scale, colours and agreement check are in [lib/field.ts](lib/field.ts). The day's candles are in [lib/candles.ts](lib/candles.ts) and the drawing logic is in [lib/drawing.ts](lib/drawing.ts). The chart is plain SVG, with no charting library.

The Call Wall and Put Wall are set at the starting price and hold still while the price moves.

1. **Gamma** for each contract comes from the Black-Scholes formula:

   ```
   d1    = (ln(S/K) + (r + σ²/2)·T) / (σ·√T)
   gamma = φ(d1) / (S·σ·√T)
   ```

2. **Pull at each price** is the dollars of trading per 1% move:

   ```
   pull(K) = Σ gamma · open interest · 100 · S² · 0.01     calls count as +, puts as −
   ```

3. **The Call Wall and Put Wall** are the prices with the largest positive and largest negative pull.
4. **Tipping Point** is the market price where the total pull changes sign. It is found by pricing every contract again at 141 prices across the range.

The Running Total page also marks where the simple sum crosses zero. That is a quicker estimate, and it can sit well away from the tipping point.

**The main assumption:** calls are counted as slowing moves and puts as speeding them up. This is the usual convention for public data, which does not reveal who holds which side. It can be the wrong way round when customers buy a lot of calls.

## How the Forecast Works

The method is in [lib/forecast.ts](lib/forecast.ts). It gives a range, not a prediction.

![The forecast with January 15, 2027 picked: a target near 7,500, a likely range of 7,260 to 7,670, a chart with every month of 2026 labelled, and a card for each 2027 expiry date](docs/images/forecast.png)

1. For every month since January 1990, measure how far the S&P 500 moved over the next one to 24 months.
2. Divide each move by the swing the VIX expected at the time, so calm and nervous years can be compared.
3. Turn those moves back into prices with the December 24, 2026 close (7,430.93) and that day’s VIX (14.82, rounded to 15). Dates between two whole months mix the two nearest.
4. **Expiry dates** come from [lib/expiry.ts](lib/expiry.ts): the third Friday, or the Thursday before when the market is closed. That happens once here, on June 17, 2027, because of Juneteenth.
5. **The target** is the round 100 nearest the middle path, since contracts tend to gather at round prices. It is an estimate, not a reading of real contracts.

The likely range holds the middle 80% of those past moves, and the middle path is their halfway point.

**Tested on the past:** for each month from 2000 on, the range was rebuilt with only the data known at the time. The price landed inside it 79% of the time six months and a year later, and 81% two years later. The windows overlap, and only about 13 two-year ones are separate, so the longer results are weaker evidence. The checks run with `npm test`.

**Expiry as a pivot:** on daily closes from January 1990 to December 2026, the five trading days after a monthly expiry went the other way from the five before 53% of the time (443 expiries), against 51% in other weeks (1,484). That gap is small enough to be chance (p = 0.4), so the page calls these dates to watch, not signals.

**Limits:** the history is monthly averages, while the starting price and the expiry dates are single days. Measured on single days, one month out landed inside about 70% of the time. Events with no match since 1990 can land outside the range.

## Data

- **Monthly history** in [lib/history.ts](lib/history.ts) comes from Robert Shiller’s S&P 500 data ([public domain copy](https://github.com/datasets/s-and-p-500)) and Cboe’s VIX closes ([copy](https://github.com/datasets/finance-vix)).
- **Yesterday’s close** is worked out from the close and its change that day.
- **Prices** are the closes of December 23, 2026. The candles are Yahoo Finance’s one-minute prices, joined into five-minute ones.
- **Contracts** are modelled in [lib/chain.ts](lib/chain.ts). It takes how strongly each price stood out at 10:08 that morning, rounded to a scale of 10, and works back to option contracts that give that pattern. Dollar amounts and contract counts are GammaBoard's own estimates.

To load your own, use a CSV with `strike`, `type` and `open_interest`. `expiry` (`0dte`, `weekly`, `monthly`, `quarterly` or a number of days) and `iv` are optional.

## Run It

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # calculations, forecast, heatmaps, wording, import and label layout
npm run build
```

Built with TypeScript, Next.js, React and Tailwind CSS.

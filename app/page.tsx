import { Board } from "@/components/board";
import { AboutTool, Intro } from "@/components/shell";
import { SourceNote } from "@/components/source-note";
import { StrengthCard } from "@/components/strength-card";

export default function HomePage() {
  return (
    <>
      <Intro title="See Where the Market May Slow or Speed Up">
        GammaBoard maps the stock market prices where moves may lose steam or pick up speed, and explains each one in plain language. <SourceNote />
      </Intro>
      <Board />
      <StrengthCard />
      <AboutTool
        steps={[
          ["Count the Contracts", "Options are contracts that pay off when a price moves. The board starts with how many are open at each price."],
          ["Estimate the Pull", "Big trading firms buy and sell to balance those contracts. Black-Scholes, a standard pricing formula, estimates how much at each price."],
          ["Mark the Levels", "The strongest prices and the tipping point go on the ladder, each with its distance from today’s price."],
        ]}
        tools={["Options Pricing", "Risk Analysis", "Financial Modeling", "Data Visualization"]}
      />
    </>
  );
}

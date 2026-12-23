import { Board } from "@/components/board";
import { AboutTool, Intro } from "@/components/shell";
import { SourceNote } from "@/components/source-note";

export default function HomePage() {
  return (
    <>
      <Intro title="See Where the Market May Slow or Speed Up">
        GammaBoard compares three stock markets side by side and marks the prices where moves may lose steam or pick up speed. <SourceNote />
      </Intro>
      <Board />
      <AboutTool
        steps={[
          ["Count the Contracts", "Options are contracts that pay off when a price moves. The board starts with how many are open at each price."],
          ["Estimate the Pull", "Big trading firms buy and sell to balance those contracts. Black-Scholes, a standard pricing formula, estimates how much at each price."],
          ["Compare the Markets", "Each heatmap marks its strongest prices and its tipping point. The sentence on top counts how many markets look calm."],
        ]}
        skills={[
          ["Skills", ["Black-Scholes", "Gamma Exposure", "Risk Analysis", "Heatmap Design", "Data Visualization", "UX Design", "Accessibility", "Simplifying Complex Ideas", "Curiosity", "Problem Solving", "Attention to Detail"]],
          ["Software and Libraries", ["Next.js", "React", "TypeScript", "Tailwind CSS", "Vitest", "Claude Opus", "Claude Code", "GitHub", "Vercel"]],
          ["Next Step: Live Data", ["Databento", "Python", "pandas", "PostgreSQL", "WebSockets", "Claude API"], "Planned, not built yet. Live prices would stream in, and Claude would write a plain-language daily summary."],
        ]}
      />
    </>
  );
}

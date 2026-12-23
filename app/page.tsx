import { Board } from "@/components/board";
import { AboutTool } from "@/components/shell";

export default function HomePage() {
  return (
    <>
      <Board />
      <AboutTool
        steps={[
          ["Count the Contracts", "Options are contracts that pay off when a price moves. Each column groups them by time left: a day, week, month or quarter."],
          ["Estimate the Pull", "Big trading firms buy and sell to balance those contracts. Black-Scholes, a standard pricing formula, estimates how much at each price. Levels are set at the starting price, and colours update as it moves."],
          ["Look for Agreement", "The chart and all three boards share one scale, so matching levels join into a band. SPY follows the S&P 500, so QQQ is the real second opinion."],
        ]}
        skills={[
          ["Skills", ["Black-Scholes", "Gamma Exposure", "Risk Analysis", "Heatmap Design", "Data Visualization", "Interaction Design", "UX Design", "Accessibility", "Simplifying Complex Ideas", "Curiosity", "Problem Solving", "Attention to Detail"]],
          ["Software and Libraries", ["Next.js", "React", "TypeScript", "Tailwind CSS", "Vitest", "Claude Opus", "Claude Code", "GitHub", "Vercel"]],
          ["Next Step: Live Data", ["Databento", "Python", "pandas", "PostgreSQL", "WebSockets", "Claude API"], "Planned, not built yet. Live prices would stream in, and Claude would write a plain-language daily summary."],
        ]}
      />
    </>
  );
}

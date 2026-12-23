import { Board } from "@/components/board";
import { HowItWorks } from "@/components/how-it-works";

export default function HomePage() {
  return (
    <>
      <Board />
      <HowItWorks
        skills={[
          ["Skills", ["Black-Scholes", "Gamma Exposure", "Risk Analysis", "Forecasting", "Backtesting", "Heatmap Design", "Data Visualization", "Interaction Design", "UX Design", "Accessibility", "Simplifying Complex Ideas", "Curiosity", "Problem Solving", "Attention to Detail"]],
          ["Software and Libraries", ["Next.js", "React", "TypeScript", "Tailwind CSS", "Vitest", "Claude Opus", "Claude Code", "GitHub", "Vercel"]],
          ["Next Step: Live Data", ["Databento", "Python", "pandas", "PostgreSQL", "WebSockets", "Claude API"], "Planned, not built yet. Live prices would stream in, and Claude would write a plain-language daily summary."],
        ]}
      />
    </>
  );
}

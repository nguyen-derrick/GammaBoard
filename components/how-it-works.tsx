"use client";

import { useChain } from "./chain-provider";
import { AboutTool, type SkillGroup } from "./shell";

const SHARED: [string, string][] = [
  ["Count the Contracts", "Options are contracts that pay off when a price moves. The boards can show all of them, or only those with a day, week, month or quarter left."],
  ["Estimate the Pull", "Big trading firms buy and sell to balance those contracts. Black-Scholes, a standard pricing formula, estimates how much at each price. Levels are set at the starting price, and colours update as it moves."],
];
const SAMPLE: [string, string] = ["Look for Agreement", "The chart and all three boards share one scale, so matching levels join into a band. SPY follows the S&P 500, so QQQ is the real second opinion."];
const OWN: [string, string] = ["Read the Levels", "The marked prices are where moves may slow down or speed up. Drag the price to watch the pull change."];

/** Own data has no chart or boards, so the last step changes with it. */
export function HowItWorks({ skills }: { skills: SkillGroup[] }) {
  const { imported } = useChain();
  return <AboutTool steps={[...SHARED, imported ? OWN : SAMPLE]} skills={skills} />;
}

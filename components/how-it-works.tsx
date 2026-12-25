"use client";

import { useChain } from "./chain-provider";
import { AboutTool, type SkillGroup } from "./shell";

const SHARED: [string, string][] = [
  ["Count the Contracts", "Options are contracts that pay off when a price moves. Each column groups them by time left: a day, week, month or quarter."],
  ["Estimate the Pull", "Big trading firms buy and sell to balance those contracts. Black-Scholes, a standard pricing formula, estimates how much at each price. Marked levels hold still, and colours update as the price moves."],
];
const TODAY: [string, string][] = [
  ["Look for Agreement", "The chart and all three boards share one scale, so matching levels join into a band. SPY follows the S&P 500, so QQQ is the real second opinion."],
  ["Look Ahead", "Every six months since 1990 is compared with the swings the VIX expected at the time. That gives a range through 2028, not a promise."],
];
const OWN: [string, string] = ["Read the Levels", "The Call Wall and Put Wall are where moves may slow down or speed up. Drag the price to watch the pull change."];

/** Own data has no chart or boards, so the last step changes with it. */
export function HowItWorks({ skills }: { skills: SkillGroup[] }) {
  const { imported } = useChain();
  return <AboutTool steps={[...SHARED, ...(imported ? [OWN] : TODAY)]} skills={skills} />;
}

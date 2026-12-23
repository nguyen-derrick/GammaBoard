import type { Metadata } from "next";
import { RunningTotal } from "@/components/running-total";
import { Intro } from "@/components/shell";
import { SourceNote } from "@/components/source-note";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = pageMeta(
  "Running Total Across Price Levels",
  "The pull at every price level added up from lowest to highest, with the point where the total turns from jumpy to calm."
);

export default function CumulativePage() {
  return (
    <>
      <Intro title="The Pull at Every Price, Added Up">
        Start at the lowest price and add each level’s pull on the way up. A rising line means slow-down levels are winning, a falling line means speed-up levels are. <SourceNote />
      </Intro>
      <RunningTotal />
      <div className="h-10" />
    </>
  );
}

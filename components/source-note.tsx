"use client";

import { useChain } from "./chain-provider";
import { AS_OF } from "@/lib/chain";

/** The one line that says what the numbers are. */
export function SourceNote() {
  const { imported } = useChain();
  return <>{imported ? `Using your data: ${imported.label}. For learning, not advice.` : `Prices are from the full day of ${AS_OF}, with modelled contracts, for learning, not advice.`}</>;
}

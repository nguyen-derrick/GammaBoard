"use client";

import { useChain } from "./chain-provider";

/** The one line that says what the numbers are. */
export function SourceNote() {
  const { imported } = useChain();
  return <>{imported ? `Using your data: ${imported.label}. For learning, not advice.` : "Sample data, for learning, not advice."}</>;
}

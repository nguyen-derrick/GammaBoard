/**
 * CSV import for real chain data.
 *
 * Expected header (order free, case-insensitive):
 *   expiry,strike,type,open_interest,iv
 * - expiry: 0dte | weekly | monthly | quarterly, or days-to-expiry as a number
 * - type: call | put | C | P
 * - iv: decimal (0.15) or percent (15). Optional, defaults to 0.15.
 */

import type { ChainRow, ExpiryBucket, OptionSide } from "./gex";

export interface CsvResult {
  rows: ChainRow[];
  errors: string[];
}

function bucketFromDays(days: number): ExpiryBucket {
  if (days <= 1) return "0dte";
  if (days <= 10) return "weekly";
  if (days <= 45) return "monthly";
  return "quarterly";
}

const BUCKET_T: Record<ExpiryBucket, number> = {
  "0dte": 0.75 / 365,
  weekly: 7 / 365,
  monthly: 30 / 365,
  quarterly: 75 / 365,
};

export function parseChainCsv(text: string): CsvResult {
  const errors: string[] = [];
  const rows: ChainRow[] = [];

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { rows, errors: ["Need a header row and at least one data row."] };
  }

  const header = lines[0].toLowerCase().split(",").map((h) => h.trim());
  const col = (names: string[]) =>
    header.findIndex((h) => names.includes(h));

  const iExpiry = col(["expiry", "dte", "days"]);
  const iStrike = col(["strike", "k"]);
  const iType = col(["type", "side", "cp", "right"]);
  const iOi = col(["open_interest", "openinterest", "oi"]);
  const iIv = col(["iv", "implied_vol", "impliedvolatility", "vol"]);

  if (iStrike === -1 || iType === -1 || iOi === -1) {
    return {
      rows,
      errors: [
        "Header must include at least: strike, type, open_interest (expiry and iv optional).",
      ],
    };
  }

  for (let n = 1; n < lines.length; n++) {
    const parts = lines[n].split(",").map((p) => p.trim());
    const at = (i: number) => (i >= 0 && i < parts.length ? parts[i] : "");

    const strike = Number(at(iStrike));
    const oi = Number(at(iOi));
    const typeRaw = at(iType).toLowerCase();

    let side: OptionSide | null = null;
    if (typeRaw === "call" || typeRaw === "c") side = "call";
    if (typeRaw === "put" || typeRaw === "p") side = "put";

    if (!Number.isFinite(strike) || strike <= 0 || !side || !Number.isFinite(oi)) {
      errors.push(`Line ${n + 1}: could not parse "${lines[n]}"`);
      continue;
    }

    let bucket: ExpiryBucket = "monthly";
    const expiryRaw = at(iExpiry).toLowerCase();
    if (expiryRaw) {
      if (["0dte", "weekly", "monthly", "quarterly"].includes(expiryRaw)) {
        bucket = expiryRaw as ExpiryBucket;
      } else if (Number.isFinite(Number(expiryRaw))) {
        bucket = bucketFromDays(Number(expiryRaw));
      }
    }

    let iv = Number(at(iIv));
    if (!Number.isFinite(iv) || iv <= 0) iv = 0.15;
    if (iv > 3) iv = iv / 100; // "15" -> 0.15

    rows.push({
      strike,
      side,
      expiry: bucket,
      t: BUCKET_T[bucket],
      iv,
      openInterest: Math.round(oi),
    });
  }

  if (rows.length === 0 && errors.length === 0) {
    errors.push("No data rows found.");
  }
  return { rows, errors };
}

import type { Metadata } from "next";

/** Page title, description and link-preview text in one shape. */
export function pageMeta(what: string, description: string): Metadata {
  const title = `GammaBoard: ${what} | Derrick Nguyen`;
  return {
    title,
    description,
    openGraph: { title, description, siteName: "GammaBoard", type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

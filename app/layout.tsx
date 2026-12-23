import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { ChainProvider } from "@/components/chain-provider";
import { Header } from "@/components/header";
import { AppFooter } from "@/components/shell";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  metadataBase: new URL("https://gammaboard.vercel.app"),
  ...pageMeta(
    "Price Levels That May Slow or Speed Up the Market",
    "Three market heatmaps by Derrick Nguyen that mark the prices where moves may slow down or speed up, explained in plain language."
  ),
};

// Light is the default. Only a saved choice turns dark on, before first paint.
const THEME_SCRIPT = `try{if(localStorage.getItem("theme")==="dark")document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="flex min-h-dvh flex-col antialiased">
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <ChainProvider>
          <Header />
          <main className="s-wrap flex-1">{children}</main>
          <AppFooter
            note="Levels are estimates, not predictions."
            code="https://github.com/nguyen-derrick/GammaBoard"
          />
        </ChainProvider>
      </body>
    </html>
  );
}

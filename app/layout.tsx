import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { ChainProvider } from "@/components/chain-provider";
import { Header } from "@/components/header";

export const metadata: Metadata = {
  title: "GammaBoard",
  description:
    "Dealer gamma exposure across strikes: flip point, call and put walls, and what the positioning means for intraday behavior.",
};

const THEME_SCRIPT = `try{var t=localStorage.getItem("theme");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d)}catch(e){}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable}`}
    >
      <body className="min-h-dvh antialiased">
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <ChainProvider>
          <Header />
          <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 md:px-8">
            {children}
          </main>
          <footer className="border-t border-edge">
            <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-ink-faint md:px-8">
              <span>
                Synthetic chain data. Dealer positioning uses the standard
                call-positive / put-negative convention.
              </span>
              <span className="font-mono">Not investment advice.</span>
            </div>
          </footer>
        </ChainProvider>
      </body>
    </html>
  );
}

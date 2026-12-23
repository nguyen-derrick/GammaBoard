"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppHeader } from "./shell";
import { ThemeToggle } from "./theme-toggle";

const LINKS = [
  { href: "/", label: "Price Levels" },
  { href: "/cumulative", label: "Running Total" },
  { href: "/learn", label: "Learn" },
];

export function Header() {
  const pathname = usePathname();
  return (
    <AppHeader name="GammaBoard" home={<Link href="/">GammaBoard</Link>} icon={<Mark />} theme={<ThemeToggle />}>
      <nav className="s-nav" aria-label="GammaBoard">
        {LINKS.map((link) => (
          <Link key={link.href} href={link.href} aria-current={pathname === link.href ? "page" : undefined}>
            {link.label}
          </Link>
        ))}
      </nav>
    </AppHeader>
  );
}

/** Two price levels with the price line between them. */
function Mark() {
  return (
    <svg viewBox="0 0 20 20" fill="none">
      <rect x="3.5" y="3" width="13" height="3.4" rx="1.7" fill="currentColor" />
      <rect x="3.5" y="13.6" width="7.5" height="3.4" rx="1.7" fill="currentColor" />
      <path d="M2 10h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2.4 2.8" opacity=".8" />
    </svg>
  );
}

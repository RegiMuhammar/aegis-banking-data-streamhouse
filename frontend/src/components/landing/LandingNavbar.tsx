"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const NAV_LINKS = [
  { href: "#architecture", label: "Architecture" },
  { href: "#use-cases", label: "Use Cases" },
  { href: "#data-model", label: "Data Model" },
  { href: "#walkthrough", label: "Walkthrough" },
  { href: "#stack", label: "Tech Stack" },
  { href: "#author", label: "Author" },
];

export function LandingNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 text-ink">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-ink font-mono text-xs font-semibold text-white">
            AS
          </span>
          <span className="text-sm font-semibold tracking-tight text-ink">
            Aegis Streamhouse
          </span>
        </Link>

        {/* Desktop Section Links */}
        <nav aria-label="Landing page sections" className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-xs font-medium text-muted transition-colors hover:text-ink"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Desktop CTA + Mobile Toggle */}
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard"
            className="inline-flex min-h-[40px] items-center justify-center rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
          >
            Dashboard
          </Link>
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-landing-nav"
            onClick={() => setMenuOpen((v) => !v)}
            className="inline-flex min-h-[40px] min-w-[44px] items-center justify-center rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-ink hover:bg-subtle md:hidden"
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {menuOpen && (
        <nav
          id="mobile-landing-nav"
          aria-label="Mobile sections"
          className="border-t border-border bg-surface px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-ink hover:bg-subtle"
              >
                {item.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}

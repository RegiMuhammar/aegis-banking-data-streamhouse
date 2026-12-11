"use client";

import React, { useId, useState } from "react";

export function ChevronDownIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path
        d="M5.5 7.75L10 12.25L14.5 7.75"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface TechnicalDisclosureProps {
  label: string;
  hint?: string;
  children: React.ReactNode;
}

export function TechnicalDisclosure({
  label,
  hint,
  children,
}: TechnicalDisclosureProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div className="border-t border-border bg-surface">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-canvas"
      >
        <div className="min-w-0">
          <span className="text-xs font-semibold text-ink">{label}</span>
          {hint && (
            <span className="ml-2 hidden text-xs text-muted sm:inline">
              {hint}
            </span>
          )}
        </div>
        <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-accent">
          <span>{open ? "Hide" : "Details"}</span>
          <ChevronDownIcon
            className={`h-4 w-4 transition-transform duration-150 ${
              open ? "rotate-180" : "rotate-0"
            }`}
          />
        </span>
      </button>

      {open && (
        <div id={panelId} className="border-t border-border bg-canvas/60 p-5">
          {children}
        </div>
      )}
    </div>
  );
}

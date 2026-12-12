import React from "react";

interface BrandLogoProps {
  className?: string;
}

/**
 * Aegis Streamhouse vector brand mark (9-node isometric streamhouse graph).
 * Uses `currentColor` so it adapts cleanly to light surfaces, dark bands, and badges.
 */
export function AegisLogoMark({ className = "h-6 w-9" }: BrandLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 80"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <g stroke="currentColor" strokeWidth="5.5" strokeLinecap="butt">
        <line x1="60" y1="14" x2="60" y2="40" />
        <line x1="60" y1="40" x2="60" y2="66" />
        <line x1="60" y1="14" x2="75.24" y2="22.69" />
        <line x1="90.36" y1="31.31" x2="105.6" y2="40" />
        <line x1="44.76" y1="31.31" x2="60" y2="40" />
        <line x1="60" y1="40" x2="75.24" y2="48.69" />
        <line x1="14.4" y1="40" x2="29.64" y2="48.69" />
        <line x1="44.76" y1="57.31" x2="60" y2="66" />
      </g>
      <g fill="currentColor">
        <circle cx="60" cy="14" r="10.4" />
        <circle cx="60" cy="40" r="10.4" />
        <circle cx="60" cy="66" r="10.4" />
        <circle cx="14.4" cy="40" r="10.4" />
        <circle cx="105.6" cy="40" r="10.4" />
      </g>
      <g stroke="currentColor" strokeWidth="3.4" fill="none">
        <circle cx="37.2" cy="27" r="8.7" />
        <circle cx="82.8" cy="27" r="8.7" />
        <circle cx="37.2" cy="53" r="8.7" />
        <circle cx="82.8" cy="53" r="8.7" />
      </g>
    </svg>
  );
}

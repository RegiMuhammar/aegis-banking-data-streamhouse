import React from "react";

interface IconProps {
  className?: string;
}

export function PostgresIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <ellipse cx="12" cy="6" rx="7.5" ry="3" stroke="currentColor" strokeWidth="1.75" />
      <path d="M4.5 6v6c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3V6" stroke="currentColor" strokeWidth="1.75" />
      <path d="M4.5 12v6c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-6" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

export function DebeziumIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="6.5" cy="7.5" r="2.5" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="17.5" cy="7.5" r="2.5" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="12" cy="17" r="2.5" stroke="currentColor" strokeWidth="1.75" />
      <path d="M9 7.5h6M7.7 9.7l3.1 5.1M16.3 9.7l-3.1 5.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function RedpandaIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="4" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
      <rect x="3" y="10" width="18" height="4" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
      <rect x="3" y="15.5" width="18" height="4" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="7" cy="6.5" r="0.9" fill="currentColor" />
      <circle cx="11" cy="12" r="0.9" fill="currentColor" />
      <circle cx="15" cy="17.5" r="0.9" fill="currentColor" />
    </svg>
  );
}

export function FlinkIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M3 8c3-3 6 3 9 0s6 3 9 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M3 13c3-3 6 3 9 0s6 3 9 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M3 18c3-3 6 3 9 0s6 3 9 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function ClickHouseIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="5" width="2.6" height="14" rx="0.8" fill="currentColor" />
      <rect x="8.8" y="5" width="2.6" height="14" rx="0.8" fill="currentColor" opacity="0.85" />
      <rect x="13.6" y="5" width="2.6" height="14" rx="0.8" fill="currentColor" opacity="0.7" />
      <rect x="18.4" y="9" width="2.6" height="10" rx="0.8" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

export function IcebergIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 3L4.5 13h15L12 3Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M6.5 16l5.5 5 5.5-5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 13h18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function S3BucketIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M5 7l1.5 11.5a2 2 0 0 0 2 1.5h7a2 2 0 0 0 2-1.5L19 7" stroke="currentColor" strokeWidth="1.75" />
      <ellipse cx="12" cy="7" rx="7" ry="2.5" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

export function GraphNodeIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="4" width="6" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.65" />
      <rect x="3" y="15" width="6" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.65" />
      <rect x="15" y="9.5" width="6" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.65" />
      <path d="M9 6.5h3v5.5h3M9 17.5h3V12" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  );
}

export function CardVelocityIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="5.5" width="18" height="13" rx="2" stroke="currentColor" strokeWidth="1.75" />
      <path d="M3 10h18M7 14.5h4M14 14.5h3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function GeoGlobeIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.75" />
      <path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5Z" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function SpikeChartIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 18h16M5 15l4-3 3 2 4-8 3 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ShieldLockIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 3l7 3v5.5c0 4.6-3 8.2-7 9.5-4-1.3-7-4.9-7-9.5V6l7-3Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M9.5 12l1.8 1.8 3.7-3.8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function FilterDlqIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 5h16l-6 7v6l-4 1.5V12L4 5Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
    </svg>
  );
}

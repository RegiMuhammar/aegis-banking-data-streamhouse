"use client";

import React from "react";

export function HeroStreamFlow() {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_10px_32px_rgba(15,23,42,0.05)] sm:p-6">
      <svg
        viewBox="0 0 560 302"
        className="block h-auto w-full"
        role="img"
        aria-label="Streamhouse Prism illustration: OLTP Changes and Live Payments converge into a central royal-blue Streamhouse prism and refract into Instant Risk Alerts and layered Open Lakehouse tables"
      >
        <defs>
          {/* Confluent-style soft ice-blue inner vignette */}
          <radialGradient id="prismIceVignette" cx="50%" cy="48%" r="68%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="58%" stopColor="#FFFFFF" />
            <stop offset="85%" stopColor="#E6F4FE" />
            <stop offset="100%" stopColor="#CCE8FD" />
          </radialGradient>

          {/* Central Royal-Blue Prism Core */}
          <linearGradient id="prismRoyalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1A6BFF" />
            <stop offset="52%" stopColor="#1254E7" />
            <stop offset="100%" stopColor="#0D42BE" />
          </linearGradient>

          {/* Upper refracted pulse: Royal Blue -> Emerald Signal */}
          <linearGradient id="prismSignalGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1664FF" />
            <stop offset="55%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>

          {/* Subtle elevation shadow */}
          <filter id="prismSoftShadow" x="-12%" y="-12%" width="124%" height="128%">
            <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#0F172A" floodOpacity="0.05" />
          </filter>
        </defs>

        {/* Delicate optical ring behind prism */}
        <circle
          cx="264"
          cy="148"
          r="94"
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="1"
          strokeDasharray="3 6"
        />

        {/* ================================================================= */}
        {/* LEFT: CONVERGING RAW STREAMS INTO THE PRISM                       */}
        {/* ================================================================= */}
        {/* Base fine filament tracks */}
        <g fill="none" stroke="#CBD5E1" strokeWidth="1.4" strokeLinecap="round">
          <path d="M 64 82 C 122 82, 148 138, 192 148" />
          <path d="M 64 96 C 118 96, 150 143, 192 148" opacity="0.45" />
          <path d="M 64 200 C 118 200, 150 153, 192 148" opacity="0.45" />
          <path d="M 64 214 C 122 214, 148 158, 192 148" />
        </g>

        {/* Stage 1 medium-speed animated royal-blue pulses */}
        <g fill="none" stroke="#1664FF" strokeWidth="2.15" strokeLinecap="round">
          <path
            d="M 64 82 C 122 82, 148 138, 192 148"
            pathLength={100}
            className="animate-arch-stage-1"
          />
          <path
            d="M 64 214 C 122 214, 148 158, 192 148"
            pathLength={100}
            className="animate-arch-stage-1"
          />
        </g>

        {/* Source 1 Medallion: OLTP Changes */}
        <text x="26" y="48" fill="#0F172A" fontSize="12" fontWeight="600">
          OLTP Changes
        </text>
        <g transform="translate(46, 82)" filter="url(#prismSoftShadow)">
          <circle
            r="19"
            fill="url(#prismIceVignette)"
            stroke="#93C5FD"
            strokeWidth="1.15"
          />
          <g transform="translate(-8, -7)" fill="none" stroke="#0F172A" strokeWidth="1.45">
            <rect x="0" y="1" width="16" height="5" rx="1.2" />
            <rect x="0" y="8.5" width="16" height="5" rx="1.2" />
            <line x1="3.5" y1="0" x2="3.5" y2="6" stroke="#0284C7" strokeWidth="1.6" />
          </g>
        </g>

        {/* Source 2 Medallion: Live Payments */}
        <g transform="translate(46, 214)" filter="url(#prismSoftShadow)">
          <circle
            r="19"
            fill="url(#prismIceVignette)"
            stroke="#93C5FD"
            strokeWidth="1.15"
          />
          <g transform="translate(-8, -8)" fill="none" stroke="#0F172A" strokeWidth="1.45">
            <rect x="4" y="4" width="11" height="11" rx="1.5" />
            <path d="M 1.5 10.5 V 1.5 H 10.5" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="0" y1="6.5" x2="5.5" y2="6.5" stroke="#0284C7" strokeWidth="1.7" strokeLinecap="round" />
          </g>
        </g>
        <text x="26" y="254" fill="#0F172A" fontSize="12" fontWeight="600">
          Live Payments
        </text>

        {/* ================================================================= */}
        {/* RIGHT: DUAL REFRACTION (SIGNAL WAVEFORM + ISOMETRIC STRATA)       */}
        {/* ================================================================= */}

        {/* 1. Upper Refraction: Real-Time Risk Pulse Waveform */}
        <path
          d="M 336 148 C 364 148, 372 78, 400 78 L 414 78 L 421 88 L 433 42 L 445 94 L 453 71 L 461 78 L 530 78"
          fill="none"
          stroke="#CBD5E1"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 336 148 C 364 148, 372 78, 400 78 L 414 78 L 421 88 L 433 42 L 445 94 L 453 71 L 461 78 L 530 78"
          fill="none"
          stroke="url(#prismSignalGrad)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={100}
          className="animate-arch-stage-2"
        />

        {/* Emerald signal pinpoint at waveform apex */}
        <g transform="translate(433, 42)">
          <circle
            r="9.5"
            fill="none"
            stroke="#10B981"
            strokeWidth="1.4"
            className="animate-signal-ring"
          />
          <circle r="5.5" fill="#D1FAE5" />
          <circle r="3" fill="#10B981" />
        </g>

        <text x="400" y="116" fill="#0F172A" fontSize="12" fontWeight="600">
          Instant Risk Alerts
        </text>
        <text x="400" y="131" fill="#64748B" fontSize="10.5">
          Sub-second fraud signal
        </text>

        {/* 2. Lower Refraction: Open Lakehouse Strata */}
        <path
          d="M 336 148 C 364 148, 374 200, 408 200"
          fill="none"
          stroke="#CBD5E1"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M 336 148 C 364 148, 374 200, 408 200"
          fill="none"
          stroke="#1664FF"
          strokeWidth="2.2"
          strokeLinecap="round"
          pathLength={100}
          className="animate-arch-stage-2"
        />

        {/* Three Confluent-styled isometric lakehouse table planes */}
        <g strokeLinejoin="round" filter="url(#prismSoftShadow)">
          {/* Bottom historical stratum */}
          <polygon
            points="402,228 466,213 530,228 466,243"
            fill="#F8FAFC"
            stroke="#BAE6FD"
            strokeWidth="1.1"
          />
          {/* Middle stratum */}
          <polygon
            points="402,214 466,199 530,214 466,229"
            fill="url(#prismIceVignette)"
            stroke="#93C5FD"
            strokeWidth="1.15"
          />
          {/* Top active stratum */}
          <polygon
            points="402,200 466,185 530,200 466,215"
            fill="url(#prismIceVignette)"
            stroke="#3B82F6"
            strokeWidth="1.35"
          />
        </g>

        <text x="402" y="264" fill="#0F172A" fontSize="12" fontWeight="600">
          Open Lakehouse
        </text>
        <text x="402" y="279" fill="#64748B" fontSize="10.5">
          Immutable audit tables
        </text>

        {/* ================================================================= */}
        {/* CENTER: CONFLUENT-STYLED STREAMHOUSE PRISM                        */}
        {/* ================================================================= */}
        <g filter="url(#prismSoftShadow)">
          {/* Outer Soft Ice-Blue Rounded Diamond Halo */}
          <path
            d="M 255 81 Q 264 72 273 81 L 327 139 Q 336 148 327 157 L 273 215 Q 264 224 255 215 L 201 157 Q 192 148 201 139 Z"
            fill="url(#prismIceVignette)"
            stroke="#93C5FD"
            strokeWidth="1.2"
          />

          {/* Inner Royal-Blue Faceted Prism Core */}
          <path
            d="M 258 101 Q 264 95 270 101 L 308 142 Q 314 148 308 154 L 270 195 Q 264 201 258 195 L 220 154 Q 214 148 220 142 Z"
            fill="url(#prismRoyalGrad)"
          />

          {/* Subtle cut-crystal tonal planes inside the royal-blue core */}
          <polygon points="216,148 264,97 264,148" fill="#FFFFFF" opacity="0.15" />
          <polygon points="216,148 264,148 264,199" fill="#FFFFFF" opacity="0.05" />
          <polygon points="264,148 312,148 264,199" fill="#061E63" opacity="0.18" />

          {/* Internal geometric refraction hairlines */}
          <polygon
            points="264,119 291,148 264,177 237,148"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth="1.1"
            opacity="0.7"
          />
          <line x1="218" y1="148" x2="310" y2="148" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.35" />
          <line x1="264" y1="99" x2="264" y2="197" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.35" />

          {/* Entry, center, and exit refraction nodes */}
          <circle cx="192" cy="148" r="3" fill="#1664FF" />
          <circle cx="336" cy="148" r="3" fill="#1664FF" />
          <circle cx="264" cy="148" r="3" fill="#FFFFFF" />
        </g>

        {/* Center Prism Label */}
        <text x="264" y="248" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="600">
          Streamhouse Core
        </text>
        <text x="264" y="263" textAnchor="middle" fill="#64748B" fontSize="10.5">
          Compute once, serve twice
        </text>
      </svg>
    </div>
  );
}

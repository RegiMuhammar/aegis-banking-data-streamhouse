"use client";

import React from "react";

interface UseCaseItem {
  index: string;
  title: string;
  detail: string;
  spanClass: string;
  artwork: React.ReactNode;
}

/* Helper: small rotated diamond vertex marker at (cx, cy) */
function DiamondPoint({
  cx,
  cy,
  color,
  size = 3.2,
  className,
}: {
  cx: number;
  cy: number;
  color: string;
  size?: number;
  className?: string;
}) {
  return (
    <polygon
      points={`${cx},${cy - size} ${cx + size},${cy} ${cx},${cy + size} ${cx - size},${cy}`}
      fill={color}
      className={className}
    />
  );
}

const USE_CASE_ITEMS: UseCaseItem[] = [
  {
    index: "1",
    title: "Rapid card testing and velocity bursts",
    detail:
      "Sliding two-minute windows track swipe frequency per card, catching automated micro-probes and high-frequency carding bursts before balances drain.",
    spanClass: "md:col-span-2",
    artwork: (
      <svg viewBox="0 0 180 180" className="h-44 w-44" aria-hidden="true">
        {/* Top-left wireframe payment card emitting rapid probes */}
        <g fill="none" stroke="#7E899B" strokeWidth="1.05">
          <rect x="24" y="24" width="68" height="42" rx="4" />
          <line x1="24" y1="35" x2="92" y2="35" stroke="#525D6F" />
          {/* Wireframe EMV chip */}
          <rect x="32" y="42" width="12" height="9" rx="1.5" stroke="#94A3B8" />
          <line x1="32" y1="57" x2="56" y2="57" stroke="#525D6F" strokeDasharray="3 2" />
          <line x1="62" y1="57" x2="82" y2="57" stroke="#525D6F" strokeDasharray="3 2" />
        </g>

        {/* Dotted projection lines from card down into the event timeline */}
        <g stroke="#343D4B" strokeWidth="1" strokeDasharray="1.5 3.5">
          <line x1="58" y1="66" x2="58" y2="146" />
          <line x1="92" y1="45" x2="142" y2="45" />
          <line x1="142" y1="45" x2="142" y2="82" />
        </g>

        {/* Event timeline baseline */}
        <line x1="20" y1="146" x2="160" y2="146" stroke="#647084" strokeWidth="1.05" />

        {/* Two quiet micro-probe ticks on the left ($1 test pings) */}
        <g stroke="#525E70" strokeWidth="1.05">
          <line x1="36" y1="146" x2="36" y2="132" />
          <line x1="54" y1="146" x2="54" y2="130" />
        </g>
        <circle cx="36" cy="132" r="2" fill="#64748B" />
        <circle cx="54" cy="130" r="2" fill="#64748B" />

        {/* High-frequency burst of 5 tightly packed card swipes */}
        <g stroke="#94A3B8" strokeWidth="1.15">
          <line x1="88" y1="146" x2="88" y2="104" />
          <line x1="101" y1="146" x2="101" y2="96" />
          <line x1="114" y1="146" x2="114" y2="88" />
          <line x1="127" y1="146" x2="127" y2="94" />
          <line x1="140" y1="146" x2="140" y2="86" />
        </g>

        {/* Sequential rapid-ping cyan vertices atop the burst impulses */}
        <DiamondPoint cx={88} cy={104} color="#38BDF8" size={3.2} className="animate-probe-ping-1" />
        <DiamondPoint cx={101} cy={96} color="#38BDF8" size={3.2} className="animate-probe-ping-2" />
        <DiamondPoint cx={114} cy={88} color="#38BDF8" size={3.5} className="animate-probe-ping-3" />
        <DiamondPoint cx={127} cy={94} color="#38BDF8" size={3.2} className="animate-probe-ping-2" />
        <DiamondPoint cx={140} cy={86} color="#38BDF8" size={3.5} className="animate-probe-ping-4" />

        {/* Animated sliding 2-minute wireframe detection window */}
        <g className="animate-velocity-window">
          <rect
            x="80"
            y="76"
            width="68"
            height="76"
            fill="none"
            stroke="#8A94A6"
            strokeWidth="1"
            strokeDasharray="3 2.5"
          />
          <DiamondPoint cx={80} cy={76} color="#38BDF8" size={3.3} />
          <DiamondPoint cx={148} cy={76} color="#38BDF8" size={3.3} />
          <DiamondPoint cx={80} cy={152} color="#38BDF8" size={3.3} />
          <DiamondPoint cx={148} cy={152} color="#38BDF8" size={3.3} />
        </g>
      </svg>
    ),
  },
  {
    index: "2",
    title: "Impossible travel across physical terminals",
    detail:
      "Stateful distance checks compare consecutive ATM, POS, and QRIS swipes, flagging cloned cards when two physical events occur over 500 km apart within 30 minutes.",
    spanClass: "md:col-span-2",
    artwork: (
      <svg viewBox="0 0 180 180" className="h-44 w-44" aria-hidden="true">
        {/* Outer globe silhouette */}
        <circle cx="90" cy="90" r="64" fill="none" stroke="#647082" strokeWidth="1" />

        {/* Dotted equatorial & polar axes */}
        <ellipse
          cx="90"
          cy="90"
          rx="64"
          ry="22"
          fill="none"
          stroke="#3A4352"
          strokeWidth="1"
          strokeDasharray="2 3.5"
        />
        <line x1="90" y1="26" x2="90" y2="154" stroke="#333B48" strokeWidth="1" strokeDasharray="1.5 3.5" />

        {/* Breathing 3D meridian ellipse */}
        <ellipse
          cx="90"
          cy="90"
          rx="34"
          ry="64"
          fill="none"
          stroke="#525D6F"
          strokeWidth="1"
          strokeDasharray="2.5 3.5"
          className="animate-modal-globe"
        />

        {/* High-velocity geodesic chord & sweeping arc between two distant terminals */}
        <line x1="44" y1="112" x2="136" y2="62" stroke="#475569" strokeWidth="1" strokeDasharray="2 3" />
        <path
          d="M 44 112 Q 82 32 136 62"
          fill="none"
          stroke="#94A3B8"
          strokeWidth="1.1"
        />
        <path
          d="M 44 112 Q 82 32 136 62"
          fill="none"
          stroke="#FB923C"
          strokeWidth="1.6"
          pathLength={100}
          className="animate-modal-arc-trace"
        />

        {/* Coral vertex markers at terminal points & apex */}
        <circle cx="44" cy="112" r="3.4" fill="#FB923C" />
        <circle cx="136" cy="62" r="3.4" fill="#FB923C" />
        <circle cx="87" cy="59" r="2.6" fill="#FDBA74" />
        <circle cx="90" cy="26" r="2.3" fill="#64748B" />
        <circle cx="90" cy="154" r="2.3" fill="#64748B" />
      </svg>
    ),
  },
  {
    index: "3",
    title: "Spending spikes and dynamic limit breaches",
    detail:
      "Transactions are scored against 30-day customer baselines and live account limits, enforcing updated thresholds immediately without waiting for batch syncs.",
    spanClass: "md:col-span-2",
    artwork: (
      <svg viewBox="0 0 180 180" className="h-44 w-44" aria-hidden="true">
        {/* Coordinate frame & dotted reference grid */}
        <g stroke="#323A47" strokeWidth="1" strokeDasharray="1.5 3.5">
          <line x1="26" y1="42" x2="156" y2="42" />
          <line x1="26" y1="118" x2="156" y2="118" />
          <line x1="62" y1="28" x2="62" y2="148" />
          <line x1="102" y1="28" x2="102" y2="148" />
          <line x1="134" y1="28" x2="134" y2="148" />
        </g>
        <polyline points="26,28 26,148 156,148" fill="none" stroke="#525D6F" strokeWidth="1" />

        {/* Dynamic Daily Limit Ceiling Line (horizontal threshold barrier at y = 84) */}
        <line
          x1="26"
          y1="84"
          x2="156"
          y2="84"
          stroke="#94A3B8"
          strokeWidth="1.1"
          strokeDasharray="4 3"
        />
        <rect x="23.5" y="81.5" width="5" height="5" fill="#A78BFA" />
        <rect x="153.5" y="81.5" width="5" height="5" fill="#A78BFA" />

        {/* Calm 30-day customer baseline + sharp spike piercing through the limit ceiling */}
        <polyline
          points="34,128 56,123 78,127 102,120 134,34 150,70"
          fill="none"
          stroke="#64748B"
          strokeWidth="1.15"
          strokeLinejoin="round"
        />
        {/* Animated violet surge tracing along baseline and spiking past the limit */}
        <polyline
          points="34,128 56,123 78,127 102,120 134,34 150,70"
          fill="none"
          stroke="#A78BFA"
          strokeWidth="1.75"
          strokeLinejoin="round"
          pathLength={100}
          className="animate-spike-trace"
        />

        {/* Quiet historical baseline dots */}
        <circle cx="34" cy="128" r="2.2" fill="#64748B" />
        <circle cx="56" cy="123" r="2.2" fill="#64748B" />
        <circle cx="78" cy="127" r="2.2" fill="#64748B" />
        <circle cx="102" cy="120" r="2.4" fill="#94A3B8" />

        {/* Breach intersection ring (where spike crosses y = 84 at x = 115.4) + Delta bracket */}
        <g className="animate-breach-pulse">
          {/* Wireframe breach callout box highlighting the overshoot above the limit */}
          <rect
            x="115"
            y="34"
            width="28"
            height="50"
            fill="none"
            stroke="#7C8AA0"
            strokeWidth="0.95"
            strokeDasharray="2 2.5"
          />
          {/* Limit pierce marker */}
          <circle cx="115.4" cy="84" r="5.5" fill="none" stroke="#A78BFA" strokeWidth="1" />
          <circle cx="115.4" cy="84" r="2.5" fill="#A78BFA" />
          {/* Spike apex vertex */}
          <DiamondPoint cx={134} cy={34} color="#C4B5FD" size={4.2} />
        </g>
      </svg>
    ),
  },
  {
    index: "4",
    title: "Instant card freezes and merchant blocks",
    detail:
      "Status mutations from core banking databases stream straight into active fraud rules, blocking compromised cards and banned merchants the moment an analyst acts.",
    spanClass: "md:col-span-3",
    artwork: (
      <svg viewBox="0 0 180 180" className="h-44 w-44" aria-hidden="true">
        {/* Dotted structural alignment crosshairs */}
        <g stroke="#313946" strokeWidth="1" strokeDasharray="1.5 3.5">
          <line x1="90" y1="20" x2="90" y2="160" />
          <line x1="16" y1="94" x2="164" y2="94" />
        </g>

        {/* Precision Wireframe Payment Card */}
        <g fill="none" stroke="#8A94A6" strokeWidth="1.1">
          <rect x="28" y="60" width="96" height="62" rx="5.5" />
          {/* Magnetic / header band */}
          <line x1="28" y1="75" x2="124" y2="75" stroke="#525D6F" />
          {/* EMV Chip wireframe */}
          <rect x="38" y="85" width="16" height="12" rx="2" stroke="#94A3B8" />
          <line x1="46" y1="85" x2="46" y2="97" stroke="#525D6F" />
          <line x1="38" y1="91" x2="54" y2="91" stroke="#525D6F" />
          {/* Card number tracks */}
          <line x1="38" y1="108" x2="68" y2="108" stroke="#525D6F" strokeDasharray="4 2.5" />
          <line x1="74" y1="108" x2="104" y2="108" stroke="#525D6F" strokeDasharray="4 2.5" />
        </g>

        {/* Interlocking Geometric Wireframe Padlock (on right edge of card) */}
        <g transform="translate(106, 52)">
          {/* Animated shackle clicking shut */}
          <path
            d="M 11 26 V 13 A 11 11 0 0 1 33 13 V 26"
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="1.3"
            strokeLinecap="round"
            className="animate-lock-shackle"
          />
          {/* Solid dark matte backing inside lock body so card lines don't clutter keyhole */}
          <rect
            x="4"
            y="26"
            width="36"
            height="30"
            rx="3.5"
            fill="#0B0E14"
            stroke="#CBD5E1"
            strokeWidth="1.15"
          />
          {/* Keyhole vertex + stem */}
          <circle cx="22" cy="39" r="2.8" fill="#34D399" />
          <line x1="22" y1="41.5" x2="22" y2="48" stroke="#34D399" strokeWidth="1.4" strokeLinecap="round" />
        </g>

        {/* Animated 4-Corner Emerald Containment Freeze Boundary clamping around the card */}
        <g className="animate-freeze-clamp">
          <rect
            x="20"
            y="44"
            width="140"
            height="88"
            fill="none"
            stroke="#475569"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          {[
            [20, 44],
            [160, 44],
            [160, 132],
            [20, 132],
          ].map(([x, y]) => (
            <rect
              key={`${x}-${y}`}
              x={x - 2.8}
              y={y - 2.8}
              width="5.6"
              height="5.6"
              fill="#34D399"
            />
          ))}
        </g>
      </svg>
    ),
  },
  {
    index: "5",
    title: "Shift-left schema contracts and quarantine",
    detail:
      "Upstream schema validation isolates malformed amounts, invalid currencies, and corrupt coordinates into a dead-letter queue so broken events never pollute open tables.",
    spanClass: "md:col-span-3",
    artwork: (
      <svg viewBox="0 0 180 180" className="h-44 w-44" aria-hidden="true">
        {/* Dotted shift-left gate axis & baseline guides */}
        <g stroke="#313946" strokeWidth="1" strokeDasharray="1.5 3.5">
          <line x1="76" y1="20" x2="76" y2="162" />
          <line x1="16" y1="74" x2="164" y2="74" />
        </g>

        {/* 1. Valid Stream Track (straight left -> through gate -> clean table) */}
        <line x1="18" y1="64" x2="134" y2="64" stroke="#525D6F" strokeWidth="1.05" />
        <line
          x1="18"
          y1="64"
          x2="134"
          y2="64"
          stroke="#60A5FA"
          strokeWidth="1.8"
          strokeLinecap="round"
          pathLength={100}
          className="animate-contract-pass"
        />

        {/* 2. Corrupt Stream Track (enters gate -> deflected down into Quarantine DLQ) */}
        <path
          d="M 18 84 L 76 84 L 76 130 Q 76 138 84 138 L 122 138"
          fill="none"
          stroke="#525D6F"
          strokeWidth="1.05"
          strokeDasharray="2.5 2.5"
        />
        <path
          d="M 18 84 L 76 84 L 76 130 Q 76 138 84 138 L 122 138"
          fill="none"
          stroke="#FBBF24"
          strokeWidth="1.8"
          strokeLinecap="round"
          pathLength={100}
          className="animate-contract-quarantine"
        />

        {/* Incoming raw event origin points on the far left */}
        <circle cx="18" cy="64" r="2.3" fill="#60A5FA" />
        <circle cx="18" cy="84" r="2.3" fill="#FBBF24" />

        {/* SHIFT-LEFT SCHEMA CONTRACT GATE (sits cleanly over the split point) */}
        <g>
          <rect
            x="54"
            y="42"
            width="44"
            height="64"
            rx="3.5"
            fill="#0B0E14"
            stroke="#94A3B8"
            strokeWidth="1.15"
          />
          {/* Structured schema field rows inside the contract */}
          <g stroke="#525D6F" strokeWidth="1" fill="none">
            <rect x="61" y="52" width="5" height="5" stroke="#7E899B" />
            <line x1="70" y1="54.5" x2="91" y2="54.5" />

            <rect x="61" y="71.5" width="5" height="5" stroke="#7E899B" />
            <line x1="70" y1="74" x2="91" y2="74" />

            <rect x="61" y="91" width="5" height="5" stroke="#7E899B" />
            <line x1="70" y1="93.5" x2="91" y2="93.5" />
          </g>

          {/* Animated horizontal schema validation scan line */}
          <line
            x1="56"
            y1="74"
            x2="96"
            y2="74"
            stroke="#60A5FA"
            strokeWidth="1.35"
            className="animate-schema-scan"
          />

          {/* 4 Sky-Blue Diamond Contract Vertices */}
          <DiamondPoint cx={54} cy={42} color="#60A5FA" size={3.4} />
          <DiamondPoint cx={98} cy={42} color="#60A5FA" size={3.4} />
          <DiamondPoint cx={98} cy={106} color="#60A5FA" size={3.4} />
          <DiamondPoint cx={54} cy={106} color="#60A5FA" size={3.4} />
        </g>

        {/* TOP-RIGHT: Clean Protected Analytical Table */}
        <g fill="none" stroke="#8A94A6" strokeWidth="1.05">
          <rect x="134" y="46" width="28" height="36" rx="2.5" />
          <line x1="134" y1="56" x2="162" y2="56" stroke="#525D6F" />
          <line x1="134" y1="69" x2="162" y2="69" stroke="#525D6F" />
          <line x1="144" y1="56" x2="144" y2="82" stroke="#525D6F" />
        </g>
        <DiamondPoint cx={134} cy={64} color="#60A5FA" size={3.1} />

        {/* BOTTOM-RIGHT: Quarantine / Dead-Letter Isolation Cage */}
        <g>
          <rect
            x="122"
            y="118"
            width="40"
            height="38"
            rx="3"
            fill="none"
            stroke="#7E899B"
            strokeWidth="1"
            strokeDasharray="3 2.5"
          />
          {/* 4 Amber Quarantine Corner Vertices */}
          {[
            [122, 118],
            [162, 118],
            [162, 156],
            [122, 156],
          ].map(([x, y]) => (
            <rect
              key={`${x}-${y}`}
              x={x - 2.3}
              y={y - 2.3}
              width="4.6"
              height="4.6"
              fill="#FBBF24"
            />
          ))}

          {/* Tilted malformed payload with X rejection cross inside quarantine */}
          <g transform="translate(142, 137)">
            <g className="animate-quarantine-hit">
              <rect
                x="-8"
                y="-8"
                width="16"
                height="16"
                rx="1.5"
                fill="none"
                stroke="#94A3B8"
                strokeWidth="1"
              />
              <line x1="-3.8" y1="-3.8" x2="3.8" y2="3.8" stroke="#FBBF24" strokeWidth="1.35" strokeLinecap="round" />
              <line x1="3.8" y1="-3.8" x2="-3.8" y2="3.8" stroke="#FBBF24" strokeWidth="1.35" strokeLinecap="round" />
            </g>
          </g>
        </g>
      </svg>
    ),
  },
];

export function UseCasesModalGrid() {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0B0E14]">
      <div className="grid grid-cols-1 divide-y divide-slate-800/90 md:grid-cols-6 md:divide-y-0">
        {USE_CASE_ITEMS.map((item, idx) => {
          /* Architectural 1px hairlines for 3-on-top + 2-on-bottom grid */
          const borderClasses = [
            idx < 3 ? "md:border-b md:border-slate-800/90" : "",
            idx === 0 || idx === 1 ? "md:border-r md:border-slate-800/90" : "",
            idx === 3 ? "md:border-r md:border-slate-800/90" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <article
              key={item.index}
              className={`flex flex-col justify-between p-7 transition-colors hover:bg-[#10151F] sm:p-8 ${item.spanClass} ${borderClasses}`}
            >
              {/* Top-left quiet index number */}
              <div className="font-mono text-xs text-slate-400">{item.index}</div>

              {/* Large centered geometric wireframe animation stage */}
              <div className="my-8 flex items-center justify-center sm:my-10">
                {item.artwork}
              </div>

              {/* Crisp editorial title & improved copy */}
              <div>
                <h3 className="text-base font-semibold tracking-tight text-slate-50">
                  {item.title}
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-400">
                  {item.detail}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

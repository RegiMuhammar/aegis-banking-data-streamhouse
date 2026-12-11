"use client";

import React from "react";

export function ArchitectureInteractive() {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-8">
      {/* =================================================================== */}
      {/* DESKTOP & TABLET: Confluent-Inspired Minimalist Streamhouse Diagram */}
      {/* =================================================================== */}
      <div className="hidden sm:block">
        <svg
          viewBox="0 0 920 540"
          className="block h-auto w-full"
          role="img"
          aria-label="Minimalist Data Streamhouse architecture: Core Banking, Payment Switch, and ISO Reference stream into a unified Schema, Flink, and Redpanda pillar, serving Hot Alerts, Live Risk State, and Open Lakehouse tables for AI Copilot, Risk Desk, and Audit Analytics under shift-left governance"
        >
          <defs>
            {/* Confluent-style soft ice-blue inner vignette for square tiles */}
            <radialGradient id="tileVignette" cx="50%" cy="48%" r="68%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="60%" stopColor="#FFFFFF" />
              <stop offset="86%" stopColor="#E6F4FE" />
              <stop offset="100%" stopColor="#CCE8FD" />
            </radialGradient>

            {/* Confluent-style soft mint-emerald inner vignette for governance pills */}
            <radialGradient id="greenPillVignette" cx="50%" cy="50%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="68%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#D1FAE5" />
            </radialGradient>

            {/* Central Royal-Blue Streamhouse Pillar */}
            <linearGradient id="bluePillarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#1664FF" />
              <stop offset="50%" stopColor="#1254E7" />
              <stop offset="100%" stopColor="#0E44C4" />
            </linearGradient>

            {/* Fading green connector leading into sync circles */}
            <linearGradient id="greenLeadGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.85" />
            </linearGradient>

            {/* Subtle card elevation */}
            <filter id="softTileShadow" x="-10%" y="-10%" width="120%" height="125%">
              <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#0F172A" floodOpacity="0.045" />
            </filter>
          </defs>

          {/* =============================================================== */}
          {/* TOP GOVERNANCE PILL & DASHED RULE CONNECTOR                     */}
          {/* =============================================================== */}
          {/* Dashed arrow: Governance Pill -> Top of Blue Pillar */}
          <path
            d="M 468 44 L 327 44 Q 313 44 313 58 L 313 80"
            fill="none"
            stroke="#64748B"
            strokeWidth="1.5"
            strokeLinecap="round"
            className="animate-arch-rule-dash"
          />
          <path
            d="M 307.5 75 L 313 81.5 L 318.5 75"
            fill="none"
            stroke="#64748B"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x="392"
            y="34"
            textAnchor="middle"
            fill="#475569"
            fontSize="11.5"
            fontWeight="500"
          >
            Rules, contracts &amp; DLQ
          </text>

          {/* Dashed green vertical link from Top Pill into Sync Lane */}
          <line
            x1="660"
            y1="64"
            x2="660"
            y2="88"
            stroke="#6EE7B7"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />

          {/* Top Governance Pill */}
          <g transform="translate(478, 24)" filter="url(#softTileShadow)">
            <rect
              width="352"
              height="40"
              rx="20"
              fill="url(#greenPillVignette)"
              stroke="#6EE7B7"
              strokeWidth="1.2"
            />
            {/* Minimal inspect/policy icon */}
            <g transform="translate(22, 11)" fill="none" stroke="#0F172A" strokeWidth="1.5">
              <rect x="0" y="0" width="16" height="16" rx="2.5" />
              <circle cx="8" cy="8" r="3.8" />
              <path d="M 11 11 L 14.5 14.5" strokeLinecap="round" />
            </g>
            <text
              x="48"
              y="24.5"
              fill="#0F172A"
              fontSize="12.5"
              fontWeight="600"
            >
              Shift-left quality, DLQ &amp; governance
            </text>
          </g>

          {/* =============================================================== */}
          {/* GREEN VERTICAL GOVERNANCE / SYNC LANE (Between Col 3 & Col 4)   */}
          {/* =============================================================== */}
          <rect
            x="634"
            y="88"
            width="52"
            height="368"
            rx="26"
            fill="#F0FDF4"
            stroke="#86EFAC"
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />

          {/* 3 Sync Connectors across rows y = 158, 274, 390 */}
          {[158, 274, 390].map((cy) => (
            <g key={cy}>
              {/* Base soft lead-in from Col 3 */}
              <line
                x1="592"
                y1={cy}
                x2="643"
                y2={cy}
                stroke="#A7F3D0"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              {/* Base outgoing line to Col 4 */}
              <line
                x1="677"
                y1={cy}
                x2="722"
                y2={cy}
                stroke="#A7F3D0"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              {/* Animated emerald pulse flowing from Col 3 -> Col 4 */}
              <line
                x1="592"
                y1={cy}
                x2="722"
                y2={cy}
                pathLength={100}
                stroke="#10B981"
                strokeWidth="2.1"
                strokeLinecap="round"
                className="animate-arch-stage-3"
              />
              <path
                d={`M 716 ${cy - 5.5} L 723 ${cy} L 716 ${cy + 5.5}`}
                fill="none"
                stroke="#10B981"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Circular sync badge (sits cleanly over the continuous flow line) */}
              <circle
                cx="660"
                cy={cy}
                r="16.5"
                fill="url(#greenPillVignette)"
                stroke="#6EE7B7"
                strokeWidth="1.2"
              />
              {/* Crisp minimal sync arrows inside badge with calm medium-slow rotation */}
              <g transform={`translate(660, ${cy})`}>
                <g
                  className="animate-sync-spin"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M -5 -2 A 5.2 5.2 0 0 1 4.5 -2.5" />
                  <path d="M 2.5 -5 L 5 -2.2 L 2.2 -0.5" />
                  <path d="M 5 2 A 5.2 5.2 0 0 1 -4.5 2.5" />
                  <path d="M -2.5 5 L -5 2.2 L -2.2 0.5" />
                </g>
              </g>
            </g>
          ))}

          {/* =============================================================== */}
          {/* COLUMN 1: SOURCES (Left 3 Tiles)                                */}
          {/* =============================================================== */}
          {/* Tile 1: Core Banking OLTP */}
          <g transform="translate(48, 106)" filter="url(#softTileShadow)">
            <rect
              width="124"
              height="104"
              rx="18"
              fill="url(#tileVignette)"
              stroke="#93C5FD"
              strokeWidth="1.1"
            />
            {/* Server / DB bars icon */}
            <g transform="translate(48, 22)" fill="none" stroke="#0F172A" strokeWidth="1.6">
              <rect x="0" y="2" width="28" height="9" rx="1.8" />
              <rect x="0" y="15" width="28" height="9" rx="1.8" />
              <line x1="6" y1="0" x2="6" y2="11" stroke="#0284C7" strokeWidth="1.8" />
              <circle cx="22" cy="6.5" r="1" fill="#0F172A" stroke="none" />
              <circle cx="22" cy="19.5" r="1" fill="#0F172A" stroke="none" />
            </g>
            <text x="62" y="72" textAnchor="middle" fill="#0F172A" fontSize="12.5" fontWeight="600">
              Core Banking
            </text>
            <text x="62" y="88" textAnchor="middle" fill="#64748B" fontSize="10.5">
              PostgreSQL CDC
            </text>
          </g>

          {/* Tile 2: Payment Switch */}
          <g transform="translate(48, 222)" filter="url(#softTileShadow)">
            <rect
              width="124"
              height="104"
              rx="18"
              fill="url(#tileVignette)"
              stroke="#93C5FD"
              strokeWidth="1.1"
            />
            {/* Overlapping payment app frames icon */}
            <g transform="translate(48, 21)" fill="none" stroke="#0F172A" strokeWidth="1.6">
              <rect x="7" y="6" width="19" height="19" rx="2" />
              <path d="M 3 17 L 3 3 L 17 3" strokeLinecap="round" strokeLinejoin="round" />
              <line x1="0" y1="11" x2="9" y2="11" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" />
            </g>
            <text x="62" y="72" textAnchor="middle" fill="#0F172A" fontSize="12.5" fontWeight="600">
              Payment Switch
            </text>
            <text x="62" y="88" textAnchor="middle" fill="#64748B" fontSize="10.5">
              Card · QRIS · POS
            </text>
          </g>

          {/* Tile 3: ISO Reference */}
          <g transform="translate(48, 338)" filter="url(#softTileShadow)">
            <rect
              width="124"
              height="104"
              rx="18"
              fill="url(#tileVignette)"
              stroke="#93C5FD"
              strokeWidth="1.1"
            />
            {/* Hexagon reference icon */}
            <g transform="translate(48, 21)" fill="none" stroke="#0F172A" strokeWidth="1.6">
              <polygon
                points="14,2 25,8.5 25,21.5 14,28 3,21.5 3,8.5"
                strokeLinejoin="round"
              />
              <circle cx="14" cy="15" r="3.2" stroke="#0284C7" strokeWidth="1.8" />
            </g>
            <text x="62" y="72" textAnchor="middle" fill="#0F172A" fontSize="12.5" fontWeight="600">
              ISO Reference
            </text>
            <text x="62" y="88" textAnchor="middle" fill="#64748B" fontSize="10.5">
              MCC · FX · BIN
            </text>
          </g>

          {/* Merge Bracket Arrow: Col 1 -> Blue Pillar (Base track + Stage 1 animated pulses) */}
          <g
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M 184 158 L 198 158 Q 210 158 210 170 L 210 378 Q 210 390 198 390 L 184 390" />
            <line x1="184" y1="274" x2="237" y2="274" />
          </g>
          <g
            fill="none"
            stroke="#1664FF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              d="M 184 158 L 198 158 Q 210 158 210 170 L 210 262 Q 210 274 222 274 L 237 274"
              pathLength={100}
              className="animate-arch-stage-1"
            />
            <line
              x1="184"
              y1="274"
              x2="237"
              y2="274"
              pathLength={100}
              className="animate-arch-stage-1"
            />
            <path
              d="M 184 390 L 198 390 Q 210 390 210 378 L 210 286 Q 210 274 222 274 L 237 274"
              pathLength={100}
              className="animate-arch-stage-1"
            />
          </g>
          <path
            d="M 231 268.5 L 238 274 L 231 279.5"
            fill="none"
            stroke="#1664FF"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* =============================================================== */}
          {/* COLUMN 2: CENTRAL STREAMHOUSE BLUE PILLAR                       */}
          {/* =============================================================== */}
          <g transform="translate(250, 92)" filter="url(#softTileShadow)">
            <rect
              width="126"
              height="364"
              rx="24"
              fill="url(#bluePillarGrad)"
            />

            {/* Hairline dividers */}
            <line x1="24" y1="121" x2="102" y2="121" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1" />
            <line x1="24" y1="243" x2="102" y2="243" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1" />

            {/* Slot 1: Schema */}
            <g transform="translate(49, 26)" fill="none" stroke="#FFFFFF" strokeWidth="1.4">
              <rect x="0" y="0" width="7" height="7" rx="1" />
              <rect x="10.5" y="0" width="7" height="7" rx="1" />
              <rect x="21" y="2" width="7" height="3" rx="1" fill="#7DD3FC" stroke="none" />
              <rect x="0" y="10.5" width="7" height="7" rx="1" />
              <rect x="10.5" y="10.5" width="7" height="7" rx="1" />
              <rect x="21" y="10.5" width="7" height="7" rx="1" />
              <rect x="0" y="21" width="7" height="7" rx="1" />
              <rect x="10.5" y="21" width="7" height="7" rx="1" />
              <rect x="21" y="21" width="7" height="7" rx="1" />
            </g>
            <text x="63" y="80" textAnchor="middle" fill="#FFFFFF" fontSize="13.5" fontWeight="600">
              Schema
            </text>
            <text x="63" y="96" textAnchor="middle" fill="#BFDBFE" fontSize="10.5">
              JSON Registry
            </text>

            {/* Slot 2: Flink */}
            <g transform="translate(47, 146)" fill="none" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round">
              <path d="M 3 22 C 6 12, 16 10, 21 4 C 23 11, 28 12, 29 18 C 29 24, 23 28, 15 28 C 8 28, 3 25, 3 22 Z" strokeLinejoin="round" />
              <path d="M 9 20 C 12 16, 17 16, 20 12" stroke="#7DD3FC" />
            </g>
            <text x="63" y="201" textAnchor="middle" fill="#FFFFFF" fontSize="13.5" fontWeight="600">
              Flink
            </text>
            <text x="63" y="217" textAnchor="middle" fill="#BFDBFE" fontSize="10.5">
              Stateful SQL
            </text>

            {/* Slot 3: Redpanda (Kafka-compatible log) */}
            <g transform="translate(49, 267)" fill="none" stroke="#FFFFFF" strokeWidth="1.6">
              <circle cx="14" cy="14" r="3.2" />
              <circle cx="14" cy="3.5" r="2.5" />
              <circle cx="14" cy="24.5" r="2.5" />
              <circle cx="24" cy="8.5" r="2.5" stroke="#7DD3FC" />
              <circle cx="24" cy="19.5" r="2.5" />
              <line x1="14" y1="6" x2="14" y2="10.8" />
              <line x1="14" y1="17.2" x2="14" y2="22" />
              <line x1="16.8" y1="12.4" x2="21.6" y2="9.7" />
              <line x1="16.8" y1="15.6" x2="21.6" y2="18.3" />
            </g>
            <text x="63" y="321" textAnchor="middle" fill="#FFFFFF" fontSize="13.5" fontWeight="600">
              Redpanda
            </text>
            <text x="63" y="337" textAnchor="middle" fill="#BFDBFE" fontSize="10.5">
              Kafka Event Log
            </text>
          </g>

          {/* Fan-Out Bracket Arrow: Blue Pillar -> Col 3 (Base track + Stage 2 animated pulses) */}
          <g
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="388" y1="274" x2="443" y2="274" />
            <path d="M 414 274 L 414 170 Q 414 158 426 158 L 443 158" />
            <path d="M 414 274 L 414 378 Q 414 390 426 390 L 443 390" />
          </g>
          <g
            fill="none"
            stroke="#1664FF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              d="M 388 274 L 402 274 Q 414 274 414 262 L 414 170 Q 414 158 426 158 L 443 158"
              pathLength={100}
              className="animate-arch-stage-2"
            />
            <line
              x1="388"
              y1="274"
              x2="443"
              y2="274"
              pathLength={100}
              className="animate-arch-stage-2"
            />
            <path
              d="M 388 274 L 402 274 Q 414 274 414 286 L 414 378 Q 414 390 426 390 L 443 390"
              pathLength={100}
              className="animate-arch-stage-2"
            />
          </g>
          <g
            fill="none"
            stroke="#1664FF"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M 437 152.5 L 444 158 L 437 163.5" />
            <path d="M 437 268.5 L 444 274 L 437 279.5" />
            <path d="M 437 384.5 L 444 390 L 437 395.5" />
          </g>

          {/* =============================================================== */}
          {/* COLUMN 3: DUAL SERVING STORES (Middle-Right 3 Tiles)            */}
          {/* =============================================================== */}
          {/* Tile 1: Hot Alert Store */}
          <g transform="translate(456, 106)" filter="url(#softTileShadow)">
            <rect
              width="124"
              height="104"
              rx="18"
              fill="url(#tileVignette)"
              stroke="#93C5FD"
              strokeWidth="1.1"
            />
            <g transform="translate(48, 22)" fill="none" stroke="#0F172A" strokeWidth="1.6">
              <rect x="0" y="2" width="28" height="9" rx="1.8" />
              <rect x="0" y="15" width="28" height="9" rx="1.8" />
              <line x1="6" y1="0" x2="6" y2="11" stroke="#0284C7" strokeWidth="1.8" />
              <circle cx="22" cy="6.5" r="1" fill="#0F172A" stroke="none" />
              <circle cx="22" cy="19.5" r="1" fill="#0F172A" stroke="none" />
            </g>
            <text x="62" y="72" textAnchor="middle" fill="#0F172A" fontSize="12.5" fontWeight="600">
              Hot Alert Store
            </text>
            <text x="62" y="88" textAnchor="middle" fill="#64748B" fontSize="10.5">
              ClickHouse &lt;1s
            </text>
          </g>

          {/* Tile 2: Live Risk State */}
          <g transform="translate(456, 222)" filter="url(#softTileShadow)">
            <rect
              width="124"
              height="104"
              rx="18"
              fill="url(#tileVignette)"
              stroke="#93C5FD"
              strokeWidth="1.1"
            />
            <g transform="translate(48, 22)" fill="none" stroke="#0F172A" strokeWidth="1.6">
              <rect x="1" y="2" width="26" height="22" rx="2" />
              <line x1="1" y1="9" x2="27" y2="9" />
              <line x1="11" y1="9" x2="11" y2="24" />
              <rect x="16.5" y="14" width="4.5" height="4.5" rx="0.8" fill="#0284C7" stroke="none" />
            </g>
            <text x="62" y="72" textAnchor="middle" fill="#0F172A" fontSize="12.5" fontWeight="600">
              Live Risk State
            </text>
            <text x="62" y="88" textAnchor="middle" fill="#64748B" fontSize="10.5">
              Account &amp; Card
            </text>
          </g>

          {/* Tile 3: Open Lakehouse */}
          <g transform="translate(456, 338)" filter="url(#softTileShadow)">
            <rect
              width="124"
              height="104"
              rx="18"
              fill="url(#tileVignette)"
              stroke="#93C5FD"
              strokeWidth="1.1"
            />
            <g transform="translate(48, 21)" fill="none" stroke="#0F172A" strokeWidth="1.6">
              <ellipse cx="15" cy="6" rx="9" ry="3.5" />
              <path d="M 6 6 V 22 C 6 24, 10 25.5, 15 25.5 C 20 25.5, 24 24, 24 22 V 6" />
              <path d="M 6 14 C 6 16, 10 17.5, 15 17.5 C 20 17.5, 24 16, 24 14" />
              <line x1="1" y1="11" x2="10" y2="11" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" />
            </g>
            <text x="62" y="72" textAnchor="middle" fill="#0F172A" fontSize="12.5" fontWeight="600">
              Open Lakehouse
            </text>
            <text x="62" y="88" textAnchor="middle" fill="#64748B" fontSize="10.5">
              Apache Iceberg
            </text>
          </g>

          {/* =============================================================== */}
          {/* COLUMN 4: CONSUMERS (Far-Right 3 Tiles)                         */}
          {/* =============================================================== */}
          {/* Tile 1: AI Copilot (Agents) */}
          <g transform="translate(736, 106)" filter="url(#softTileShadow)">
            <rect
              width="136"
              height="104"
              rx="18"
              fill="url(#tileVignette)"
              stroke="#93C5FD"
              strokeWidth="1.1"
            />
            {/* Brain + circuit pins icon */}
            <g transform="translate(54, 21)" fill="none" stroke="#0F172A" strokeWidth="1.6" strokeLinecap="round">
              <path d="M 12 4 C 7.5 4, 4 7.5, 4 12 C 2.5 13, 2.5 16.5, 4 18 C 4 21.5, 7.5 24, 12 24 Z" strokeLinejoin="round" />
              <line x1="12" y1="9" x2="21" y2="6" />
              <line x1="12" y1="14" x2="23" y2="14" stroke="#0284C7" />
              <line x1="12" y1="19" x2="21" y2="22" />
              <circle cx="22.5" cy="5.5" r="1.7" fill="#0F172A" stroke="none" />
              <circle cx="24.5" cy="14" r="2" fill="#0284C7" stroke="none" />
              <circle cx="22.5" cy="22.5" r="1.7" fill="#0F172A" stroke="none" />
            </g>
            <text x="68" y="72" textAnchor="middle" fill="#0F172A" fontSize="12.5" fontWeight="600">
              AI Agents
            </text>
            <text x="68" y="88" textAnchor="middle" fill="#64748B" fontSize="10.5">
              LangGraph Copilot
            </text>
          </g>

          {/* Tile 2: Risk Desk Applications */}
          <g transform="translate(736, 222)" filter="url(#softTileShadow)">
            <rect
              width="136"
              height="104"
              rx="18"
              fill="url(#tileVignette)"
              stroke="#93C5FD"
              strokeWidth="1.1"
            />
            <g transform="translate(54, 21)" fill="none" stroke="#0F172A" strokeWidth="1.6">
              <rect x="7" y="6" width="19" height="19" rx="2" />
              <path d="M 3 17 L 3 3 L 17 3" strokeLinecap="round" strokeLinejoin="round" />
              <line x1="0" y1="11" x2="9" y2="11" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" />
            </g>
            <text x="68" y="72" textAnchor="middle" fill="#0F172A" fontSize="12.5" fontWeight="600">
              Risk Desk App
            </text>
            <text x="68" y="88" textAnchor="middle" fill="#64748B" fontSize="10.5">
              Live Ops &amp; Freeze
            </text>
          </g>

          {/* Tile 3: Audit & Analytics */}
          <g transform="translate(736, 338)" filter="url(#softTileShadow)">
            <rect
              width="136"
              height="104"
              rx="18"
              fill="url(#tileVignette)"
              stroke="#93C5FD"
              strokeWidth="1.1"
            />
            <g transform="translate(54, 22)" fill="none" stroke="#0F172A" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M 3 3 V 23 H 25" />
              <path d="M 7 17 L 12.5 11.5 L 16.5 15 L 23 7" stroke="#0284C7" strokeWidth="1.9" />
            </g>
            <text x="68" y="72" textAnchor="middle" fill="#0F172A" fontSize="12.5" fontWeight="600">
              Audit &amp; Analytics
            </text>
            <text x="68" y="88" textAnchor="middle" fill="#64748B" fontSize="10.5">
              Time Travel SQL
            </text>
          </g>

          {/* =============================================================== */}
          {/* BOTTOM SUMMARY CALLOUT PILL                                     */}
          {/* =============================================================== */}
          <g transform="translate(180, 482)" filter="url(#softTileShadow)">
            <rect
              width="560"
              height="40"
              rx="20"
              fill="url(#greenPillVignette)"
              stroke="#6EE7B7"
              strokeWidth="1.2"
            />
            <text
              x="280"
              y="24.5"
              textAnchor="middle"
              fill="#0F172A"
              fontSize="12.5"
              fontWeight="600"
            >
              Detect and govern banking changes as they stream, don&apos;t wait on batch cycles
            </text>
          </g>
        </svg>
      </div>

      {/* =================================================================== */}
      {/* MOBILE (< 640px): Clean Vertical Adaptation for Readable Typography */}
      {/* =================================================================== */}
      <div className="space-y-3 sm:hidden">
        <div className="rounded-full border border-emerald-300 bg-emerald-50/60 px-3.5 py-2 text-center text-xs font-semibold text-ink">
          Shift-left quality, DLQ &amp; governance
        </div>

        {/* Sources */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { title: "Core Banking", sub: "PostgreSQL CDC" },
            { title: "Payment Switch", sub: "Card · QRIS · POS" },
            { title: "ISO Reference", sub: "MCC · FX · BIN" },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-sky-200 bg-gradient-to-b from-white to-sky-50/70 p-2.5 text-center"
            >
              <div className="text-xs font-semibold text-ink">{item.title}</div>
              <div className="mt-0.5 text-[10px] text-muted">{item.sub}</div>
            </div>
          ))}
        </div>

        <div className="text-center text-xs text-slate-400" aria-hidden="true">
          ↓
        </div>

        {/* Central Blue Streamhouse Bar */}
        <div className="grid grid-cols-3 divide-x divide-white/20 rounded-2xl bg-[#1254E7] py-3.5 text-center text-white">
          <div className="px-2">
            <div className="text-xs font-semibold">Schema</div>
            <div className="text-[10px] text-blue-200">JSON Registry</div>
          </div>
          <div className="px-2">
            <div className="text-xs font-semibold">Flink</div>
            <div className="text-[10px] text-blue-200">Stateful SQL</div>
          </div>
          <div className="px-2">
            <div className="text-xs font-semibold">Redpanda</div>
            <div className="text-[10px] text-blue-200">Kafka Log</div>
          </div>
        </div>

        <div className="text-center text-xs text-emerald-600" aria-hidden="true">
          ↓
        </div>

        {/* Serving -> Consumers pairs */}
        <div className="space-y-2">
          {[
            { left: "Hot Alert Store", leftSub: "ClickHouse <1s", right: "AI Agents", rightSub: "LangGraph Copilot" },
            { left: "Live Risk State", leftSub: "Account & Card", right: "Risk Desk App", rightSub: "Live Ops & Freeze" },
            { left: "Open Lakehouse", leftSub: "Apache Iceberg", right: "Audit & Analytics", rightSub: "Time Travel SQL" },
          ].map((pair) => (
            <div key={pair.left} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <div className="rounded-xl border border-sky-200 bg-gradient-to-b from-white to-sky-50/70 p-2.5 text-center">
                <div className="text-xs font-semibold text-ink">{pair.left}</div>
                <div className="text-[10px] text-muted">{pair.leftSub}</div>
              </div>
              <span className="text-xs font-bold text-emerald-600" aria-hidden="true">
                →
              </span>
              <div className="rounded-xl border border-sky-200 bg-gradient-to-b from-white to-sky-50/70 p-2.5 text-center">
                <div className="text-xs font-semibold text-ink">{pair.right}</div>
                <div className="text-[10px] text-muted">{pair.rightSub}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-full border border-emerald-300 bg-emerald-50/60 px-3.5 py-2 text-center text-[11px] font-semibold text-ink">
          Detect and govern banking changes as they stream, don&apos;t wait on batch cycles
        </div>
      </div>
    </div>
  );
}

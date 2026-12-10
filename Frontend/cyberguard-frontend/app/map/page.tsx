"use client";

/*
  app/map/page.tsx
  ================
  THE SEA OF REALMS (full-screen, responsive edition): the whole page is ONE map, no page scrolling.

  HOW IT ADAPTS TO SCREENS (this is the new part):
    1. WIDE SCREENS (desktop, tablet, phone in landscape): the whole map is shown at once and scaled
       to fit ("contain" mode), exactly like before.
    2. NARROW SCREENS (phone in portrait): showing the whole map would make every island tiny and
       unreadable. So the map is scaled to the screen HEIGHT instead and becomes swipeable sideways
       ("pan" mode). It starts centred on your current mission, and a small "SWIPE" hint appears.
       The scrollbar is hidden, so nothing white shows up.
    3. LABELS SCALE WITH THE MAP: mission labels use container-query units (cqw), so they grow and
       shrink with the map instead of staying a fixed pixel size.
    4. PHONE EXTRAS: the page uses 100dvh (so mobile browser bars don't cut it off) and respects the
       notch / home-bar safe areas.
*/

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CyberShell from "@/components/layout/CyberShell";
import CompanionSkeleton from "@/components/mission/CompanionSkeleton";
import { TerminalHeader } from "@/components/ui/CyberInteractive";
import { ensureAudio, sfx } from "@/lib/mission/audio";
import type { SfxKind } from "@/lib/mission/audio";
import { useAuth } from "@/context/AuthContext";
import { fetchProgress, finaleStatus, moduleStatus } from "@/lib/progress";
import type { ProgressSnapshot } from "@/lib/progress";
import type { Mood } from "@/lib/mission/types";
import { useI18n, type TranslationKey } from "@/lib/i18n";

const MONO = { fontFamily: "var(--font-mono), ui-monospace, monospace" };

const W = 1400;
const H = 640;
const S = 1.1;

/* If the "fit the whole map" width would be narrower than this (in px), switch to swipe mode.
   Raise it to use swipe mode on more devices (e.g. 800), lower it to keep the full map longer. */
const MIN_FIT_W = 720;

/* Where the skeleton companion sits (map coordinates). x is capped so he never gets cut off. */
const COMPANION_X = Math.min(1380, W - 80);
const COMPANION_Y = 190;

type Status = "completed" | "available" | "locked";

interface Realm {
  id: string;
  order: number;
  title: string;
  brief: string;
  href: string;
  status: Status;
  color: string;
  x: number;
  y: number;
}

// Islands are spaced exactly 280 apart and alternate low / high / low / high / low,
// with equal margins on the left and right.
const BASE_MISSIONS: Realm[] = [
  { id: "vault", order: 1, title: "Locked Out", brief: "Strong passwords and 2FA stop hackers.", href: "/mission/vault", status: "available", color: "#34D399", x: 140, y: 450 },
  { id: "mirage", order: 2, title: "Phished", brief: "Spot fake emails and scams.", href: "/mission/spot-the-phish", status: "locked", color: "#22D3EE", x: 420, y: 335 },
  { id: "whisper", order: 3, title: "Manipulated", brief: "Outsmart fake calls and mind games.", href: "/mission/social-engineering", status: "locked", color: "#A855F7", x: 700, y: 450 },
  { id: "oracle", order: 4, title: "Overshared", brief: "Stop leaking secrets to AI.", href: "/mission/safe-ai", status: "locked", color: "#FBBF24", x: 980, y: 335 },
  { id: "takeover", order: 5, title: "The Takeover", brief: "Face the rogue AI. Prove what you learned.", href: "/mission/takeover", status: "locked", color: "#fb4b5b", x: 1260, y: 450 },
];

const MISSION_COPY_KEYS: Record<string, [TranslationKey, TranslationKey]> = {
  vault: ["map.vaultTitle", "map.vaultBrief"],
  mirage: ["map.phishTitle", "map.phishBrief"],
  whisper: ["map.socialTitle", "map.socialBrief"],
  oracle: ["map.aiTitle", "map.aiBrief"],
  takeover: ["map.takeoverTitle", "map.takeoverBrief"],
};

const MODULE_OF: Record<string, number> = { vault: 1, mirage: 2, whisper: 3, oracle: 4 };

function wavePath(y: number, amp: number, step = 100, len = 3800): string {
  let d = `M-1000 ${y} q${step / 2} ${-amp} ${step} 0`;
  for (let x = 0; x < len; x += step) d += ` t${step} 0`;
  return `${d} V2600 H-1000 Z`;
}
const WAVES = [
  { d: wavePath(200, 6), cls: "mp-w1", op: 0.35 },
  { d: wavePath(385, 8), cls: "mp-w2", op: 0.4 },
  { d: wavePath(485, 10), cls: "mp-w1", op: 0.42 },
  { d: wavePath(570, 12), cls: "mp-w2", op: 0.5 },
];
const STARS: [number, number, number][] = Array.from({ length: 34 }, (_, i) => [(i * 149 + 40) % W, 18 + ((i * 53) % 112), 1 + (i % 3) * 0.25]);

const CSS = `
.mp-w1 { animation: mpWave 16s linear infinite; }
.mp-w2 { animation: mpWave 11s linear infinite reverse; }
.mp-bob { animation: mpBob 5s ease-in-out infinite; }
.mp-twinkle { animation: mpTwinkle 3s ease-in-out infinite; }
.mp-flow { animation: mpFlow 1.4s linear infinite; }
.mp-ring { transform-box: fill-box; transform-origin: center; animation: mpRing 2.2s ease-out infinite; }
.mp-nibble { animation: mpNibble 2.4s ease-in-out infinite; }
.mp-blink { animation: mpBlink 1s steps(1) infinite; }
.mp-glitch { animation: mpGlitch 3s steps(1) infinite; }
.mp-pop { animation: mpPop .22s ease-out both; }
.mp-shake { animation: mpShake .4s ease-in-out; }
.mp-hint { animation: mpHint 1.6s ease-in-out infinite; }
@keyframes mpWave { to { transform: translateX(-200px); } }
@keyframes mpBob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-9px); } }
@keyframes mpTwinkle { 0%,100% { opacity: .25; } 50% { opacity: 1; } }
@keyframes mpFlow { to { stroke-dashoffset: -28; } }
@keyframes mpRing { 0% { transform: scale(.7); opacity: .8; } 100% { transform: scale(2.4); opacity: 0; } }
@keyframes mpNibble { 0%,100% { transform: translate(0,0); } 50% { transform: translate(7px,-5px); } }
@keyframes mpBlink { 50% { opacity: .15; } }
@keyframes mpGlitch { 0%,92%,100% { transform: translate(0,0); } 94% { transform: translate(-3px,1px); } 97% { transform: translate(3px,-1px); } }
@keyframes mpPop { from { opacity: 0; transform: scale(.95); } to { opacity: 1; transform: scale(1); } }
@keyframes mpShake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
@keyframes mpHint { 0%,100% { transform: translateX(-4px); } 50% { transform: translateX(4px); } }

/* swipe mode: hide the scrollbar completely (Firefox + Chrome/Safari/Edge) and stop the page "bouncing" sideways */
.mp-scroll { scrollbar-width: none; -ms-overflow-style: none; overscroll-behavior-x: contain; -webkit-overflow-scrolling: touch; }
.mp-scroll::-webkit-scrollbar { display: none; }

@media (prefers-reduced-motion: reduce) { .mp-sea *, .mp-sea *::before, .mp-sea *::after { animation: none !important; transition: none !important; } }
`;

function Islet({ color }: { color: string }) {
  return (
    <g>
      <path d="M-96 34 Q0 62 96 34 L72 66 Q0 92 -72 66 Z" fill="#0b1411" stroke={color} strokeOpacity=".7" strokeWidth="2" />
      <ellipse cx="0" cy="34" rx="96" ry="15" fill="#10201a" stroke={color} strokeOpacity=".8" strokeWidth="2" />
    </g>
  );
}

function VaultArt({ hov, color }: { hov: boolean; color: string }) {
  return (
    <g>
      <Islet color={color} />
      <g style={{ filter: hov ? `drop-shadow(0 0 16px ${color})` : `drop-shadow(0 0 6px ${color}66)`, transition: "filter .3s" }}>
        <path d="M-36 -62 V-96 a36 36 0 0 1 72 0 V-62" fill="none" stroke="#cfd8d3" strokeWidth="13" strokeLinecap="round" style={{ transform: `translateY(${hov ? -14 : 0}px)`, transition: "transform .35s" }} />
        <rect x="-64" y="-64" width="128" height="98" rx="16" fill="url(#mpSteel)" stroke={color} strokeWidth="4" />
        {[[-50, -50], [50, -50], [-50, 20], [50, 20]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.5" fill="#5b6b66" />)}
        <circle cx="0" cy="-28" r="12" fill={color} />
        <path d="M-6 -22 L6 -22 L10 4 L-10 4 Z" fill={color} />
        <text x="0" y="24" textAnchor="middle" fontSize="12" fontWeight="700" fill={color} letterSpacing="3" style={MONO}>* * * * * *</text>
      </g>
    </g>
  );
}

function MirageArt({ hov, color }: { hov: boolean; color: string }) {
  return (
    <g>
      <path d="M-92 14 Q0 42 92 14 L70 52 Q0 66 -70 52 Z" fill="#0a2330" stroke={color} strokeWidth="2.5" />
      <path d="M-76 30 Q0 50 76 30" fill="none" stroke={color} strokeOpacity=".4" />
      <line x1="-74" y1="14" x2="-74" y2="-52" stroke="#7da9b8" strokeWidth="3" />
      <circle cx="-74" cy="-56" r="9" fill="#fbbf24" style={{ filter: "drop-shadow(0 0 10px #fbbf24)" }} />
      <path d="M-30 12 L-30 -30 Q-8 -46 14 -30 L14 12 Z" fill="#fbbf24" stroke="#b8860b" strokeWidth="2" />
      <circle cx="-8" cy="-50" r="14" fill="#e8d5b5" />
      <ellipse cx="-8" cy="-60" rx="27" ry="6" fill="#161a26" stroke={color} />
      <path d="M-24 -60 Q-8 -88 8 -60 Z" fill="#161a26" stroke={color} />
      <line x1="6" y1="-24" x2="30" y2="-24" stroke="#e8d5b5" strokeWidth="6" strokeLinecap="round" />
      <g transform="translate(30 -24)">
        <g style={{ transform: `rotate(${hov ? -6 : 0}deg)`, transition: "transform .4s" }}>
          <path d="M0 0 Q50 -50 84 -72" fill="none" stroke="#d6c7a0" strokeWidth="4" strokeLinecap="round" />
          <path d="M84 -72 Q96 -10 74 64" fill="none" stroke="#e5e7eb" strokeWidth="1.3" />
          <path d="M74 64 V112" stroke="#e5e7eb" strokeOpacity=".5" strokeWidth="1.3" />
          <circle cx="74" cy="112" r="6" fill="#fbbf24" style={{ filter: "drop-shadow(0 0 8px #fbbf24)" }} />
          <circle className="mp-ring" cx="74" cy="112" r="6" fill="none" stroke="#fbbf24" strokeWidth="1.5" />
          <path d="M74 118 v7 a6 6 0 1 1 -6 -6" fill="none" stroke="#e5e7eb" strokeWidth="2" strokeLinecap="round" />
          <ellipse className="mp-ring" cx="74" cy="64" rx="10" ry="3" fill="none" stroke={color} />
        </g>
      </g>
      <g style={{ transform: hov ? "translate(96px,98px)" : "translate(70px,120px)", transition: "transform .5s" }}>
        <g className="mp-nibble">
          <ellipse rx="20" ry="10" fill={color} opacity=".9" />
          <polygon points="-18,0 -34,-9 -34,9" fill={color} opacity=".9" />
          <circle cx="9" cy="-2" r="2.5" fill="#03101a" />
          <text x="-4" y="4" fontSize="9" fontWeight="700" fill="#03101a" style={MONO}>@</text>
        </g>
      </g>
    </g>
  );
}

function WhisperArt({ hov, color }: { hov: boolean; color: string }) {
  return (
    <g>
      <Islet color={color} />
      <path d="M-42 -58 Q-48 -122 0 -122 Q48 -122 42 -58 Q38 -96 0 -98 Q-38 -96 -42 -58 Z" fill="#1b1530" stroke={color} />
      <path d="M-62 34 Q-62 -4 -30 -14 L30 -14 Q62 -4 62 34 Z" fill="#1b1530" stroke={color} strokeWidth="2.5" />
      <path d="M-14 -14 L0 6 L14 -14 Z" fill="#e5e7eb" />
      <path d="M0 -4 L-7 8 L0 32 L7 8 Z" fill={color} />
      <rect x="-10" y="-26" width="20" height="14" fill="#3b3646" />
      <ellipse cx="0" cy="-68" rx="34" ry="40" fill="#3f3b4a" stroke="#1f1b2b" strokeWidth="2" />
      <ellipse cx="-13" cy="-72" rx="8" ry="4" fill="#0b0b12" transform="rotate(18 -13 -72)" />
      <ellipse cx="13" cy="-72" rx="8" ry="4" fill="#0b0b12" transform="rotate(-18 13 -72)" />
      <circle cx="-13" cy="-72" r="2.6" fill="#fb4b5b" style={{ filter: "drop-shadow(0 0 4px #fb4b5b)" }} />
      <circle cx="13" cy="-72" r="2.6" fill="#fb4b5b" style={{ filter: "drop-shadow(0 0 4px #fb4b5b)" }} />
      <path d="M-24 -82 L-6 -78 M24 -82 L6 -78" stroke="#0b0b12" strokeWidth="3" strokeLinecap="round" />
      <path d="M-18 -50 Q0 -36 18 -50" fill="none" stroke="#e5e7eb" strokeWidth="3" strokeLinecap="round" />
      <path d="M-9 -45 v5 M0 -43 v6 M9 -45 v5" stroke="#e5e7eb" strokeWidth="2" />
      <path d="M16 -90 L26 -64" stroke="#9ca3af" strokeWidth="2" />
      <g transform="translate(0 -66)">
        <g style={{ transform: hov ? "translate(-44px,12px) rotate(-30deg)" : "translate(-24px,-4px) rotate(-14deg)", transition: "transform .45s" }}>
          <ellipse rx="37" ry="43" fill="#f5f3ff" stroke={color} strokeWidth="2.5" />
          <path d="M-22 -8 q7 -7 14 0 M8 -8 q7 -7 14 0" fill="none" stroke="#1b1530" strokeWidth="3" strokeLinecap="round" />
          <path d="M-18 14 Q0 30 18 14" fill="none" stroke="#1b1530" strokeWidth="3" strokeLinecap="round" />
          <circle cx="-24" cy="8" r="5" fill="#fda4af" opacity=".7" /><circle cx="24" cy="8" r="5" fill="#fda4af" opacity=".7" />
          <path d="M36 0 L52 8" stroke="#1b1530" strokeWidth="3" />
        </g>
      </g>
      <g className="mp-bob">
        <rect x="-110" y="-134" width="84" height="22" rx="8" fill="#0d0a1c" stroke={color} />
        <text x="-68" y="-119" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={color} style={MONO}>&quot;I&apos;m from IT&quot;</text>
      </g>
    </g>
  );
}

function OracleArt({ kind, color }: { kind: boolean; color: string }) {
  const eye = kind ? "#4ade80" : "#ef4444";
  const t = "fill .35s, stroke .35s";
  return (
    <g>
      <Islet color={color} />
      <g style={{ filter: `drop-shadow(0 0 ${kind ? 14 : 10}px ${eye})`, transition: "filter .35s" }}>
        <line x1="0" y1="-120" x2="0" y2="-140" stroke="#6b7280" strokeWidth="3" />
        <circle cx="0" cy="-144" r="6" className={kind ? "" : "mp-blink"} style={{ fill: eye, transition: t }} />
        {kind ? (
          <ellipse cx="0" cy="-152" rx="30" ry="8" fill="none" stroke={color} strokeWidth="3" />
        ) : (
          <g fill="#7f1d1d" stroke="#ef4444"><polygon points="-40,-114 -32,-142 -22,-114" /><polygon points="40,-114 32,-142 22,-114" /></g>
        )}
        <rect x="-54" y="-120" width="108" height="84" rx="20" fill="#171c28" strokeWidth="3" style={{ stroke: eye, transition: t }} />
        <rect x="-42" y="-104" width="84" height="38" rx="11" fill="#05070d" />
        <circle cx="-19" cy="-85" r="10" style={{ fill: eye, transition: t }} />
        <circle cx="19" cy="-85" r="10" style={{ fill: eye, transition: t }} />
        <circle cx="-16" cy="-88" r="3" fill="#fff" opacity=".8" /><circle cx="22" cy="-88" r="3" fill="#fff" opacity=".8" />
        {kind ? (
          <>
            <path d="M-32 -100 Q-19 -108 -6 -101 M32 -100 Q19 -108 6 -101" fill="none" stroke="#4ade80" strokeWidth="3" strokeLinecap="round" />
            <path d="M-24 -52 Q0 -34 24 -52" fill="none" stroke="#4ade80" strokeWidth="4" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M-34 -104 L-8 -93 M34 -104 L8 -93" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
            <path d="M-26 -54 L-17 -44 L-9 -54 L0 -44 L9 -54 L17 -44 L26 -54" fill="none" stroke="#ef4444" strokeWidth="3" strokeLinejoin="round" />
          </>
        )}
        <rect x="-46" y="-30" width="92" height="64" rx="14" fill="#171c28" strokeWidth="3" style={{ stroke: eye, transition: t }} />
        <circle cx="0" cy="2" r="13" fill="#05070d" /><circle cx="0" cy="2" r="7" className={kind ? "" : "mp-blink"} style={{ fill: eye, transition: t }} />
        <rect x="-62" y="-22" width="14" height="38" rx="7" fill="#171c28" stroke="#6b7280" />
        <rect x="48" y="-22" width="14" height="38" rx="7" fill="#171c28" stroke="#6b7280" />
      </g>
      {!kind && (
        <g className="mp-glitch" fill="#ef4444" fontSize="10" fontWeight="700" style={MONO}>
          <text x="-100" y="-96">01</text><text x="86" y="-60">10</text><text x="-92" y="-30">11</text>
        </g>
      )}
    </g>
  );
}

function TakeoverArt({ hov, color }: { hov: boolean; color: string }) {
  return (
    <g>
      <Islet color={color} />
      <g style={{ filter: `drop-shadow(0 0 ${hov ? 18 : 8}px ${color})`, transition: "filter .3s" }}>
        <circle cx="0" cy="-40" r="48" fill="#1a0a10" stroke={color} strokeWidth="3" />
        <circle cx="0" cy="-40" r="22" fill="#05070d" />
        <circle cx="0" cy="-40" r="10" fill={color} className={hov ? "" : "mp-blink"} />
        <path d="M-40 -10 L40 -10 L28 40 L-28 40 Z" fill="#171c28" stroke={color} strokeWidth="2.5" />
        <text x="0" y="22" textAnchor="middle" fontSize="11" fontWeight="700" fill={color} style={MONO}>AI</text>
      </g>
    </g>
  );
}

function RealmArt({ realm, hov }: { realm: Realm; hov: boolean }) {
  const locked = realm.status === "locked";
  const done = realm.status === "completed";
  return (
    <g>
      <g style={locked ? { filter: "grayscale(.85) brightness(.6)" } : undefined}>
        {realm.id === "vault" && <VaultArt hov={hov} color={realm.color} />}
        {realm.id === "mirage" && <MirageArt hov={hov} color={realm.color} />}
        {realm.id === "whisper" && <WhisperArt hov={hov} color={realm.color} />}
        {realm.id === "oracle" && <OracleArt kind={hov} color={realm.color} />}
        {realm.id === "takeover" && <TakeoverArt hov={hov} color={realm.color} />}
      </g>
      {locked && (
        <g transform="translate(0 -40)">
          <circle r="27" fill="#0b0d1c" stroke="#9ca3af" strokeWidth="3" />
          <rect x="-11" y="-3" width="22" height="16" rx="3" fill="#9ca3af" />
          <path d="M-7 -3 v-6 a7 7 0 0 1 14 0 v6" fill="none" stroke="#9ca3af" strokeWidth="3" />
        </g>
      )}
      {done && (
        <g transform="translate(78 -118)">
          <circle r="15" fill="#052e1a" stroke="#4ade80" strokeWidth="3" />
          <path d="M-7 0 l5 5 l9 -11" fill="none" stroke="#4ade80" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </g>
  );
}

function isUnlocked(realm: Realm) {
  return realm.status !== "locked";
}

function ProfileButton({ xp, isAdmin }: { xp: number | null; isAdmin: boolean }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2">
      {xp !== null && (
        <span className="hidden rounded-full border border-amber-300/40 bg-amber-300/10 px-2.5 py-1 text-[10px] font-bold tracking-[0.15em] text-amber-200 sm:inline" style={MONO}>
          &#9733; {xp} XP
        </span>
      )}
      <Link
        href="/chat"
        aria-label={t("nav.chat")}
        className="group flex items-center gap-2 rounded-full border border-violet-300/40 bg-gradient-to-r from-violet-300/15 to-fuchsia-400/15 py-1 pe-3 ps-1 text-[10px] font-bold tracking-[0.2em] text-violet-100 transition hover:border-violet-200 hover:shadow-[0_0_16px_rgba(196,132,252,.45)] active:scale-95"
        style={MONO}
      >
        <span className="grid h-6 w-6 place-items-center rounded-full border border-violet-300/60 bg-[#14061c] transition group-hover:scale-110">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#c4b5fd" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" />
          </svg>
        </span>
        {t("map.askCipher")}
      </Link>
      {isAdmin && (
        <Link
          href="/admin"
          aria-label={t("nav.admin")}
          className="group flex items-center gap-2 rounded-full border border-amber-300/40 bg-gradient-to-r from-amber-300/15 to-orange-400/15 py-1 pe-3 ps-1 text-[10px] font-bold tracking-[0.2em] text-amber-100 transition hover:border-amber-200 hover:shadow-[0_0_16px_rgba(251,191,36,.45)] active:scale-95"
          style={MONO}
        >
          <span className="grid h-6 w-6 place-items-center rounded-full border border-amber-300/60 bg-[#1c1406] transition group-hover:scale-110">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6l-8-3Z" />
            </svg>
          </span>
          {t("nav.admin")}
        </Link>
      )}
      <Link
        href="/profile"
        aria-label={t("nav.profile")}
        className="group flex items-center gap-2 rounded-full border border-cyan-300/40 bg-gradient-to-r from-cyan-300/15 to-violet-400/15 py-1 pe-3 ps-1 text-[10px] font-bold tracking-[0.2em] text-cyan-100 transition hover:border-cyan-200 hover:shadow-[0_0_16px_rgba(103,232,249,.45)] active:scale-95"
        style={MONO}
      >
        <span className="grid h-6 w-6 place-items-center rounded-full border border-cyan-300/60 bg-[#06141c] transition group-hover:scale-110">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#67e8f9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
          </svg>
        </span>
        {t("nav.profile")}
      </Link>
    </div>
  );
}

export default function MissionMapPage() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [hovered, setHovered] = useState<string | null>(null);
  const [denied, setDenied] = useState<Realm | null>(null);
  const gesture = useRef(false);
  const deniedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { token } = useAuth();
  const [snap, setSnap] = useState<ProgressSnapshot | null>(null);
  const [progressReady, setProgressReady] = useState(false);
  useEffect(() => {
    let cancel = false;
    fetchProgress(token).then((next) => {
      if (cancel) return;
      setSnap(next);
      setProgressReady(true);
    });
    return () => {
      cancel = true;
    };
  }, [token]);

  const MISSIONS: Realm[] = BASE_MISSIONS.map((m) => {
    const copyKeys = MISSION_COPY_KEYS[m.id];
    const localized = locale === "ar" && copyKeys
      ? { ...m, title: t(copyKeys[0]), brief: t(copyKeys[1]) }
      : m;
    if (!progressReady && !snap) return localized;
    if (m.id === "takeover") return { ...localized, status: finaleStatus(snap) };
    return { ...localized, status: moduleStatus(MODULE_OF[m.id], snap) };
  });
  const statusText: Record<Status, string> = {
    completed: t("map.secured"),
    available: t("map.available"),
    locked: t("map.restricted"),
  };

  const unlockedCount = MISSIONS.filter(isUnlocked).length;
  const selected = MISSIONS.find((r) => r.id === hovered) ?? null;

  /* ---------------- RESPONSIVE SIZING ----------------
     seaRef   = the box the map lives in (we measure it).
     scrollRef = the swipeable strip used in pan mode.
     box      = measured width/height of the sea box, in px. */
  const seaRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [swiped, setSwiped] = useState(false);   // true once the player has swiped, which hides the hint

  useEffect(() => {
    const el = seaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const r = entry.contentRect;
      setBox({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // width the WHOLE map would have if it had to fit inside the box
  const fitW = box.h > 0 ? Math.min(box.w, box.h * (W / H)) : 0;
  // width the map has if it fills the box HEIGHT (used in pan mode)
  const fullH_W = box.h * (W / H);
  // pan mode = the whole map would be too small AND filling the height actually makes it wider than the screen
  const panMode = box.h > 0 && fitW < MIN_FIT_W && fullH_W > box.w + 1;

  /* In pan mode, start centred on the player's current mission (the first available one,
     otherwise the last unlocked one). Runs again when progress loads or the screen is rotated. */
  useEffect(() => {
    const el = scrollRef.current;
    if (!panMode || !el) return;
    const target = MISSIONS.find((m) => m.status === "available") ?? [...MISSIONS].reverse().find(isUnlocked) ?? MISSIONS[0];
    el.scrollTo({ left: (target.x / W) * fullH_W - el.clientWidth / 2, behavior: "auto" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panMode, progressReady, fullH_W]);

  useEffect(() => {
    const mark = () => { gesture.current = true; };
    window.addEventListener("pointerdown", mark, { capture: true });
    window.addEventListener("keydown", mark, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", mark, { capture: true });
      window.removeEventListener("keydown", mark, { capture: true });
      if (deniedTimer.current) clearTimeout(deniedTimer.current);
    };
  }, []);

  function play(kind: SfxKind) {
    if (!gesture.current) return;
    try { ensureAudio(); sfx(kind); } catch { /* audio must never block navigation */ }
  }
  function highlight(id: string) {
    if (hovered !== id) play("tick");
    setHovered(id);
  }
  function launch(realm: Realm) {
    if (!isUnlocked(realm)) {
      play("bad");
      setDenied(realm);
      if (deniedTimer.current) clearTimeout(deniedTimer.current);
      deniedTimer.current = setTimeout(() => setDenied(null), 2400);
      return;
    }
    play("unlock");
    router.push(realm.href);
  }

  const mood: Mood = denied ? "breach" : selected ? (isUnlocked(selected) ? "safe" : "alert") : "calm";

  /* ---------------- THE MAP ITSELF ----------------
     Built as a function so the SAME map is used in both modes.
     clipSvg = true in pan mode (the sky/sea rectangles are huge, and visible overflow would
     make the swipe strip scroll for miles), false in contain mode (the sky/sea fill the empty space). */
  const renderMap = (clipSvg: boolean): ReactNode => (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className={`absolute inset-0 h-full w-full ${clipSvg ? "overflow-hidden" : "overflow-visible"}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <linearGradient id="mpSky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="160"><stop offset="0" stopColor="#040613" /><stop offset="1" stopColor="#0c2347" /></linearGradient>
          <linearGradient id="mpSea" gradientUnits="userSpaceOnUse" x1="0" y1="160" x2="0" y2={H}><stop offset="0" stopColor="#0b3550" /><stop offset="1" stopColor="#030d17" /></linearGradient>
          <linearGradient id="mpWaveFill" gradientUnits="userSpaceOnUse" x1="0" y1="180" x2="0" y2={H}><stop offset="0" stopColor="#0d4a68" /><stop offset="1" stopColor="#031018" /></linearGradient>
          <linearGradient id="mpSteel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#33433e" /><stop offset="1" stopColor="#0f1a17" /></linearGradient>
          <radialGradient id="mpMoon" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#e8f6ff" stopOpacity=".5" /><stop offset="1" stopColor="#e8f6ff" stopOpacity="0" /></radialGradient>
          <filter id="mpGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>

        <rect x="-3000" y="-3000" width="7260" height="3160" fill="url(#mpSky)" />
        <rect x="-3000" y="160" width="7260" height="3200" fill="url(#mpSea)" />
        <line x1="-3000" y1="160" x2="4260" y2="160" stroke="#4cc9ff" strokeOpacity=".35" />

        {STARS.map(([x, y, r], i) => <circle key={i} className="mp-twinkle" cx={x} cy={y} r={r} fill="#e0fbff" style={{ animationDelay: `${i * 0.3}s` }} />)}

        {/* MOON: one group, so everything moves together.
            translate(-810 0) moves it from x=1090 to x=280, the middle between Mission 1 (x=140) and Mission 2 (x=420).
            Change -810 to nudge it: a bigger negative number goes further left. */}
        <g transform="translate(-810 0)">
          <circle cx="1090" cy="82" r="72" fill="url(#mpMoon)" />
          <circle cx="1090" cy="82" r="29" fill="#eaf6ff" />
          <circle cx="1080" cy="76" r="5" fill="#cfe3f2" /><circle cx="1100" cy="92" r="3.5" fill="#cfe3f2" />
          {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} className="mp-twinkle" x={1076 - i * 3} y={180 + i * 26} width={28 + i * 7} height="2.5" rx="1" fill="#eaf6ff" opacity=".5" style={{ animationDelay: `${i * 0.4}s` }} />)}
        </g>

        {WAVES.slice(0, 2).map((w, i) => <g key={i} className={w.cls} opacity={w.op}><path d={w.d} fill="url(#mpWaveFill)" /></g>)}

        {MISSIONS.slice(0, -1).map((a, i) => {
          const b = MISSIONS[i + 1];
          // Curve handles scale with the gap, so every route has the same gentle shape
          const sx = a.x + 100, sy = a.y + 44, ex = b.x - 100, ey = b.y + 44;
          const k = (ex - sx) * 0.4;
          const d = `M${sx} ${sy} C ${sx + k} ${sy + 50}, ${ex - k} ${ey + 50}, ${ex} ${ey}`;
          const live = isUnlocked(a) && isUnlocked(b);
          const lit = hovered === a.id || hovered === b.id;
          const col = lit ? (selected?.color ?? "#4cc9ff") : live ? "#4cc9ff" : "#6b7280";
          return (
            <g key={a.id}>
              <path d={d} fill="none" stroke="#02040d" strokeWidth="12" strokeLinecap="round" opacity=".55" />
              <path id={`mpRoute-${i}`} d={d} fill="none" stroke={col} strokeWidth={lit ? 4 : 2.2} strokeOpacity={lit ? 1 : live ? 0.7 : 0.35} strokeDasharray="4 9" strokeLinecap="round" className={live ? "mp-flow" : undefined} filter={lit ? "url(#mpGlow)" : undefined} />
              {live && [0, 1.6].map((begin) => (
                <circle key={begin} r="4.5" fill="#e6fbff" filter="url(#mpGlow)">
                  <animateMotion dur="3.4s" begin={`${begin}s`} repeatCount="indefinite"><mpath href={`#mpRoute-${i}`} /></animateMotion>
                </circle>
              ))}
            </g>
          );
        })}

        {MISSIONS.map((r, i) => (
          <g key={r.id} transform={`translate(${r.x} ${r.y}) scale(${S})`}>
            <g className="mp-bob" style={{ animationDelay: `${i * 0.8}s` }}>
              <RealmArt realm={r} hov={hovered === r.id} />
            </g>
            <ellipse cx="0" cy="84" rx="100" ry="10" fill="none" stroke={r.color} strokeOpacity={isUnlocked(r) ? 0.35 : 0.12} strokeDasharray="3 8" />
          </g>
        ))}

        {WAVES.slice(2).map((w, i) => <g key={i} className={w.cls} opacity={w.op}><path d={w.d} fill="url(#mpWaveFill)" /></g>)}
      </svg>

      {/* invisible buttons laid over each island (positions are % of the map, so they scale with it).
          The labels under each island use cqw units: they scale with the MAP width, with a readable minimum. */}
      {MISSIONS.map((r) => (
        <button
          key={r.id}
          type="button"
          onClick={() => launch(r)}
          onPointerEnter={(e) => { if (e.pointerType === "mouse") highlight(r.id); }}
          onPointerLeave={() => setHovered(null)}
          onFocus={() => highlight(r.id)}
          onBlur={() => setHovered(null)}
          aria-label={`${r.title}, ${statusText[r.status]}`}
          className="group absolute z-30 -translate-x-1/2 -translate-y-1/2 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-white"
          style={{ left: `${(r.x / W) * 100}%`, top: `${((r.y - 45) / H) * 100}%`, width: `${(240 / W) * 100}%`, height: `${(290 / H) * 100}%` } as CSSProperties}
        >
          <span className="pointer-events-none absolute left-1/2 flex -translate-x-1/2 flex-col items-center gap-0.5 whitespace-nowrap" style={{ bottom: "-1.75rem" }}>
            <span className="rounded bg-[#050611]/95 px-1.5 py-0.5 font-bold tracking-widest" style={{ ...MONO, fontSize: "clamp(8px, .72cqw, 12px)", color: isUnlocked(r) ? r.color : "#9ca3af" }}>{t("mission.level")} 0{r.order}</span>
            <span className="rounded bg-[#050611]/95 px-1.5 py-0.5 font-bold text-[#f5f3ff]" style={{ ...MONO, fontSize: "clamp(9px, .8cqw, 13px)" }}>{r.title}</span>
          </span>
        </button>
      ))}

      {/* Skeleton companion: placed in map coordinates (COMPANION_X / COMPANION_Y at the top of the file). */}
      <div
        className="absolute z-30"
        style={{
          left: `${(COMPANION_X / W) * 100}%`,
          top: `${(COMPANION_Y / H) * 100}%`,
          width: `${(150 / W) * 100}%`,
          height: `${(150 / H) * 100}%`,
          transform: "translate(-50%, -50%)",
        }}
      >
        <CompanionSkeleton mood={mood} />
      </div>
    </>
  );

  return (
    <CyberShell variant="app" accent="cyan" languageSwitcherPosition="bottom-right">
      <style>{CSS}</style>

      {/* The page frame: 100dvh (not 100vh) so phone browser bars don't cut it off,
          and padding that respects the notch and the home bar. */}
      <div
        className="fixed inset-x-0 top-0 z-10 flex flex-col p-2 sm:p-4"
        style={{
          height: "100dvh",
          paddingTop: "max(.5rem, env(safe-area-inset-top))",
          paddingBottom: "max(.5rem, env(safe-area-inset-bottom))",
          paddingInlineStart: locale === "ar"
            ? "max(.5rem, env(safe-area-inset-right))"
            : "max(.5rem, env(safe-area-inset-left))",
          paddingInlineEnd: locale === "ar"
            ? "max(.5rem, env(safe-area-inset-left))"
            : "max(.5rem, env(safe-area-inset-right))",
        }}
      >
        <div className="mx-auto flex min-h-0 w-full max-w-[1700px] flex-1 flex-col">
          <TerminalHeader
            title="cyberguard/mission-map"
            status="ONLINE"
            statusLabel={t("map.online")}
            statusPrefix={t("terminal.statusPrefix")}
            clearance={t("map.clearance")}
            clearancePrefix={t("terminal.clearancePrefix")}
            right={<ProfileButton xp={snap ? snap.total_score : null} isAdmin={Boolean(snap && snap.is_admin)} />}
          />

          {/* seaRef = the box we measure to decide between contain mode and pan mode */}
          <div ref={seaRef} className="mp-sea relative min-h-0 flex-1 overflow-hidden rounded-b-2xl border border-t-0 border-cyan-300/20 bg-[#0b3550]">

            {panMode ? (
              /* ===== PAN MODE (portrait phones): map fills the height, swipe sideways ===== */
              <div
                ref={scrollRef}
                className="mp-scroll absolute inset-0 overflow-x-auto overflow-y-hidden"
                style={{ touchAction: "pan-x" }}
                onTouchStart={() => setSwiped(true)}
                onWheel={(e) => {
                  // mouse wheel scrolls sideways too (useful on a narrow desktop window)
                  setSwiped(true);
                  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY;
                }}
              >
                <div className="relative mx-auto h-full shrink-0" style={{ width: fullH_W, containerType: "inline-size" } as CSSProperties}>
                  {renderMap(true)}
                </div>
              </div>
            ) : (
              /* ===== CONTAIN MODE (desktop, tablet, landscape): the whole map, scaled to fit ===== */
              <div className="absolute inset-0 flex items-center justify-center" style={{ containerType: "size" } as CSSProperties}>
                <div className="relative" style={{ width: `min(100cqw, ${(W / H) * 100}cqh)`, aspectRatio: `${W} / ${H}`, containerType: "inline-size" } as CSSProperties}>
                  {renderMap(false)}
                </div>
              </div>
            )}

            {/* mission counter: fades out on small screens while the intel card is open so they never overlap */}
            <div className={`pointer-events-none absolute start-3 top-3 z-20 flex flex-col gap-2 ${selected ? "opacity-0 sm:opacity-100" : ""}`} style={MONO}>
              <span className="w-fit rounded border border-cyan-300/40 bg-[#050611]/90 px-2 py-1 text-[9px] font-bold tracking-widest text-cyan-200 sm:text-[10px]">{t("map.missionCount").replace("{done}", String(unlockedCount)).replace("{total}", String(MISSIONS.length))}</span>
            </div>

            {/* swipe hint: only in pan mode, disappears after the first swipe */}
            {panMode && !swiped && (
              <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center" style={MONO}>
                <span className="mp-hint rounded-full border border-cyan-300/40 bg-[#050611]/90 px-3 py-1 text-[10px] font-bold tracking-[0.25em] text-cyan-200">
                  &#9664; {t("map.swipe")} &#9654;
                </span>
              </div>
            )}

            {selected && (
              <div className="pointer-events-none absolute left-1/2 top-3 z-40 w-[min(360px,90%)] -translate-x-1/2">
                <div
                  key={selected.id}
                  className="mp-pop overflow-hidden rounded-xl border backdrop-blur-xl text-center"
                  style={{ borderColor: `${selected.color}99`, background: "rgba(5,7,20,.94)", boxShadow: `0 0 30px ${selected.color}33` }}
                  role="status"
                >
                  <div className="flex items-center justify-between gap-2 border-b px-3 py-1.5" style={{ borderColor: `${selected.color}44`, background: `${selected.color}12` }}>
                    <span className="text-[10px] tracking-widest" style={{ ...MONO, color: selected.color }}>INTEL_0{selected.order}.SYS</span>
                    <span className="text-[10px] font-bold tracking-widest" style={{ ...MONO, color: isUnlocked(selected) ? "#4ade80" : "#fb7185" }}>
                      {isUnlocked(selected) ? t("map.deployment") : t("map.denied")}
                    </span>
                  </div>

                  <div className="p-4 flex flex-col items-center justify-center gap-1">
                    <p className="text-xl font-bold text-[#f5f3ff]">{selected.title}</p>
                    <p className="text-xs text-[#b8b5c9]" style={MONO}>{selected.brief}</p>
                  </div>
                </div>
              </div>
            )}

            {denied && (
              <div className="pointer-events-none absolute inset-x-3 top-1/2 z-50 mx-auto w-[min(360px,90%)] -translate-y-1/2">
                <div className="mp-pop mp-shake rounded-xl border-2 border-rose-400 bg-[#190710]/95 p-5 text-center backdrop-blur-xl" style={{ ...MONO, boxShadow: "0 0 40px rgba(251,75,133,.35)" }} role="alert">
                  <p className="text-3xl" aria-hidden="true">&#128274;</p>
                  <p className="mt-2 text-xl font-black tracking-widest text-rose-300">{t("map.accessDenied")}</p>
                  <p className="mt-2 text-[10px] font-bold tracking-widest text-amber-300">{t("map.realmLocked")}</p>
                  <p className="mt-3 text-xs leading-relaxed text-slate-300">{t("map.deniedMessage").replace("{title}", denied.title)}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </CyberShell>
  );
}

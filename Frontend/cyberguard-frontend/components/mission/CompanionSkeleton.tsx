"use client";

/*
  BONES, the mascot. One drawing for the whole game, with a pose for every mood:
    calm = waves, alert = points up ("think!"), safe = cheers, breach = holds the head in panic.
  The jaw moves while the voice is sounding (lib/speech.ts), the eyes blink and follow the mouse.
*/
import { useEffect, useRef, useSyncExternalStore, type SVGProps } from "react";
import type { Mood } from "@/lib/mission/types";
import { isTalking, watchTalking } from "@/lib/speech";

const DARK = "#1a0b2e", LINE = "#8b5cf6";

const STYLE = `
.bn-eyes { transform: translate(var(--ex, 0px), var(--ey, 0px)); transition: transform .12s ease-out; }
.bn-arm-r { transform-origin: 136px 142px; } .bn-arm-l { transform-origin: 84px 142px; }
.bn-lids { transform-origin: 110px 76px; } .bn-head { transform-origin: 110px 120px; }
@media (prefers-reduced-motion: no-preference) {
  .bn-body { animation: bn-bob 2.8s ease-in-out infinite; }
  .bn-lids { animation: bn-blink 4.6s infinite; }
  .bn-glow { animation: bn-glow 2s ease-in-out infinite; }
  .bn-head { animation: bn-tilt 5.2s ease-in-out infinite; }
  .talk-mouth { animation: bn-talk .24s ease-in-out infinite alternate; }
  .bn-calm .bn-arm-r { animation: bn-wave 1.3s ease-in-out infinite; }
  .bn-alert .bn-arm-r { animation: bn-point 1.8s ease-in-out infinite; }
  .bn-safe .bn-body { animation: bn-jump .7s ease-in-out infinite; }
  .bn-breach .bn-body { animation: bn-shake .16s linear infinite; }
}
@keyframes bn-bob { 50% { transform: translateY(-4px); } }
@keyframes bn-jump { 50% { transform: translateY(-9px); } }
@keyframes bn-shake { 25% { transform: translateX(-2px); } 75% { transform: translateX(2px); } }
@keyframes bn-tilt { 30% { transform: rotate(-4deg); } 70% { transform: rotate(4deg); } }
@keyframes bn-wave { 50% { transform: rotate(18deg); } }
@keyframes bn-point { 50% { transform: translateY(-5px); } }
@keyframes bn-blink { 0%, 94%, 100% { transform: scaleY(1); } 97% { transform: scaleY(.08); } }
@keyframes bn-glow { 50% { opacity: .55; } }
@keyframes bn-talk { from { transform: translateY(1px); } to { transform: translateY(9px); } }
`;

/* The little skull: on the hoodie, in the page headers, on the profile. */
const SKULL = (
  <>
    <path d="M110 148C100 148 94 154 94 161.5C94 166 97 168.5 101 169.5V173Q101 175.5 103.5 175.5H116.5Q119 175.5 119 173V169.5C123 168.5 126 166 126 161.5C126 154 120 148 110 148Z" fill="#fdf4ff" stroke="#4c1d95" strokeWidth="1.6" />
    <ellipse cx="103.5" cy="162" rx="3.7" ry="4.3" fill="#4c1d95" /><ellipse cx="116.5" cy="162" rx="3.7" ry="4.3" fill="#4c1d95" />
    <circle cx="104.7" cy="160.5" r="1.2" fill="#fff" /><circle cx="117.7" cy="160.5" r="1.2" fill="#fff" />
    <path d="M110 166l-1.6 2.6h3.2z" fill="#4c1d95" /><path d="M107 171.5v3.5M110 171.5v3.5M113 171.5v3.5" stroke="#4c1d95" strokeWidth="1.3" strokeLinecap="round" />
    <ellipse cx="98.5" cy="166.5" rx="2" ry="1.2" fill="#f9a8d4" /><ellipse cx="121.5" cy="166.5" rx="2" ry="1.2" fill="#f9a8d4" />
  </>
);

export function SkullMark(props: SVGProps<SVGSVGElement>) {
  return <svg viewBox="92 146 36 32" aria-hidden="true" {...props}>{SKULL}</svg>;
}

/** An open hand, or a pointing one. */
function Hand({ x, y, turn, point = false, size = 1 }: { x: number; y: number; turn: number; point?: boolean; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} stroke={LINE} strokeWidth="1.4" fill="#fbf8ff">
      {point ? <><rect x="-3" y="-25" width="6" height="22" rx="3" /><rect x="3" y="-10" width="6" height="9" rx="3" /></>
        : [-24, -4, 16].map((a) => <rect key={a} x="-2.7" y="-20" width="5.4" height="16" rx="2.7" transform={`rotate(${a})`} />)}
      <rect x="-2.7" y="-14" width="5.4" height="12" rx="2.7" transform="rotate(-72)" />
      <circle r="7.5" />
    </g>
  );
}

type Pose = { left: string; right: string; hands: [Parameters<typeof Hand>[0], Parameters<typeof Hand>[0]] };
const POSES: Record<Mood, Pose> = {
  calm: { left: "M84 144Q60 156 70 178", right: "M136 144Q168 146 174 118", hands: [{ x: 73, y: 183, turn: 150 }, { x: 175, y: 110, turn: 10 }] },
  alert: { left: "M84 144Q60 156 70 178", right: "M136 144Q170 150 173 122", hands: [{ x: 73, y: 183, turn: 150 }, { x: 174, y: 114, turn: 4, point: true }] },
  safe: { left: "M84 144Q50 142 40 112", right: "M136 144Q170 142 180 112", hands: [{ x: 37, y: 104, turn: -14 }, { x: 183, y: 104, turn: 14 }] },
  breach: { left: "M84 146Q46 150 53 118", right: "M136 146Q174 150 167 118", hands: [{ x: 56, y: 110, turn: 32 }, { x: 164, y: 110, turn: -32 }] },
};

/** Hands over the eyes while a password is typed. "peek" = one hand slips, because the password is showing. */
export type Hide = "hide" | "peek";
const hidePose = (peek: boolean): Pose => ({
  left: "M84 146Q34 142 62 100", right: peek ? "M136 146Q186 150 158 118" : "M136 146Q186 142 158 100",
  hands: [{ x: 86, y: 84, turn: 14, size: 1.55 }, { x: 134, y: peek ? 108 : 84, turn: -14, size: 1.55 }],
});

export function Bones({ mood, hide, className = "", ...svg }: { mood: Mood; hide?: Hide } & SVGProps<SVGSVGElement>) {
  const ref = useRef<SVGSVGElement>(null);
  const talking = useSyncExternalStore(watchTalking, isTalking, () => false);
  const pose = hide ? hidePose(hide === "peek") : POSES[mood], happy = mood === "safe", panic = mood === "breach";
  const handsInFront = panic || Boolean(hide);

  // The eyes follow the mouse. Written straight to the drawing, so nothing re-renders.
  useEffect(() => {
    const look = (e: PointerEvent) => {
      const box = ref.current?.getBoundingClientRect();
      if (!box?.width) return;
      const dx = e.clientX - (box.left + box.width / 2), dy = e.clientY - (box.top + box.height / 3), far = Math.max(140, Math.hypot(dx, dy));
      ref.current!.style.setProperty("--ex", `${(dx / far) * 5}px`);
      ref.current!.style.setProperty("--ey", `${(dy / far) * 5}px`);
    };
    window.addEventListener("pointermove", look, { passive: true });
    return () => window.removeEventListener("pointermove", look);
  }, []);

  return (
    <svg ref={ref} viewBox="0 0 220 220" aria-hidden="true" {...svg} className={`${hide ? "bn-hide" : `bn-${mood}`} ${className}`} style={{ direction: "ltr", overflow: "visible", ...svg.style }}>
      <style>{STYLE}</style>
      <defs>
        <radialGradient id="bnBone" cx="38%" cy="25%" r="85%"><stop offset="0" stopColor="#fff" /><stop offset=".65" stopColor="#efe7fb" /><stop offset="1" stopColor="#bba6e0" /></radialGradient>
        <linearGradient id="bnHood" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stopColor="#d946ef" /><stop offset="1" stopColor="#6d28d9" /></linearGradient>
        <radialGradient id="bnEye"><stop offset="0" stopColor="#ecfeff" /><stop offset=".45" stopColor="#67e8f9" /><stop offset="1" stopColor="#22d3ee" stopOpacity="0" /></radialGradient>
      </defs>

      <ellipse cx="110" cy="211" rx="46" ry="6" fill="#000" opacity=".35" />
      {/* legs and sneakers stay on the floor */}
      <path d="M99 184V202M121 184V202" stroke="#efe7fb" strokeWidth="8" strokeLinecap="round" />
      {[93, 127].map((x) => <g key={x}><path d={`M${x - 14} 209q0-13 14-13t14 13z`} fill="#ec4899" /><rect x={x - 15} y="206" width="30" height="5" rx="2.5" fill="#fff" /></g>)}

      <g className="bn-body">
        {/* hoodie with a little skull on it */}
        <ellipse cx="110" cy="131" rx="37" ry="13" fill="#4c1d95" />
        <path d="M82 134Q110 124 138 134Q148 160 143 186Q110 196 77 186Q72 160 82 134Z" fill="url(#bnHood)" />
        <path d="M78 180Q110 189 142 180L143 187Q110 197 77 187Z" fill="#4c1d95" />
        <path d="M101 134v13M119 134v13" stroke="#fdf4ff" strokeWidth="2.5" strokeLinecap="round" />
        <g transform="rotate(-6 110 162)">
          {SKULL}
        </g>
        <g className="bn-arm-l"><path d={pose.left} stroke="#7c3aed" strokeWidth="15" fill="none" strokeLinecap="round" />{!handsInFront && <Hand {...pose.hands[0]} />}</g>
        <g className="bn-arm-r"><path d={pose.right} stroke="#a21caf" strokeWidth="15" fill="none" strokeLinecap="round" />{!handsInFront && <Hand {...pose.hands[1]} />}</g>

        <g className="bn-head">
          {/* jaw, behind the skull so it can drop open */}
          <path d="M88 104h44v14q-22 12-44 0z" fill={DARK} />
          <g className={talking ? "talk-mouth" : ""} transform={talking ? undefined : panic ? "translate(0 9)" : happy ? "translate(0 5)" : undefined}>
            <path d="M84 108Q84 126 110 127Q136 126 136 108L130 112Q110 119 90 112Z" fill="url(#bnBone)" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
            <path d="M97 115v5M106 117v5M114 117v5M123 115v5" stroke={LINE} strokeWidth="1.6" strokeLinecap="round" />
          </g>
          {/* skull */}
          <path d="M110 24C74 24 57 47 57 72C57 88 66 96 78 99L82 111Q110 119 138 111L142 99C154 96 163 88 163 72C163 47 146 24 110 24Z" fill="url(#bnBone)" stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M96 105v8M103 106v9M110 107v9M117 106v9M124 105v8" stroke={LINE} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M133 30l-5 9l7 5l-4 8" stroke="#a78bfa" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="88" cy="40" rx="13" ry="6" fill="#fff" opacity=".8" transform="rotate(-28 88 40)" />
          <ellipse cx="73" cy="94" rx="7" ry="4" fill="#f9a8d4" opacity=".75" /><ellipse cx="147" cy="94" rx="7" ry="4" fill="#f9a8d4" opacity=".75" />
          <path d="M110 89q-7 8-4 10q3 1 4-2q1 3 4 2q3-2-4-10z" fill={DARK} />
          {/* eyes */}
          <ellipse cx="89" cy="76" rx={panic ? 17 : 15} ry={panic ? 19 : 16} fill={DARK} /><ellipse cx="131" cy="76" rx={panic ? 17 : 15} ry={panic ? 19 : 16} fill={DARK} />
          <g className="bn-lids">
            {happy ? <path d="M80 80q9-13 18 0M122 80q9-13 18 0" stroke="#67e8f9" strokeWidth="5" fill="none" strokeLinecap="round" />
              : <g className="bn-eyes">{[89, 131].map((x) => <g key={x}><circle cx={x} cy="76" r={panic ? 7 : 12} fill="url(#bnEye)" /><circle cx={x} cy="76" r={panic ? 2.5 : 4.5} fill="#ecfeff" /></g>)}</g>}
          </g>
          <path d={panic ? "M76 50l20 -7M144 50l-20 -7" : mood === "alert" ? "M76 56q12-5 24 1M120 48q12-8 24 0" : "M76 53q12-8 24-1M120 52q12-7 24 1"} stroke={LINE} strokeWidth="4" fill="none" strokeLinecap="round" />
          {/* headset */}
          <path d="M55 74C52 8 168 8 165 74" stroke="#2e1065" strokeWidth="7" fill="none" /><path d="M58 60C62 14 158 14 162 60" stroke="#a78bfa" strokeWidth="1.8" fill="none" />
          {[46, 157].map((x) => <g key={x}><rect x={x} y="60" width="17" height="33" rx="8" fill="#2e1065" /><rect className="bn-glow" x={x + 5} y="67" width="7" height="19" rx="3.5" fill="#67e8f9" /></g>)}
          <path d="M54 92Q58 116 80 117" stroke="#2e1065" strokeWidth="4" fill="none" strokeLinecap="round" /><circle cx="82" cy="117" r="4.5" fill="#67e8f9" />
        </g>
        {handsInFront && pose.hands.map((hand) => <Hand key={hand.x} {...hand} />)}
      </g>
    </svg>
  );
}

export default function CompanionSkeleton({ mood }: { mood: Mood }) {
  return <div className="pointer-events-none absolute bottom-6 end-6 z-50"><Bones mood={mood} width={150} height={150} /></div>;
}

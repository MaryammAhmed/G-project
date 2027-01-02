/* The room behind the monitor: a city window before dawn and a desk. `progress` (0 to 1) moves the night towards sunrise. */
import { useEffect, useRef } from "react";

const BUILDINGS = [
  [0, 90, 250], [80, 70, 180], [140, 110, 310], [240, 80, 220], [310, 60, 350], [360, 120, 200], [470, 90, 290],
  [550, 70, 170], [610, 100, 330], [700, 80, 240], [770, 120, 190], [880, 70, 300], [940, 100, 230], [1030, 80, 360],
  [1100, 110, 210], [1200, 70, 280], [1260, 100, 180], [1350, 90, 320],
];
const STARS = Array.from({ length: 60 }, (_, i) => [(i * 397) % 1440, (i * 211) % 420, 0.8 + (i % 3) * 0.5]);

export default function NightOffice({ progress = 0 }: { progress?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  // Depth: near things move more than far things when the mouse moves (see .sh-far, .sh-mid, .sh-near).
  useEffect(() => {
    const look = (e: PointerEvent) => ref.current?.style.setProperty("--px", String(e.clientX / window.innerWidth - 0.5));
    window.addEventListener("pointermove", look, { passive: true });
    return () => window.removeEventListener("pointermove", look);
  }, []);
  return (
    <svg ref={ref} className="sh-room" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="shNight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b0720" /><stop offset=".6" stopColor="#2a1052" /><stop offset="1" stopColor="#5b1a6e" /></linearGradient>
        <linearGradient id="shDawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b1a63" /><stop offset=".55" stopColor="#b0307f" /><stop offset="1" stopColor="#ffa45c" /></linearGradient>
        <linearGradient id="shWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a1f56" /><stop offset="1" stopColor="#150a26" /></linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#shNight)" />
      <rect width="1440" height="900" fill="url(#shDawn)" style={{ opacity: progress * 0.85, transition: "opacity 2s" }} />
      <g className="sh-far" style={{ opacity: 1 - progress * 0.8, transition: "opacity 2s" }}>
        {STARS.map(([x, y, r], i) => <circle key={i} className={i % 4 ? "" : "sh-twinkle"} style={{ animationDelay: `${i % 7}s` }} cx={x} cy={y} r={r} fill="#fff" opacity=".7" />)}
      </g>
      <g className="sh-far" style={{ transform: `translateY(${progress * 260}px)`, transition: "transform 2s" }}>
        <circle cx="1180" cy="235" r="95" fill="#e9d5ff" opacity=".12" /><circle cx="1180" cy="235" r="58" fill="#f3ecff" /><circle cx="1160" cy="223" r="9" fill="#cdbfe6" /><circle cx="1198" cy="253" r="13" fill="#cdbfe6" />
      </g>
      <g className="sh-mid">{BUILDINGS.map(([x, w, h], b) => (
        <g key={x}>
          <rect x={x} y={790 - h} width={w} height={h} fill={b % 2 ? "#140a2b" : "#1c0f3a"} />
          {Array.from({ length: Math.floor(h / 28) * Math.floor(w / 20) }, (_, i) => {
            const cols = Math.floor(w / 20), n = (i * 7 + b * 13) % 11;
            return n < 4 && <rect key={i} className={n === 0 ? "sh-twinkle" : ""} style={{ animationDelay: `${(i + b) % 9}s` }} x={x + 7 + (i % cols) * 20} y={802 - h + Math.floor(i / cols) * 28} width="8" height="12" fill={["#fde68a", "#f0abfc", "#67e8f9", "#fde68a"][n]} opacity=".75" />;
          })}
        </g>
      ))}</g>
      <path className="sh-mid" d="M310 440v-34M1070 430v-40" stroke="#f0abfc" strokeWidth="2" /><circle className="sh-twinkle" cx="310" cy="404" r="4" fill="#fb4b5b" /><circle className="sh-twinkle" cx="1070" cy="388" r="4" fill="#fb4b5b" />
      <g className="sh-near">
      {/* window frame */}
      <path d="M480 0v800M960 0v800" stroke="#0d0618" strokeWidth="14" /><rect x="-60" y="780" width="1560" height="14" fill="#0d0618" />
      {/* desk */}
      <rect x="-60" y="790" width="1560" height="110" fill="url(#shWood)" /><rect x="-60" y="790" width="1560" height="3" fill="#f0abfc" opacity=".55" />
      {/* mug */}
      <g transform="translate(40 742)"><path className="sh-steam" d="M14 -8q-8 -14 0 -26t0 -24M30 -8q8 -14 0 -26t0 -24" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".3" /><path d="M44 14q20 0 20 14t-22 14" fill="none" stroke="#ec4899" strokeWidth="7" /><rect width="46" height="58" rx="8" fill="#ec4899" /><path d="M23 18l12 5v9q0 9-12 14q-12-5-12-14v-9z" fill="#fff" opacity=".85" /></g>
      </g>
    </svg>
  );
}

/*
  BONES'S WORLD: the night behind the pages. A skull moon over the graveyard where bad passwords end up.
  Decoration only: hidden from screen readers, never catches a click, still for people who asked for less motion.
*/
const STARS: [number, number, number][] = Array.from({ length: 70 }, (_, i) => [(i * 211 + 37) % 1440, (i * 97 + 20) % 560, 1 + (i % 3) * 0.7]);

// x, ground height, tilt, and the password that did not make it
const GRAVES: [number, number, number, string][] = [
  [70, 812, -4, "123456"], [262, 812, 3, "qwerty"], [560, 828, -3, "admin"], [820, 826, 4, "111111"], [1120, 812, -3, "password"], [1345, 798, 5, "letmein"],
];

/** The moon is a sleepy skull. Drawn around 0,0 with a radius of 50. */
export function SkullMoon() {
  return (
    <g>
      <circle r="78" fill="#d946ef" opacity=".12" /><circle r="62" fill="#f0abfc" opacity=".16" />
      <circle r="50" fill="#f6efff" /><path d="M-31 39A50 50 0 0 0 31 39A54 54 0 0 0 40 -30A50 50 0 0 1 -31 39Z" fill="#cdb8ee" opacity=".7" />
      <ellipse cx="-17" cy="-3" rx="11" ry="12.5" fill="#3b1a6b" /><ellipse cx="17" cy="-3" rx="11" ry="12.5" fill="#3b1a6b" />
      <circle className="bw-twinkle" cx="-16" cy="-2" r="4" fill="#67e8f9" /><circle className="bw-twinkle" cx="18" cy="-2" r="4" fill="#67e8f9" />
      <path d="M0 9l-4 7h8z" fill="#3b1a6b" /><path d="M-14 25q14 7 28 0M-7 23v8M0 24v8M7 23v8" stroke="#3b1a6b" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <circle cx="-30" cy="-26" r="5" fill="#dccbf5" /><circle cx="30" cy="-28" r="3.5" fill="#dccbf5" /><circle cx="-4" cy="-37" r="4" fill="#dccbf5" />
      <ellipse cx="-31" cy="14" rx="6" ry="3.5" fill="#f9a8d4" opacity=".8" /><ellipse cx="31" cy="14" rx="6" ry="3.5" fill="#f9a8d4" opacity=".8" />
    </g>
  );
}

/** clear = no graves in the middle, for pages with text down there. */
export default function BonesWorld({ clear = false }: { clear?: boolean }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full" style={{ direction: "ltr" }} viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">
        {STARS.map(([x, y, r], i) => <circle key={i} className={i % 3 ? "" : "bw-twinkle"} style={{ animationDelay: `${(i % 7) * 0.6}s` }} cx={x} cy={y} r={r} fill={i % 5 ? "#fff" : "#f0abfc"} opacity=".7" />)}
        <path d="M0 760Q180 660 380 735T760 715T1130 725T1440 690V900H0Z" fill="#4c1d95" opacity=".55" />
        <path d="M0 815Q240 735 520 800T980 795T1440 765V900H0Z" fill="#3a1470" />
        {GRAVES.filter(([x]) => !clear || x < 300 || x > 1100).map(([x, y, tilt, word]) => (
          <g key={word} transform={`translate(${x} ${y}) rotate(${tilt})`}>
            <path d="M-50 30V-34Q-50 -74 0 -74T50 -34V30Z" fill="#8f79bd" stroke="#1d0b3b" strokeWidth="5" />
            <path d="M-38 30V-32Q-38 -62 0 -62" fill="none" stroke="#c9b8ea" strokeWidth="4" strokeLinecap="round" opacity=".6" />
            <text y="-34" textAnchor="middle" fontSize="19" fontWeight="800" fill="#2a1150">RIP</text>
            <text y="-10" textAnchor="middle" fontSize="18" fontWeight="700" fill="#2a1150">{word}</text>
          </g>
        ))}
        {/* somebody is watching */}
        {[[415, 800], [985, 812]].map(([x, y], i) => <g key={x} className="bw-blink" style={{ animationDelay: `${i * 2.3}s` }}><circle cx={x} cy={y} r="5" fill="#67e8f9" /><circle cx={x + 17} cy={y} r="5" fill="#67e8f9" /></g>)}
        <path d="M0 850Q260 805 560 850T1100 845T1440 825V900H0Z" fill="#230c48" />
        {[[165, 868, -14], [700, 872, 9], [1240, 862, -8]].map(([x, y, turn]) => (
          <path key={x} transform={`translate(${x} ${y}) rotate(${turn})`} d="M-20 0H20M-22 -5v.01M-22 5v.01M22 -5v.01M22 5v.01" stroke="#e5d8fa" strokeWidth="10" strokeLinecap="round" />
        ))}
      </svg>
      <svg className="absolute end-[5%] top-[7%] w-[clamp(5.5rem,13vw,12rem)]" viewBox="-80 -80 160 160"><SkullMoon /></svg>
    </div>
  );
}

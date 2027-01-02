/* The villain of The Takeover: a horned screen on plug tentacles. Drawn around 0,0, about 170 wide, standing on y = 34.
   Used on the world map and in the boss fight. angry = wide eyes and an open mouth. */
export const ROGUE = "#ff5cc8";

export default function RogueAI({ angry = false }: { angry?: boolean }) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {/* plug tentacles */}
      {["M-30 4C-44 34 -76 30 -78 2", "M30 4C44 34 76 30 78 2", "M-14 6C-16 30 -36 36 -46 30", "M14 6C16 30 36 36 46 30"].map((d) => (
        <g key={d} fill="none"><path d={d} stroke="#5b0f52" strokeWidth="11" /><path d={d} stroke={ROGUE} strokeWidth="3" strokeDasharray="1 9" /></g>
      ))}
      {[[-78, 0], [78, 0]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><path d="M-5 -12v-9M5 -12v-9" stroke="#fbf8ff" strokeWidth="3.5" /><rect x="-10" y="-13" width="20" height="15" rx="5" fill={ROGUE} stroke="#5b0f52" strokeWidth="2.5" /></g>)}
      {/* horns */}
      <path d="M-40 -84C-62 -94 -62 -116 -50 -126C-50 -110 -38 -104 -22 -100ZM40 -84C62 -94 62 -116 50 -126C50 -110 38 -104 22 -100Z" fill="#fbf8ff" stroke="#5b0f52" strokeWidth="3" />
      {/* head: an old screen */}
      <rect x="-58" y="-98" width="116" height="104" rx="26" fill={ROGUE} stroke="#5b0f52" strokeWidth="4" />
      <path d="M-46 -84Q-30 -93 -6 -92" stroke="#ffd6f2" strokeWidth="6" fill="none" />
      <rect x="-47" y="-82" width="94" height="74" rx="18" fill="#1a0526" stroke="#5b0f52" strokeWidth="3" />
      <path d="M-40 -66H40M-40 -50H40M-40 -34H40M-40 -20H40" stroke={ROGUE} strokeWidth="1" opacity=".22" />
      {/* eyes and grin */}
      <path d={angry ? "M-36 -72L-8 -58Q-10 -42 -23 -42Q-36 -44 -36 -72ZM36 -72L8 -58Q10 -42 23 -42Q36 -44 36 -72Z" : "M-34 -66L-9 -56Q-12 -46 -22 -46Q-33 -48 -34 -66ZM34 -66L9 -56Q12 -46 22 -46Q33 -48 34 -66Z"} fill="#fff27a" style={{ filter: "drop-shadow(0 0 6px #fff27a)" }} />
      <circle cx="-20" cy="-53" r="3.4" fill="#1a0526" /><circle cx="20" cy="-53" r="3.4" fill="#1a0526" />
      <path d={angry ? "M-32 -32L-24 -24L-16 -32L-8 -24L0 -32L8 -24L16 -32L24 -24L32 -32Q26 -12 0 -12Q-26 -12 -32 -32Z" : "M-30 -30L-22 -24L-14 -30L-7 -23L0 -30L7 -23L14 -30L22 -24L30 -30Q22 -16 0 -16Q-22 -16 -30 -30Z"} fill="#ffb3e6" />
    </g>
  );
}

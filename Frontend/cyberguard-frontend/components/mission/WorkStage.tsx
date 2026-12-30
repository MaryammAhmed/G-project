import type { Mood } from "@/lib/mission/types";
import { MOODS } from "./scenes";

/* The scene card for the workplace realm: an office monitor showing this level's threat.
   The picture is chosen by the beat id ("m6-pay-3" -> "pay"); the frame takes the mood colour. */
const SCREENS: Record<string, { icon: string; en: string; ar: string }> = {
  inbox: { icon: "📨", en: "Work inbox", ar: "بريد العمل" },
  pay: { icon: "🧾", en: "Supplier invoice", ar: "فاتورة المورّد" },
  video: { icon: "🎥", en: "Video call", ar: "مكالمة فيديو" },
  lock: { icon: "🔒", en: "Locked files", ar: "ملفات مقفلة" },
  data: { icon: "🗂️", en: "Customer data", ar: "بيانات العملاء" },
};

export default function WorkStage({ beatId, mood, locale }: { beatId: string; mood: Mood; locale: string }) {
  const screen = SCREENS[beatId.split("-")[1]] ?? SCREENS.inbox;
  const color = MOODS[mood].color;
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b1024]/70 shadow-2xl">
      <svg viewBox="0 0 400 280" className="block w-full" aria-hidden="true">
        {/* office wall with windows */}
        {[30, 110, 250, 330].map((x) => <rect key={x} x={x} y="24" width="44" height="62" rx="4" fill="#fde68a" opacity=".12" />)}
        {/* monitor */}
        <rect x="90" y="44" width="220" height="146" rx="12" fill="#05070d" stroke={color} strokeWidth="4" style={{ transition: "stroke .5s", filter: `drop-shadow(0 0 14px ${color})` }} />
        <text x="200" y="146" textAnchor="middle" fontSize="80">{screen.icon}</text>
        <path d="M184 190h32l6 26h-44z" fill="#2a2f45" />
        {/* desk, mug, phone */}
        <rect x="20" y="216" width="360" height="12" rx="4" fill="#3b2a1e" />
        <rect x="40" y="228" width="12" height="52" fill="#2b1e15" /><rect x="348" y="228" width="12" height="52" fill="#2b1e15" />
        <rect x="48" y="192" width="22" height="24" rx="4" fill="#FB923C" /><path d="M70 197q12 0 12 8t-12 8" fill="none" stroke="#FB923C" strokeWidth="4" />
        <rect x="334" y="180" width="22" height="36" rx="4" fill="#171c28" stroke="#8b93b0" strokeWidth="2" />
      </svg>
      <p className="border-t border-white/10 py-2 text-center text-sm text-[#b8b5c9]">{locale === "ar" ? screen.ar : screen.en}</p>
    </div>
  );
}

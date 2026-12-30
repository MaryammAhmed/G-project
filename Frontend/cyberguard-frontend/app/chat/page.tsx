"use client";

/*
  app/chat/page.tsx
  ================
  ASK CIPHER: the live AI mentor, wired to the backend /api/chat route.
  Pick a realm (module), ask, and Cipher answers from that realm's approved facts.
  The reply is rendered as plain text, never HTML.

  NEXT.JS 16 NOTE:
  useSearchParams() is isolated inside ChatContent (child Client Component)
  and wrapped in <Suspense> so the parent page never bails out of SSR.

  KEPT (unchanged behaviour): /api/chat and /api/chat/quiz calls and request shapes, realm tabs and
  the ?module= preselection, the 300-character counter, the safety disclaimer, the server-marked quiz,
  the source badge, NEW CHAT, focus returning to the box, 401 -> /login.

  GAME UI (kept from the last version): visor avatar, HUD counters, Quick Intel that sends on tap,
  decrypt animation, colour-edged answer cards, per-realm colours. All motion respects reduced-motion.

  LAYOUT FIX (search "LAYOUT FIX" to find each change)
  1. The card is NO LONGER forced to the height of the screen. That was squeezing the chat window to a
     sliver. The page now scrolls normally, and the chat window has a guaranteed height
     (CHAT_HEIGHT below), so the conversation is always visible and big enough to read.
  2. The chat window is a proper terminal panel: a small channel bar on top, the scrolling messages below.
  3. Icons: emoji sit in a fixed-size slot with their own emoji font. Before, they inherited the
     monospace font, which made them look tiny and misplaced.
  4. HUD counters are an even row of three, and NEW CHAT sits beside the title (no awkward wrapping).
  5. Realm tabs are one clean row (the topic shows in the channel bar and as a tooltip).
  6. Quick Intel is a grid of larger tiles (icon, name, and a preview of the question). Follow-up chips
     sit in their own labelled row.
*/

import { Suspense, useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import CyberShell from "@/components/layout/CyberShell";
import PageCompanion from "@/components/layout/PageCompanion";
import { useI18n } from "@/lib/i18n";

import { TerminalHeader } from "@/components/ui/CyberInteractive";
import { API_BASE_URL } from "@/lib/api";

const API = API_BASE_URL;
const MONO = { fontFamily: "var(--font-mono), ui-monospace, monospace" };
/* LAYOUT FIX: emoji use their own font stack so they render at the right size and sit in the middle. */
const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const MAX_LEN = 300; // longest question the box accepts (the backend allows 1500)

/*
  LAYOUT FIX: how tall the chat window is. clamp(smallest, preferred, largest):
  at least 24rem so it never collapses, about 56% of the screen height, never taller than 42rem.
  Change the numbers here if you want it taller or shorter. (Tailwind needs the class written in full.)
*/
const CHAT_HEIGHT = "h-[clamp(24rem,56dvh,42rem)]";

/* Realm data. */
const MODULES = [
  { key: "all", label: "All Realms", topic: "cybersecurity", color: "#94A3B8", icon: "\u{1F6F0}\uFE0F", module: null },
  { key: "vault", label: "LockedOut", topic: "passwords", color: "#34D399", icon: "\u{1F511}", module: "lockedout" as const },
  { key: "phished", label: "Phished", topic: "phishing", color: "#22D3EE", icon: "\u{1F3A3}", module: "phished" as const },
  { key: "manipulated", label: "Manipulated", topic: "social engineering", color: "#A855F7", icon: "\u{1F3AD}", module: "manipulated" as const },
  { key: "overshared", label: "OverShared", topic: "safe AI use", color: "#FBBF24", icon: "\u{1F916}", module: "overshared" as const },
  { key: "breached", label: "Breached", topic: "workplace attacks", color: "#FB923C", icon: "\u{1F3E2}", module: "breached" as const },
] as const;

type ModuleKey = (typeof MODULES)[number]["key"];
type Realm = (typeof MODULES)[number];

/* a quiz question attached to a Cipher message.
   `picked` and `right` are filled in after the server marks the answer. */
type Quiz = { id: string; choices: string[]; picked?: string; right?: string };

/* source is only set on Cipher replies (it comes from the backend).
   `realm` remembers which realm tab was open when the message was made, so old replies keep their colour. */
type Msg = { role: "user" | "cipher"; text: string; source?: string; quiz?: Quiz; realm?: ModuleKey };

function seedMsgs(locale: "en" | "ar"): Msg[] {
  return [{
    role: "cipher",
    text: locale === "ar"
      ? "سايفر متصل. اسألني عن المجال الذي تتدرب عليه."
      : "Cipher online. Ask me anything about the realm you are training in.",
  }];
}

/* Quick Intel tiles. `prompt` is exactly what gets sent. The prompts keep the real topic words,
   so the backend can match the right source label. */
type Intel = { icon: string; label: string; prompt: string };

const INTEL: Record<ModuleKey, Intel[]> = {
  all: [
    { icon: "\u26A1", label: "Top safety habit", prompt: "Teach me the most important cybersecurity habit." },
    { icon: "\u{1F50D}", label: "Phishing vs smishing", prompt: "What is the difference between phishing and smishing?" },
    { icon: "\u{1F6F0}\uFE0F", label: "What is CyberGuard?", prompt: "What is CyberGuard?" },
    { icon: "\u{1F3AF}", label: "Quiz me", prompt: "Quiz me on cybersecurity" },
  ],
  vault: [
    { icon: "\u26A1", label: "Why passphrases win", prompt: "Why is a long passphrase better than a short complex password?" },
    { icon: "\u{1F4CF}", label: "How long?", prompt: "How long should a passphrase be?" },
    { icon: "\u{1F517}", label: "Reuse risk", prompt: "Why is reusing passwords risky?" },
    { icon: "\u{1F3AF}", label: "Quiz me", prompt: "Quiz me on passwords" },
  ],
  phished: [
    { icon: "\u{1F50D}", label: "Spot a fake link", prompt: "How do I spot a fake login link?" },
    { icon: "\u{1F6A8}", label: "I clicked one!", prompt: "What should I do if I click a phishing link by mistake?" },
    { icon: "\u{1F512}", label: "Padlock myth", prompt: "Why does the padlock icon not prove a site is safe?" },
    { icon: "\u{1F3AF}", label: "Quiz me", prompt: "Quiz me on phishing" },
  ],
  manipulated: [
    { icon: "\u23F1\uFE0F", label: "Urgency tricks", prompt: "Explain how attackers use urgency to trick people." },
    { icon: "\u{1F4DE}", label: "Check another way", prompt: "What is out-of-band verification?" },
    { icon: "\u{1F5DD}\uFE0F", label: "Never read codes", prompt: "Why should I never read out a login code?" },
    { icon: "\u{1F3AF}", label: "Quiz me", prompt: "Quiz me on social engineering" },
  ],
  overshared: [
    { icon: "\u{1F6AB}", label: "No passwords in AI", prompt: "Why should I never paste real passwords into an AI chat?" },
    { icon: "\u{1F489}", label: "Prompt injection", prompt: "What is prompt injection?" },
    { icon: "\u{1F9EA}", label: "Fake AI sources", prompt: "Why does AI sometimes make up fake sources?" },
    { icon: "\u{1F3AF}", label: "Quiz me", prompt: "Quiz me on safe AI use" },
  ],
  breached: [
    { icon: "\u{1F9FE}", label: "Invoice changed", prompt: "How do I check an invoice with a new bank account?" },
    { icon: "\u{1F9EF}", label: "Ransomware!", prompt: "What do I do in the first minutes of a ransomware attack?" },
    { icon: "\u{1F3A5}", label: "Fake boss call", prompt: "How do I handle a deepfake video call?" },
    { icon: "\u{1F3AF}", label: "Quiz me", prompt: "Quiz me on ransomware and invoice fraud" },
  ],
};

/* Shown after Cipher has answered something. The backend keeps these short and natural. */
const FOLLOW_UPS: Intel[] = [
  { icon: "\u2702\uFE0F", label: "Shorter", prompt: "Make it shorter" },
  { icon: "\u{1F50D}", label: "Real example", prompt: "Give me a real example" },
  { icon: "\u{1F4A1}", label: "Simpler", prompt: "Explain it more simply" },
  { icon: "\u{1F3AF}", label: "Quiz me on this", prompt: "Quiz me on this" },
];

const INTEL_AR: Record<string, Pick<Intel, "label" | "prompt">> = {
  "Teach me the most important cybersecurity habit.": { label: "أهم عادة أمنية", prompt: "علّمني أهم عادة في الأمن الرقمي." },
  "What is the difference between phishing and smishing?": { label: "التصيد عبر البريد أم الرسائل؟", prompt: "ما الفرق بين التصيد الاحتيالي والتصيد عبر الرسائل النصية؟" },
  "What is CyberGuard?": { label: "ما هو CyberGuard؟", prompt: "ما هو CyberGuard؟" },
  "Quiz me on cybersecurity": { label: "اختبر معلوماتي", prompt: "اختبر معلوماتي في الأمن الرقمي." },
  "Why is a long passphrase better than a short complex password?": { label: "لماذا عبارات المرور أفضل", prompt: "لماذا تكون عبارة المرور الطويلة أفضل من كلمة مرور قصيرة ومعقدة؟" },
  "How long should a passphrase be?": { label: "ما الطول المناسب؟", prompt: "ما الطول المناسب لعبارة المرور؟" },
  "Why is reusing passwords risky?": { label: "مخاطر إعادة الاستخدام", prompt: "لماذا تعد إعادة استخدام كلمات المرور محفوفة بالمخاطر؟" },
  "Quiz me on passwords": { label: "اختبر معلوماتي", prompt: "اختبر معلوماتي في كلمات المرور." },
  "How do I spot a fake login link?": { label: "اكتشف رابطًا مزيفًا", prompt: "كيف أتعرف على رابط تسجيل دخول مزيف؟" },
  "What should I do if I click a phishing link by mistake?": { label: "لقد ضغطت على رابط!", prompt: "ماذا أفعل إذا ضغطت على رابط تصيد بالخطأ؟" },
  "Why does the padlock icon not prove a site is safe?": { label: "خرافة رمز القفل", prompt: "لماذا لا يثبت رمز القفل أن الموقع آمن؟" },
  "Quiz me on phishing": { label: "اختبر معلوماتي", prompt: "اختبر معلوماتي في التصيد الاحتيالي." },
  "Explain how attackers use urgency to trick people.": { label: "حيل الاستعجال", prompt: "اشرح كيف يستخدم المهاجمون الاستعجال لخداع الناس." },
  "What is out-of-band verification?": { label: "تحقق بطريقة أخرى", prompt: "ما معنى التحقق عبر قناة مستقلة؟" },
  "Why should I never read out a login code?": { label: "لا تشارك رموز الدخول", prompt: "لماذا يجب ألا أقرأ رمز تسجيل الدخول لأي شخص؟" },
  "Quiz me on social engineering": { label: "اختبر معلوماتي", prompt: "اختبر معلوماتي في الهندسة الاجتماعية." },
  "Why should I never paste real passwords into an AI chat?": { label: "لا تضع كلمات المرور في الذكاء الاصطناعي", prompt: "لماذا يجب ألا أضع كلمات مرور حقيقية في دردشة ذكاء اصطناعي؟" },
  "What is prompt injection?": { label: "حقن الأوامر", prompt: "ما المقصود بحقن الأوامر؟" },
  "Why does AI sometimes make up fake sources?": { label: "مصادر ذكاء اصطناعي مزيفة", prompt: "لماذا يخترع الذكاء الاصطناعي أحيانًا مصادر غير حقيقية؟" },
  "Quiz me on safe AI use": { label: "اختبر معلوماتي", prompt: "اختبر معلوماتي في الاستخدام الآمن للذكاء الاصطناعي." },
  "How do I check an invoice with a new bank account?": { label: "فاتورة تغيّر حسابها", prompt: "كيف أتحقق من فاتورة تغيّر فيها الحساب البنكي؟" },
  "What do I do in the first minutes of a ransomware attack?": { label: "هجوم فدية!", prompt: "ماذا أفعل في أول دقائق هجوم برامج الفدية؟" },
  "How do I handle a deepfake video call?": { label: "مكالمة مدير مزيف", prompt: "كيف أتعامل مع مكالمة فيديو بالتزييف العميق؟" },
  "Quiz me on ransomware and invoice fraud": { label: "اختبر معلوماتي", prompt: "اختبر معلوماتي في برامج الفدية واحتيال الفواتير." },
  "Make it shorter": { label: "اختصر الإجابة", prompt: "اجعل الإجابة أقصر." },
  "Give me a real example": { label: "مثال واقعي", prompt: "أعطني مثالًا واقعيًا." },
  "Explain it more simply": { label: "بأسلوب أبسط", prompt: "اشرحها بأسلوب أبسط." },
  "Quiz me on this": { label: "اختبرني في هذا", prompt: "اختبرني في هذا الموضوع." },
};

function localizeIntel(intel: Intel, arabic: boolean): Intel {
  return arabic ? { ...intel, ...INTEL_AR[intel.prompt] } : intel;
}

/* ---------- display helpers (plain text only, never HTML) ---------- */

/* Hide markdown symbols and any "SOURCE:" line inside the text.
   The backend sends the source separately, so this stops a duplicate ever showing. */
function cleanDisplay(text: string): string {
  return text
    .replace(/\*\*|__/g, "")
    .split("\n")
    .filter(function (line) { return !/^\s*(sources?|references?)\s*:/i.test(line); })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const LABEL_RE = /^\s*(core idea|real-life example|everyday analogy|real-world analogy|what to do|go deeper|الفكرة الأساسية|مثال من الحياة|ما الذي يمكنك فعله|للتعمق)\s*:\s*(.*)$/i;
const DEEPER_RE = /^\s*(?:go deeper|للتعمق)\s*:\s*(.*)$/i;
/* The backend writes these Arabic labels (ARABIC_LABELS in cipher_knowledge.py). */
const LABEL_KEY: Record<string, string> = {
  "الفكرة الأساسية": "core idea",
  "مثال من الحياة": "real-life example",
  "ما الذي يمكنك فعله": "what to do",
  "للتعمق": "go deeper",
};
/* One bullet marker, or a doubled one ("- - text") that an AI sometimes writes. */
const BULLET_RE = /^\s*(?:[-*\u2022]\s*){1,2}(.*\S.*)$/;

/* Pull the "Go Deeper" question out of the text so it can become a tap-to-ask chip. */
function splitDeeper(text: string): { body: string; deeper: string | null } {
  const kept: string[] = [];
  let deeper: string | null = null;
  cleanDisplay(text).split("\n").forEach(function (line) {
    const m = line.match(DEEPER_RE);
    if (m && m[1].trim()) {
      deeper = m[1].trim();
    } else {
      kept.push(line);
    }
  });
  return { body: kept.join("\n"), deeper: deeper };
}

/* Section cards: each labelled part of an answer becomes its own card with a coloured edge. */
const SECTION: Record<string, { icon: string; name: string }> = {
  "core idea": { icon: "\u{1F4A1}", name: "CORE IDEA" },
  "real-life example": { icon: "\u{1F3AC}", name: "REAL-LIFE EXAMPLE" },
  "everyday analogy": { icon: "\u{1F9E9}", name: "EVERYDAY ANALOGY" },
  "real-world analogy": { icon: "\u{1F30D}", name: "REAL-WORLD ANALOGY" },
  "what to do": { icon: "\u2705", name: "WHAT TO DO" },
  "go deeper": { icon: "\u{1F50E}", name: "GO DEEPER" },
};
const SECTION_AR: Record<string, string> = {
  "core idea": "الفكرة الأساسية",
  "real-life example": "مثال من الحياة",
  "everyday analogy": "تشبيه يومي",
  "real-world analogy": "تشبيه من الواقع",
  "what to do": "ما الذي يمكنك فعله",
  "go deeper": "للتعمق",
};

type Block = { label?: string; lines: string[] };

/* Group the lines: text before the first label, then one block per label (its lines run until the next label). */
function toBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let current: Block | null = null;
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const label = line.match(LABEL_RE);
    if (label) {
      const name = label[1].toLowerCase();
      current = { label: LABEL_KEY[name] ?? name, lines: label[2] ? [label[2]] : [] };
      blocks.push(current);
    } else {
      if (!current) {
        current = { lines: [] };
        blocks.push(current);
      }
      current.lines.push(line);
    }
  }
  return blocks;
}

/* ---------- small visual pieces ---------- */

/* LAYOUT FIX: one place that draws every emoji. A fixed square slot, centred, in an emoji font. */
function Icon({ children, size }: { children: ReactNode; size: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center leading-none"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.8), fontFamily: EMOJI_FONT }}
    >
      {children}
    </span>
  );
}

/* Shows a Cipher answer as clear sections. React escapes everything here, so even odd text from the AI
   cannot inject HTML. When `fresh` is true the lines reveal one after another (the decrypt feel). */
function CipherText({ text, color, fresh, arabic }: { text: string; color: string; fresh: boolean; arabic: boolean }) {
  const blocks = toBlocks(text);
  let step = 0; // reveal order across the whole answer

  function renderLine(line: string, key: number) {
    const delay = fresh ? { animationDelay: step++ * 110 + "ms" } : undefined;
    const cls = fresh ? "cp-line" : "";
    const bullet = line.match(BULLET_RE);
    if (bullet) {
      return (
        <p key={key} className={"flex gap-2 " + cls} style={delay}>
          <span aria-hidden="true" style={{ color: color }}>&#8226;</span>
          <span>{bullet[1]}</span>
        </p>
      );
    }
    return <p key={key} className={cls} style={delay}>{line}</p>;
  }

  return (
    <div className="space-y-2.5">
      {blocks.map(function (block, bi) {
        const lines = block.lines.map(renderLine);
        if (block.label) {
          const meta = SECTION[block.label] || { icon: "\u2022", name: block.label.toUpperCase() };
          return (
            <div
              key={bi}
              className="rounded-lg border-s-2 px-3 py-2.5"
              style={{ borderColor: color, background: color + "14" }}
            >
              <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold tracking-[0.16em]" style={{ ...MONO, color: color }}>
                <Icon size={16}>{meta.icon}</Icon>
                {arabic ? SECTION_AR[block.label] ?? block.label : meta.name}
              </p>
              <div className="space-y-1.5">{lines}</div>
            </div>
          );
        }
        return <div key={bi} className="space-y-1.5">{lines}</div>;
      })}
    </div>
  );
}

/* The Cipher badge: a hexagon visor with a glowing eye strip, and a live status dot. */
function CipherAvatar({ color, size, live }: { color: string; size: number; live: boolean }) {
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }} aria-hidden="true">
      {live && <span className="cp-ring absolute inset-0 rounded-full" style={{ border: "1px solid " + color }} />}
      <svg viewBox="0 0 40 40" width={size} height={size}>
        <polygon points="20,2 35,10.5 35,29.5 20,38 5,29.5 5,10.5" fill="#0a0c1c" stroke={color} strokeWidth="1.8" />
        <path d="M9.5 16.5 h21 l-2.5 8.5 h-16 z" fill={color} opacity="0.16" stroke={color} strokeWidth="1.2" />
        <rect className="cp-visor" x="12" y="19.4" width="16" height="3" rx="1.5" fill={color} />
        <path d="M14.5 30 h11" stroke={color} strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
        <circle cx="20" cy="6.4" r="1.4" fill={color} />
      </svg>
      <span
        className="cp-dot absolute -end-0.5 -top-0.5 h-2.5 w-2.5 rounded-full"
        style={{ background: "#34D399", boxShadow: "0 0 8px #34D399" }}
      />
    </span>
  );
}

/* Shown while Cipher works: a bars meter and a line of scrambling characters. */
function Decrypting({ color }: { color: string }) {
  const { locale } = useI18n();
  const [glyphs, setGlyphs] = useState("\u2593\u2592\u2591 \u2593\u2592\u2591 \u2593\u2592\u2591");
  useEffect(function () {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const chars = "0123456789ABCDEF\u2593\u2592\u2591";
    const id = window.setInterval(function () {
      let s = "";
      for (let i = 0; i < 24; i++) {
        s += chars.charAt(Math.floor(Math.random() * chars.length));
        if (i % 6 === 5) s += " ";
      }
      setGlyphs(s);
    }, 90);
    return function () { window.clearInterval(id); };
  }, []);

  return (
    <div
      className="rounded-xl border px-3.5 py-3"
      style={{ borderColor: color + "55", background: color + "10" }}
      role="status"
      aria-label={locale === "ar" ? "سايفر يجهّز الإجابة" : "Cipher is decrypting an answer"}
    >
      <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.2em]" style={{ ...MONO, color: color }}>
        <span className="flex h-3.5 items-end gap-0.5" aria-hidden="true">
          {[0, 1, 2, 3].map(function (b) {
            return <i key={b} className="cp-bar block h-full w-0.5 rounded-sm" style={{ background: color, animationDelay: b * 120 + "ms" }} />;
          })}
        </span>
        {locale === "ar" ? "جارٍ فك التشفير" : "DECRYPTING INTEL"}
      </p>
      <p className="mt-1 truncate text-xs opacity-60" style={{ ...MONO, color: color }} aria-hidden="true">{glyphs}</p>
    </div>
  );
}

/* A HUD counter. When the number changes it pops. */
function HudPill({ icon, label, value, color }: { icon: string; label: string; value: number; color: string }) {
  return (
    <span
      className="flex items-center justify-center gap-2 rounded-xl border px-2 py-2 text-[11px] font-bold tracking-[0.1em]"
      style={{ ...MONO, color: color, borderColor: color + "66", background: color + "10" }}
      aria-label={label + " " + value}
    >
      <Icon size={20}>{icon}</Icon>
      <span className="hidden sm:inline" aria-hidden="true">{label}</span>
      <span key={value} className="cp-pop text-base text-white" aria-hidden="true">{value}</span>
    </span>
  );
}

/* LAYOUT FIX: a Quick Intel tile. Icon in a square, the name, and a preview of what will be sent. Tap = send. */
function IntelTile({ intel, color, disabled, onSend }: { intel: Intel; color: string; disabled: boolean; onSend: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSend}
      title={intel.prompt}
      className="flex items-center gap-3 rounded-xl border px-3 py-2.5 text-start transition hover:-translate-y-px hover:shadow-[0_0_14px_var(--cp)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
      style={{ borderColor: color + "66", background: "#05060f", "--cp": color } as CSSProperties}
    >
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
        style={{ background: color + "1f", border: "1px solid " + color + "55" }}
      >
        <Icon size={24}>{intel.icon}</Icon>
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-white">{intel.label}</span>
        <span className="block truncate text-xs text-slate-400">{intel.prompt}</span>
      </span>
    </button>
  );
}

/* A follow-up chip (rounder and lighter than a tile). Tap = send. */
function FollowChip({ intel, color, disabled, onSend }: { intel: Intel; color: string; disabled: boolean; onSend: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSend}
      title={intel.prompt}
      className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm text-slate-200 transition hover:-translate-y-px hover:text-white hover:shadow-[0_0_12px_var(--cp)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
      style={{ borderColor: color + "77", background: "#05060f", "--cp": color } as CSSProperties}
    >
      <Icon size={18}>{intel.icon}</Icon>
      <span>{intel.label}</span>
    </button>
  );
}

const GAME_CSS = `
@keyframes cpRing { 0% { transform: scale(.9); opacity: .8; } 100% { transform: scale(1.8); opacity: 0; } }
@keyframes cpBlink { 50% { opacity: .35; } }
@keyframes cpLine { from { opacity: 0; transform: translateY(6px); filter: blur(3px); } to { opacity: 1; transform: none; filter: none; } }
@keyframes cpSweep { from { transform: translateY(-120%); } to { transform: translateY(520%); } }
@keyframes cpPop { 0% { transform: scale(.6); } 60% { transform: scale(1.25); } 100% { transform: scale(1); } }
@keyframes cpIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes cpBars { 0%, 100% { transform: scaleY(.3); } 50% { transform: scaleY(1); } }
@keyframes cpVisor { 0%, 100% { opacity: 1; } 50% { opacity: .45; } }
.cp-ring { animation: cpRing 2.2s ease-out infinite; }
.cp-dot { animation: cpBlink 1.6s steps(1) infinite; }
.cp-line { animation: cpLine .45s ease-out both; }
.cp-sweep { animation: cpSweep 1.1s ease-out 1 both; }
.cp-pop { display: inline-block; animation: cpPop .35s ease-out both; }
.cp-in { animation: cpIn .3s ease-out both; }
.cp-bar { transform-origin: bottom; animation: cpBars .9s ease-in-out infinite; }
.cp-visor { animation: cpVisor 2.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .cp-ring, .cp-dot, .cp-line, .cp-sweep, .cp-pop, .cp-in, .cp-bar, .cp-visor { animation: none !important; }
}
`;

export default function ChatPage() {
  return (
    <Suspense fallback={<p style={MONO} className="text-cyan-400">…</p>}>
      <ChatContent />
    </Suspense>
  );
}

function ChatContent() {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [moduleKey, setModuleKey] = useState<ModuleKey>("all");
  const [storedMessages, setMessages] = useState<Msg[]>(() => seedMsgs(locale));
  const messages = storedMessages.length <= 1 ? seedMsgs(locale) : storedMessages;
  const [quizSeen, setQuizSeen] = useState<string[]>([]); // quiz ids already asked
  const [input, setInput] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  // The realm tab that is open right now (declared before ask() so it is clearly in scope).
  const active: Realm = MODULES.find(function (m) { return m.key === moduleKey; }) || MODULES[0];
  // True once Cipher has answered at least one real question (the first message is the greeting).
  const hasAnswers = messages.length > 1;
  const localizedModule = (m: Realm) => {
    if (locale !== "ar") return { label: m.label, topic: m.topic };
    const labels: Record<ModuleKey, string> = {
      all: "كل المجالات",
      vault: "كلمات المرور",
      phished: "التصيّد",
      manipulated: "الهندسة الاجتماعية",
      overshared: "استخدام الذكاء الاصطناعي بأمان",
      breached: "هجمات بيئة العمل",
    };
    return { label: labels[m.key], topic: labels[m.key] };
  };

  /* HUD numbers, worked out from what is on screen (no backend change). */
  const asked = messages.filter(function (m) { return m.role === "user"; }).length;
  const sources = new Set<string>();
  messages.forEach(function (m) { if (m.source) sources.add(m.source); });
  const intelUnlocked = sources.size;
  let streak = 0; // quiz answers right in a row
  messages.forEach(function (m) {
    if (m.quiz && m.quiz.picked) streak = m.quiz.picked === m.quiz.right ? streak + 1 : 0;
  });

  // Read optional ?module=lockedout preselection from URL on mount. Matches the tab key OR the module name.
  useEffect(function () {
    const params = new URLSearchParams(window.location.search);
    const param = params.get("module");
    const found = param
      ? MODULES.find(function (m) { return m.key === param || (m.module !== null && m.module === param); })
      : undefined;
    if (found) setModuleKey(found.key);
    if (!token) router.push("/login");
  }, [token, router]);

  // Keep the newest message in view. Only the chat window scrolls here, never the whole page.
  useEffect(function () {
    if (logRef.current) logRef.current.scrollTo({ top: logRef.current.scrollHeight });
  }, [messages, busy]);

  /* Same error handling for both calls: sign out on 401, show the server's message otherwise. */
  function readJson(res: Response) {
    if (!res.ok) {
      if (res.status === 401) { router.push("/login"); throw new Error("signed out"); }
      return res.json().catch(function () { return {}; }).then(function (data) {
        // Server error texts are English only, so Arabic always shows its own message.
        throw new Error(locale === "ar" ? "لم يرد سايفر. حاول مرة أخرى." : typeof data.detail === "string" ? data.detail : "Cipher did not answer. Try again.");
      });
    }
    return res.json();
  }

  function showError(err: unknown) {
    if (err instanceof Error && err.message === "signed out") return;
    setError(locale === "ar" ? "لم يرد سايفر. حاول مرة أخرى." : err instanceof Error ? err.message : "Something went wrong.");
  }

  /* One function sends a question, whether it was typed or came from a chip. */
  function ask(raw: string) {
    const text = raw.trim();
    if (!text || busy || !token) return;
    const realm = active.key;
    const history = messages.slice(1).slice(-6).map(function (m) {
      return { role: m.role === "user" ? "user" : "assistant", content: m.text };
    });

    setBusy(true);
    setError(null);
    setMessages(function (m) { return m.concat({ role: "user", text: text }); });
    if (text === input.trim()) setInput("");

    fetch(API + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({
        message: text,
        module: active.module,
        history,
        quiz_seen: quizSeen,
        language: locale,
      }),
    })
      .then(readJson)
      .then(function (data) {
        // A reply can carry a quiz question (choices only, never the answer).
        const quiz: Quiz | undefined =
          data.quiz && typeof data.quiz.id === "string" && Array.isArray(data.quiz.choices)
            ? { id: String(data.quiz.id), choices: data.quiz.choices.map(String) }
            : undefined;
        if (quiz) setQuizSeen(function (seen) { return seen.concat(quiz.id); });
        setMessages(function (m) {
          return m.concat({
            role: "cipher",
            text: String(data.reply || ""),
            source: data.source ? String(data.source) : undefined,
            quiz: quiz,
            realm: realm,
          });
        });
      })
      .catch(showError)
      .finally(function () {
        setBusy(false);
        // Put the cursor back in the box so the student can keep typing right away.
        if (inputRef.current) inputRef.current.focus();
      });
  }

  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    ask(input);
  }

  /* The student taps a quiz choice. The SERVER marks it and sends back the explanation. */
  function answerQuiz(index: number, choice: string) {
    const target = messages[index];
    if (!target || !target.quiz || target.quiz.picked || busy || !token) return;
    const quizId = target.quiz.id;

    setBusy(true);
    setError(null);

    fetch(API + "/api/chat/quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ id: quizId, answer: choice, language: locale }),
    })
      .then(readJson)
      .then(function (data) {
        const right = String(data.right_answer || "");
        const verdict = locale === "ar"
          ? (data.correct ? "إجابة صحيحة! " : "ليس تمامًا. الإجابة الأفضل هي: " + right + " ")
          : (data.correct ? "Correct! " : "Not quite. The best answer was: " + right + " ");
        setMessages(function (list) {
          return list
            .map(function (m, i) {
              return i === index && m.quiz ? { ...m, quiz: { ...m.quiz, picked: choice, right: right } } : m;
            })
            .concat({ role: "cipher", text: verdict + String(data.why || ""), realm: target.realm });
        });
      })
      .catch(showError)
      .finally(function () { setBusy(false); });
  }

  /* Start over: clears the conversation (the realm tab stays as it is). */
  function resetChat() {
    if (busy) return;
    setMessages(seedMsgs(locale));
    setQuizSeen([]);
    setInput("");
    setError(null);
    if (inputRef.current) inputRef.current.focus();
  }

  return (
    <CyberShell variant="app" accent="cyan">
      <style>{GAME_CSS}</style>
      <PageCompanion mood="calm" message={locale === "ar" ? "سايفر متصل. اسألني عن الأمن الرقمي." : "Cipher online. Ask me about your security realm."} />
      <TerminalHeader
        title={locale === "ar" ? "اسأل سايفر" : "ASK CIPHER"}
        status="ONLINE"
        statusLabel={t("profile.online")}
        statusPrefix={t("terminal.statusPrefix")}
        clearance={t("profile.agentClearance")}
        clearancePrefix={t("terminal.clearancePrefix")}
        right={
        <a href="/map" className="rounded-full border border-cyan-300/40 px-3 py-1 text-[10px] font-bold tracking-[0.2em] text-cyan-100 hover:border-cyan-200" style={MONO}>{locale === "ar" ? "الخريطة" : "MAP"}</a>
        }
      />

      {/* LAYOUT FIX: a normal card. No forced screen height, so nothing gets squeezed. The page scrolls. */}
      <div className="mx-auto mb-10 mt-4 w-full max-w-4xl rounded-2xl border border-white/10 bg-[#0c0e22]/90 p-4 sm:p-6">

        {/* ---- title row: visor badge + title, NEW CHAT on the right ---- */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <CipherAvatar color={active.color} size={52} live />
            <div className="min-w-0">
              <h1 className="text-xl font-bold leading-tight text-white">{locale === "ar" ? "اسأل سايفر" : "Ask Cipher"}</h1>
              <p className="mt-0.5 text-[11px] font-bold tracking-[0.25em] text-cyan-300" style={MONO}>
                {locale === "ar" ? "مرشد الذكاء الاصطناعي المباشر" : "// LIVE AI MENTOR"} <span className="text-emerald-300">&#183; {locale === "ar" ? "متصل" : "ONLINE"}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetChat}
            disabled={busy || !hasAnswers}
            className="shrink-0 rounded-full border border-white/20 px-4 py-1.5 text-[11px] font-bold tracking-[0.15em] text-slate-300 transition hover:border-cyan-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
            style={MONO}
          >
            {locale === "ar" ? "محادثة جديدة" : "NEW CHAT"}
          </button>
        </div>

        {/* ---- HUD: three even counters ---- */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <HudPill icon={"\u{1F4AC}"} label={locale === "ar" ? "الأسئلة" : "QUESTIONS"} value={asked} color="#22D3EE" />
          <HudPill icon={"\u{1F513}"} label={locale === "ar" ? "المصادر المفتوحة" : "INTEL UNLOCKED"} value={intelUnlocked} color={active.color} />
          <HudPill icon={"\u{1F525}"} label={locale === "ar" ? "سلسلة الاختبار" : "QUIZ STREAK"} value={streak} color={streak > 0 ? "#FBBF24" : "#64748B"} />
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-400">
          {locale === "ar"
            ? "يشرح سايفر مجالًا واحدًا في كل مرة، بالاعتماد على حقائق الدرس المعتمدة ومعاييره. لا يمكنه رؤية كلمة مرورك أو رموزك. وقد يخطئ الذكاء الاصطناعي، لذا تحقّق من المعلومات المهمة في الدرس أو المصدر الرسمي."
            : "Cipher teaches from one realm at a time, using approved lesson facts and the standards behind them. It cannot see your password, your codes, or anything outside the lesson. Cipher is an AI and can still make mistakes, so check anything important in your lesson or the official source."}
        </p>

        {/* ---- step 1: realm ---- */}
        <p className="mt-5 text-[11px] font-bold tracking-[0.25em] text-slate-400" style={MONO}>1 &#183; {locale === "ar" ? "اختر مجالًا" : "CHOOSE A REALM"}</p>
        <div className="mt-2 flex flex-wrap gap-2" role="tablist" aria-label={locale === "ar" ? "اختر مجالًا" : "Choose a realm"}>
          {MODULES.map(function (m) {
            const on = moduleKey === m.key;
            const localized = localizedModule(m);
            return (
              <button
                key={m.key}
                role="tab"
                aria-selected={on}
                aria-label={localized.label + ", " + localized.topic}
                title={localized.topic}
                onClick={function () { setModuleKey(m.key); }}
                className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold tracking-[0.1em] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                style={{
                  ...MONO,
                  color: on ? "#0c0e22" : m.color,
                  background: on ? m.color : "transparent",
                  borderColor: m.color,
                  boxShadow: on ? "0 0 14px " + m.color + "66" : "none",
                }}
              >
                <Icon size={18}>{m.icon}</Icon>
                {localized.label}
              </button>
            );
          })}
        </div>

        {/* ---- LAYOUT FIX: the chat window. A channel bar on top, the scrolling messages below. ---- */}
        <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black/40">
          <div
            className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2"
            style={{ background: active.color + "10" }}
          >
            <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.2em]" style={{ ...MONO, color: active.color }}>
              <Icon size={18}>{active.icon}</Icon>
              {locale === "ar" ? "المجال" : "CHANNEL"} {"// " + localizedModule(active).topic}
            </p>
            <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.2em] text-emerald-300" style={MONO}>
              <span className="cp-dot h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
              {locale === "ar" ? "مباشر" : "LIVE"}
            </p>
          </div>

          <div
            ref={logRef}
            role="log"
            aria-label={locale === "ar" ? "المحادثة مع سايفر" : "Conversation with Cipher"}
            className={"flex flex-col gap-4 overflow-y-auto p-4 " + CHAT_HEIGHT}
            style={{ colorScheme: "dark", scrollbarWidth: "thin", scrollbarColor: "#334155 transparent" }}
            aria-live="polite"
          >
            {messages.map(function (m, i) {
              const mine = m.role === "user";

              /* the student's message: right-aligned, plain text */
              if (mine) {
                return (
                  <div key={i} className="cp-in flex justify-end">
                    <div className="max-w-[85%]">
                      <p className="mb-1 text-end text-[10px] font-bold tracking-[0.25em] text-cyan-300/70" style={MONO}>{locale === "ar" ? "أنت" : "YOU"}</p>
                      <p className="whitespace-pre-wrap break-words rounded-xl rounded-ee-sm border border-cyan-400/30 bg-cyan-500/15 px-4 py-2.5 text-base leading-relaxed text-cyan-50">
                        {m.text}
                      </p>
                    </div>
                  </div>
                );
              }

              /* Cipher's message: visor badge, section cards, quiz choices, ONE source badge, Go Deeper chip */
              const realm: Realm = MODULES.find(function (r) { return r.key === m.realm; }) || active;
              const c = realm.color;
              const parts = splitDeeper(m.text);
              const fresh = i === messages.length - 1 && i > 0; // the newest answer reveals line by line
              return (
                <div key={i} className="cp-in flex items-start gap-3">
                  <CipherAvatar color={c} size={38} live={fresh && !busy} />
                  <div className="min-w-0 max-w-[90%] flex-1">
                    <div
                      className="relative overflow-hidden rounded-xl border px-4 py-3 text-base leading-relaxed text-slate-100"
                      style={{
                        borderColor: c + "66",
                        background: "linear-gradient(180deg, " + c + "1c, " + c + "08)",
                        boxShadow: fresh ? "0 0 18px " + c + "26" : "none",
                      }}
                    >
                      {fresh && (
                        <span
                          aria-hidden="true"
                          className="cp-sweep pointer-events-none absolute inset-x-0 top-0 h-6"
                          style={{ background: "linear-gradient(to bottom, transparent, " + c + "33, transparent)" }}
                        />
                      )}
                      <p className="mb-1.5 text-[11px] font-bold tracking-[0.2em]" style={{ ...MONO, color: c }}>
                        {locale === "ar" ? "سايفر" : "CIPHER"} <span className="font-normal opacity-60">{"// " + localizedModule(realm).topic.toUpperCase()}</span>
                      </p>
                      <CipherText text={parts.body} color={c} fresh={fresh} arabic={locale === "ar"} />
                    </div>

                    {/* quiz choices. The server marks the answer. */}
                    {m.quiz && (
                      <div className="mt-2 space-y-2" role="group" aria-label={locale === "ar" ? "إجابات الاختبار" : "Quiz answers"}>
                        {m.quiz.choices.map(function (choice, ci) {
                          const quiz = m.quiz as Quiz;
                          const answered = Boolean(quiz.picked);
                          const isPicked = quiz.picked === choice;
                          const isRight = answered && quiz.right === choice;
                          let border = "rgba(255,255,255,0.15)";
                          if (isRight) border = "#34D399";
                          else if (isPicked) border = "#F87171";
                          return (
                            <button
                              key={ci}
                              type="button"
                              disabled={busy || answered}
                              onClick={function () { answerQuiz(i, choice); }}
                              className="flex w-full items-start gap-2.5 rounded-lg border bg-black/40 px-3.5 py-2.5 text-start text-sm text-slate-200 transition hover:border-cyan-300 focus-visible:outline-2 focus-visible:outline-cyan-300 disabled:cursor-default disabled:hover:border-current"
                              style={{ borderColor: border }}
                            >
                              <span className="shrink-0 font-bold" style={{ ...MONO, color: c }}>
                                [{String.fromCharCode(65 + ci)}]
                              </span>
                              <span className="min-w-0 break-words">{choice}</span>
                              {isRight && <span className="ms-auto shrink-0 text-[10px] font-bold text-emerald-300" style={MONO}>{locale === "ar" ? "الصحيحة" : "RIGHT"}</span>}
                              {isPicked && !isRight && <span className="ms-auto shrink-0 text-[10px] font-bold text-red-300" style={MONO}>{locale === "ar" ? "اختيارك" : "YOURS"}</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* which standard this answer is based on (only when the backend matched one) */}
                    {m.source && (
                      <p
                        className="mt-2 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs leading-snug text-slate-300"
                        style={{ ...MONO, borderColor: c + "55" }}
                      >
                        <Icon size={14}>{"\u{1F513}"}</Icon>
                        {locale === "ar" ? "استنادًا إلى:" : "BASED ON:"} {m.source}
                      </p>
                    )}

                    {/* Go Deeper: tap to send */}
                    {parts.deeper && (
                      <div className="mt-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={function () { ask(parts.deeper as string); }}
                          className="rounded-full border px-3.5 py-1.5 text-start text-xs transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:opacity-50"
                          style={{ ...MONO, color: c, borderColor: c + "88" }}
                        >
                          {locale === "ar" ? "للتعمق" : "GO DEEPER"} &#183; {parts.deeper}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* waiting for Cipher */}
            {busy && (
              <div className="cp-in flex items-center gap-3">
                <CipherAvatar color={active.color} size={38} live />
                <div className="min-w-0 flex-1"><Decrypting color={active.color} /></div>
              </div>
            )}

            {/* nothing asked yet: a standby panel instead of an empty box */}
            {!hasAnswers && !busy && (
              <div
                className="cp-in my-auto flex flex-col items-center gap-2.5 rounded-xl border border-dashed px-4 py-6 text-center"
                style={{ borderColor: active.color + "55" }}
              >
                <span className="relative inline-flex h-16 w-16 items-center justify-center rounded-full" style={{ background: active.color + "18" }}>
                  <span className="cp-ring absolute inset-0 rounded-full" style={{ border: "1px solid " + active.color }} aria-hidden="true" />
                  <Icon size={36}>{active.icon}</Icon>
                </span>
                <p className="text-xs font-bold tracking-[0.25em]" style={{ ...MONO, color: active.color }}>
                  {locale === "ar" ? "تم اختيار المجال:" : "REALM SELECTED:"} {localizedModule(active).topic.toUpperCase()}
                </p>
                <p className="max-w-sm text-sm text-slate-400">
                  {locale === "ar"
                    ? "اضغط على بطاقة المعلومات السريعة أدناه لإرسال السؤال، أو اكتب سؤالك. قد تفتح لك كل إجابة مصدرًا جديدًا."
                    : "Tap a Quick Intel tile below to send it, or type your own question. Every answer can unlock a new source."}
                </p>
              </div>
            )}
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-lg border border-red-500/50 bg-red-500/10 px-3 py-2 text-sm text-red-300" role="alert">
            {"! "}{error}
          </p>
        )}

        {/* ---- step 2: the typing box ---- */}
        <p className="mt-5 text-[11px] font-bold tracking-[0.25em] text-slate-400" style={MONO}>2 &#183; {locale === "ar" ? "اكتب سؤالك" : "ASK YOUR QUESTION"}</p>
        <form onSubmit={send} className="mt-2 flex gap-2">
          <div className="relative min-w-0 flex-1">
            <input
              ref={inputRef}
              value={input}
              onChange={function (e: ChangeEvent<HTMLInputElement>) { setInput(e.target.value); }}
              placeholder={locale === "ar" ? `اسأل عن ${localizedModule(active).topic}...` : "Ask about " + active.topic.toLowerCase() + "..."}
              maxLength={MAX_LEN}
              aria-label={locale === "ar" ? "سؤالك لسايفر" : "Your question for Cipher"}
              className="w-full rounded-lg border border-white/15 bg-black/40 py-3 ps-4 pe-20 text-base text-white placeholder-slate-500 focus:border-cyan-300 focus:outline-none"
            />
            <span
              className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-xs text-slate-500"
              style={MONO}
              aria-hidden="true"
            >
              {input.length}/{MAX_LEN}
            </span>
          </div>
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="rounded-lg bg-cyan-600 px-6 py-3 text-sm font-bold uppercase tracking-wider text-white transition hover:bg-cyan-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-wait disabled:opacity-60"
            style={MONO}
          >
            {busy ? "..." : locale === "ar" ? "اسأل" : "Ask"}
          </button>
        </form>

        {/* ---- LAYOUT FIX: QUICK INTEL. Larger tiles in a grid. They change with the realm. Tap = send. ---- */}
        <div className="mt-5 rounded-xl border border-white/10 bg-black/30 p-3 sm:p-4">
          <p className="text-[11px] font-bold tracking-[0.25em] text-slate-400" style={MONO}>
            {locale === "ar" ? "معلومات سريعة" : "QUICK INTEL"} <span className="font-normal tracking-normal text-slate-500">&#183; {locale === "ar" ? "اضغط للإرسال" : "tap to send"}</span>
          </p>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {INTEL[moduleKey].map(function (intel) {
              const localized = localizeIntel(intel, locale === "ar");
              return (
                <IntelTile
                  key={intel.label}
                  intel={localized}
                  color={active.color}
                  disabled={busy}
                  onSend={function () { ask(localized.prompt); }}
                />
              );
            })}
          </div>

          {/* follow-up ideas appear once Cipher has answered something */}
          {hasAnswers && (
            <>
              <p className="mt-4 text-[11px] font-bold tracking-[0.25em] text-slate-400" style={MONO}>
                {locale === "ar" ? "متابعة" : "FOLLOW UP"} <span className="font-normal tracking-normal text-slate-500">&#183; {locale === "ar" ? "عن الإجابة السابقة" : "about the last answer"}</span>
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {FOLLOW_UPS.map(function (f) {
                  const localized = localizeIntel(f, locale === "ar");
                  return (
                    <FollowChip
                      key={f.label}
                      intel={localized}
                      color={active.color}
                      disabled={busy}
                      onSend={function () { ask(localized.prompt); }}
                    />
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </CyberShell>
  );
}
"use client";

/*
  components/game/PWTasks.tsx   (V2 "HEIST" EDITION)
  ================================================================
  The five hands-on mini-games of Module 1. MissionPlayer renders:
      <PWTask task="guess" | "domino" | "policy" | "prompts" | "siege" onMood onComplete />
  onComplete(xp, mistakes): MissionPlayer awards the XP and cracks `mistakes` shields.
  We cap mistakes at 2 per task so a single mini-game can never end the whole run.

  🆕 V2 UPGRADES (search "V2")
    guess   CRACK LAB     : Matrix rain (turns red + fast on weak input) + LIVE "time to crack" ticker + bot progress bar
    domino  DOMINO MAP    : a laser/virus line travels from the breached app to every app that shares the password
    policy  POLICY DOCTOR : 8 rules + a SIMULATED USER who gets hacked or earns a green shield as you flip toggles
    prompts PROMPT STORM  : swipe LEFT = deny, RIGHT = approve (buttons too), blurred lock screen, vibration + buzz
    siege   THE SIEGE     : boss fight. Phantom fires a laser at the Vault Integrity meter; right answers block it

  NIST SP 800-63B-4 ALIGNMENT: length beats composition, no forced symbols, no forced resets, blocklist,
  allow paste + spaces + long passphrases, approve only sign-ins YOU started.
  PRIVACY: nothing typed here is sent or saved; the Crack Lab wipes its input when the player finishes.
*/

// STUDY NOTES (the header comment above is partly out of date):
//   1. "guess" is no longer the Crack Lab: it renders ProfileGuess (components/game/ProfileGuess.tsx).
//   2. "siege" is no longer the boss fight with laser waves: it is the drag-and-drop THREAT SORT further down.
//   3. Each sign-in alert gets ALERT_MS = 10000 ms (10 seconds), not 5 as one comment says.
//   4. The Summary card says Continue is the ONLY place a task calls onComplete. Siege is the exception: it calls onComplete itself.
//
// CONSISTENCY FIXES IN THIS VERSION (nothing else changed):
//   a. DOMINO_APPS now matches the Level 2 story (the password is on SnapGram, school email and Discord).
//   b. Policy Doctor: the "force a change" rule says 30 days, to match the Level 3 story.
//   c. Threat Sort: item 1 and item 5 rewritten so they agree with Level 5 (a code you did not ask for is a warning).
//      Bins renamed SAFE / SUSPICIOUS. Cards also have Safe / Suspicious buttons, because drag and drop does not work on most phones.
//      onComplete is guarded with a ref so XP cannot be awarded twice.
//
// MAP OF THIS FILE: Panel/Btn/Summary (shared UI) -> DominoTask (level 2) -> PolicyTask (level 3) -> PromptsTask (level 4)
// -> SiegeTask (level 5) -> PWTask (the router at the bottom).
import { useEffect, useRef, useState } from "react";
import TaskBrief from "@/components/game/TaskBrief";
import ProfileGuess from "@/components/game/ProfileGuess";
import { TASK_BRIEFS } from "@/lib/mission/briefs";
import { localizeMissionContent } from "@/lib/mission/localization";
import { useI18n } from "@/lib/i18n";
import type { ReactNode } from "react";
import { ensureAudio, sfx } from "@/lib/mission/audio";
import type { SfxKind } from "@/lib/mission/audio";
import type { Mood, PWTaskId } from "@/lib/mission/types";

const MONO = { fontFamily: "var(--font-mono), ui-monospace, monospace" };
const localize = (locale: string, english: string, arabic: string) => locale === "ar" ? arabic : english;

/* XP each task can award. MissionPlayer reads this to size the "security" meter. */
export const PW_TASK_MAX_XP: Record<PWTaskId, number> = { guess: 50, domino: 60, policy: 48, prompts: 60, siege: 48 };

// Every task receives the same two callbacks:
//   onComplete(xp, mistakes)  called once when the task ends. xp is added to the score; mistakes (max 2) are shields lost.
//   onMood(mood)              changes the scene mood (safe / alert / breach / calm) as the player does well or badly.
interface TaskCallbacks {
  onComplete: (xp: number, mistakes: number) => void;
  onMood?: (mood: Mood) => void;
}

/* Play a sound effect; silently ignored if the browser blocks audio. */
export function snd(kind: SfxKind) {
  try { ensureAudio(); sfx(kind); } catch {}
}

/* ---------- CSS for this file's animations ---------- */
// CSS classes and keyframes used only by this file (they start with pw-).
export const PW_CSS = `
@keyframes pwIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes pwShake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px) rotate(-5deg); } 50% { transform: translateX(5px) rotate(5deg); } 75% { transform: translateX(-5px) rotate(-5deg); } }
@keyframes pwPulse { 0%,100% { box-shadow: 0 0 0 0 rgba(251,75,91,0.7); } 50% { box-shadow: 0 0 40px 10px rgba(251,75,91,0); } }
@keyframes pwLaser { to { stroke-dashoffset: -20; } }
@keyframes pwShot { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes pwBounce { 0%,100% { transform: scale(1); } 50% { transform: scale(1.12); } }
.pw-root .pw-in { animation: pwIn .35s ease-out both; }
.pw-root .pw-shake { animation: pwShake .4s ease-in-out; }
.pw-root .pw-pulse { animation: pwPulse 1s infinite; }
.pw-root .pw-bounce { animation: pwBounce .4s ease-out; }
@media (prefers-reduced-motion: reduce) { .pw-root * { animation-duration: .01ms !important; animation-iteration-count: 1 !important; } }
`;

/* ======================================================================
   SHARED UI (unchanged look from your version)
   ====================================================================== */
// Panel: the common bordered card with a coloured title bar. The colour comes from the realm accent (var(--c)).
export function Panel({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="pw-in overflow-hidden rounded-2xl border bg-[#111329]/85 backdrop-blur" style={{ borderColor: "color-mix(in srgb, var(--c) 40%, transparent)", boxShadow: "0 0 28px color-mix(in srgb, var(--c) 16%, transparent)" }}>
      <header className="flex items-center justify-between gap-3 border-b px-4 py-2" style={{ borderColor: "color-mix(in srgb, var(--c) 25%, transparent)", background: "color-mix(in srgb, var(--c) 10%, transparent)" }}>
        <p className="text-[10px] font-bold uppercase tracking-[0.25em]" style={{ ...MONO, color: "var(--c)" }}>{title}</p>
        {right}
      </header>
      {children}
    </section>
  );
}

// Btn: the standard solid button in the realm colour.
export function Btn({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="rounded-xl px-6 py-3 text-sm font-semibold tracking-wide text-[#070711] transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30" style={{ background: "var(--c)" }}>
      {children}
    </button>
  );
}

/* End-of-task card. The Continue button is the ONLY place a task calls onComplete,
   so the player always sees what they learned before the game moves on. */
export function Summary({ title, score, max, lines, onDone }: { title: string; score: number; max: number; lines: string[]; onDone: () => void }) {
  const { locale } = useI18n();
  return (
    <Panel title={localize(locale, "TASK COMPLETE", "اكتملت المهمة")}>
      <div className="space-y-4 p-5" aria-live="polite">
        <p className="text-2xl font-bold" style={{ color: "var(--c)" }}>{title}</p>
        <p className="text-sm" style={MONO}><span className="text-[#f6c453]">{score}</span> / {max} XP</p>
        <ul className="space-y-2 text-sm text-[#b8b5c9]">
          {lines.map((l) => <li key={l} className="flex gap-2"><span style={{ color: "var(--c)" }}>&#9670;</span><span>{l}</span></li>)}
        </ul>
        <Btn onClick={onDone}>{localize(locale, "Continue", "متابعة")}</Btn>
      </div>
    </Panel>
  );
}

/* ======================================================================
   TASK 2: THE MASTER KEY (credential-stuffing cascade)
   GameHub already leaked. The player holds the stolen key and tries it on
   every app. Reused password = app falls and shows what the hacker can do.
   Unique password = key bounces off. Finale compares "reused" vs "unique".
   Works with tap (select key, then tap app), mouse drag, and keyboard.
   ====================================================================== */
   interface DominoApp {
    id: string;
    name: string;
    icon: string;
    password: string; // fake training passwords only
    reused: boolean; // true = shares the leaked password
    loss: string; // what the hacker can do if this app falls
  }
  
  // The pretend stolen password (training data only).
  const LEAKED_KEY = "summer-trip";
  
  // Six fake apps. Four reuse the leaked password (reused: true), matching the Level 2 story: GameHub, SnapGram, school email and Discord.
  // School portal and Streaming each have their own password (reused: false), so the key will not work there.
  const DOMINO_APPS: DominoApp[] = [
    { id: "hub", name: "GameHub", icon: "🎮", password: LEAKED_KEY, reused: true, loss: "Where the leak started" },
    { id: "snap", name: "SnapGram", icon: "📸", password: LEAKED_KEY, reused: true, loss: "Posts embarrassing stuff as you" },
    { id: "mail", name: "School email", icon: "✉️", password: LEAKED_KEY, reused: true, loss: "Resets all your other passwords" },
    { id: "chat", name: "Discord", icon: "💬", password: LEAKED_KEY, reused: true, loss: "Scams your friends from your name" },
    { id: "school", name: "School portal", icon: "🏫", password: "its-own-phrase-2", reused: false, loss: "Nothing. Different password." },
    { id: "stream", name: "Streaming", icon: "🎬", password: "its-own-phrase", reused: false, loss: "Nothing. Different password." },
  ];
  
  type DominoStatus = "hacked" | "safe";
  
  // DominoTask (Vault level 2, "domino"): try the stolen password on every app. A reused password makes the app fall and shows the damage; a unique one bounces off.
  function DominoTask({ onComplete, onMood }: TaskCallbacks) {
    const { locale } = useI18n();
    const isArabic = locale === "ar";
    // GameHub is already breached when the task starts (the story's starting point).
    // app id -> "hacked" | "safe". GameHub starts as hacked because the leak began there.
    const [tested, setTested] = useState<Record<string, DominoStatus>>({ hub: "hacked" });
    const [keyHeld, setKeyHeld] = useState(false); // key "picked up" by tap/click
    const [dragging, setDragging] = useState(false); // desktop drag in progress
    const [dragOver, setDragOver] = useState<string | null>(null);
    const [status, setStatus] = useState(
      localize(locale, "GameHub leaked your password. See what else it opens.", "تسرّبت كلمة مرور GameHub. شاهد الحسابات الأخرى التي تفتحها."),
    );
    const appName = (app: DominoApp) => {
      const arabicNames: Record<string, string> = {
        hub: "GameHub",
        snap: "SnapGram",
        mail: "بريد المدرسة",
        chat: "Discord",
        school: "بوابة المدرسة",
        stream: "البث",
      };
      return isArabic ? (arabicNames[app.id] ?? app.name) : app.name;
    };
    const appLoss = (app: DominoApp) => {
      const arabicLosses: Record<string, string> = {
        hub: "هنا بدأ التسريب",
        snap: "ينشر أشياء محرجة باسمك",
        mail: "يعيد تعيين كلمات مرورك الأخرى",
        chat: "يحتال على أصدقائك باسمك",
        school: "لا شيء. كلمة المرور مختلفة.",
        stream: "لا شيء. كلمة المرور مختلفة.",
      };
      return isArabic ? (arabicLosses[app.id] ?? app.loss) : app.loss;
    };
    // A ref (does not cause a re-render) so the "all tested" sound plays only once.
    const finishedSound = useRef(false);
  
    // Counters for the progress text and the damage meter.
    const total = DOMINO_APPS.length;
    const testedCount = Object.keys(tested).length;
    const hackedCount = Object.values(tested).filter((v) => v === "hacked").length;
    const allTested = testedCount === total;
    const hasTriedAny = testedCount > 1; // more than the pre-hacked GameHub
    const score = PW_TASK_MAX_XP.domino; // learning task: no penalties
  
    // tryKey(): runs when the key is tapped or dropped on an app. Reused password -> app falls (bad sound, breach mood). Unique -> stays locked (safe mood).
    function tryKey(app: DominoApp) {
      if (tested[app.id]) return; // already tried this app
      setKeyHeld(false);
      setDragging(false);
      setDragOver(null);
  
      if (app.reused) {
        snd("bad");
        onMood?.("breach");
        setTested((prev) => ({ ...prev, [app.id]: "hacked" }));
        setStatus(localize(locale, `${app.name} opened. ${app.loss}.`, `نجح المفتاح المسروق في فتح ${appName(app)}. ${appLoss(app)}.`));
      } else {
        snd("tick");
        onMood?.("safe");
        setTested((prev) => ({ ...prev, [app.id]: "safe" }));
        setStatus(localize(locale, `${app.name} stayed locked. A unique password blocked the key.`, `لم ينجح المفتاح في فتح ${appName(app)}. منعت كلمة المرور الفريدة ذلك.`));
      }
    }
  
    // When every app has been tested, play the success sound (once).
    useEffect(() => {
      if (allTested && !finishedSound.current) {
        finishedSound.current = true;
        snd("good");
      }
    }, [allTested]);
  
    // Share of apps that fell, in percent, for the red damage meter.
    const meterPct = Math.round((hackedCount / total) * 100);
  
    return (
      <Panel
        title={localize(locale, "THE MASTER KEY", "المفتاح الرئيسي")}
        right={
          <span className="text-[10px] text-[#f6c453]" style={MONO}>
            {isArabic ? `متبقٍ ${total - testedCount} للتجربة` : `${total - testedCount} left to try`}
          </span>
        }
      >
        <div className="space-y-5 p-5 sm:p-6">
          {/* 1. The story, in one line */}
          <div className="text-center">
            <h3 className="mb-1 text-xl font-bold text-white">{localize(locale, "GameHub just got hacked. 😬", "تعرّض GameHub للاختراق للتو. 😬")}</h3>
            <p className="text-sm text-[#b8b5c9]">
              {localize(locale, "The hacker stole your password. Hackers try it everywhere. See what it opens.", "سرق المخترق كلمة مرورك. يجرّب المخترقون كلمات المرور المسروقة في كل مكان. شاهد ما الذي تفتحه.")}
            </p>
          </div>
  
          {/* 2. The stolen key: tap it (or drag it on desktop) */}
          <div className="flex justify-center">
            <button
              type="button"
              draggable
              aria-pressed={keyHeld}
              aria-label={localize(locale, `Stolen password ${LEAKED_KEY}. Select it, then choose an app to try it on.`, `كلمة المرور المسروقة ${LEAKED_KEY}. حدّدها ثم اختر تطبيقًا لتجربتها فيه.`)}
              onClick={() => setKeyHeld((v) => !v)}
              onDragStart={(e) => {
                e.dataTransfer.setData("text/plain", LEAKED_KEY);
                setDragging(true);
                setKeyHeld(true);
              }}
              onDragEnd={() => {
                setDragging(false);
                setDragOver(null);
              }}
              className={`rounded-xl border-2 p-4 text-center transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                keyHeld
                  ? "scale-105 border-white bg-[#3a1018] shadow-[0_0_40px_rgba(251,75,91,0.6)]"
                  : "border-[#fb4b5b] bg-[#2a0d12] shadow-[0_0_30px_rgba(251,75,91,0.3)] hover:scale-105"
              } ${!hasTriedAny && !keyHeld ? "motion-safe:animate-pulse" : ""} ${dragging ? "opacity-60" : ""}`}
            >
              <p className="mb-1 text-[10px] font-bold tracking-widest text-[#f6c453]" style={MONO}>
                🔑 {localize(locale, "STOLEN FROM GAMEHUB", "مسروقة من GAMEHUB")}
              </p>
              <p className="font-mono text-lg font-bold tracking-widest text-white">{LEAKED_KEY}</p>
              <p className="mt-2 text-[10px] text-gray-300" style={MONO}>
                {keyHeld
                  ? localize(locale, "NOW TAP AN APP ↓", "اضغط على تطبيق الآن ↓")
                  : localize(locale, "TAP THE KEY, THEN TAP AN APP", "اضغط على المفتاح، ثم على تطبيق")}
              </p>
            </button>
          </div>
  
          {/* 3. Live status line (also read aloud by screen readers) */}
          <p
            role="status"
            aria-live="polite"
            className="mx-auto max-w-md text-center text-sm font-semibold text-white"
          >
            {status}
          </p>
  
          {/* 4. The damage meter: fills as accounts fall */}
          <div className="mx-auto max-w-md">
            <div className="mb-1 flex justify-between text-[10px] font-bold tracking-widest" style={MONO}>
              <span className="text-[#fb4b5b]">{localize(locale, "HACKER CONTROLS", "المخترق يتحكم")}</span>
              <span className="text-white">
                {hackedCount} / {total} {isArabic ? "حسابات" : "accounts"}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full border border-white/10 bg-black/50">
              <div
                className="h-full bg-gradient-to-r from-[#f6c453] to-[#fb4b5b] transition-all duration-500"
                style={{ width: `${meterPct}%` }}
              />
            </div>
          </div>
  
          {/* 5. The apps */}
          <div className="mx-auto grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-3">
            {DOMINO_APPS.map((app) => {
              const result = tested[app.id];
              const isHacked = result === "hacked";
              const isSafe = result === "safe";
              const isOver = dragOver === app.id;
              const canTry = !result;
  
              return (
                <button
                  key={app.id}
                  type="button"
                  disabled={!canTry}
                  aria-label={
                    result
                      ? `${appName(app)}: ${isHacked ? localize(locale, "hacked", "مخترق") : localize(locale, "stayed locked", "ظل مغلقًا")}`
                        : localize(locale, `Try the stolen password on ${app.name}`, `جرّب كلمة المرور المسروقة على ${appName(app)}`)
                  }
                  onClick={() => {
                    if (keyHeld) tryKey(app);
                    else setStatus(localize(locale, "Tap the stolen key first (the red box), then tap an app.", "اضغط على المفتاح المسروق أولًا (المربع الأحمر)، ثم اضغط على تطبيق."));
                  }}
                  onDragOver={(e) => {
                    if (canTry) {
                      e.preventDefault();
                      setDragOver(app.id);
                    }
                  }}
                  onDragLeave={() => setDragOver(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    tryKey(app);
                  }}
                  className={`relative flex min-h-[132px] flex-col items-center justify-center rounded-xl border-2 p-3 text-center transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    isOver
                      ? "scale-105 border-white bg-white/10"
                      : isHacked
                        ? "border-[#fb4b5b] bg-[#2a0d12]"
                        : isSafe
                          ? "border-[#34D399] bg-[#0c2118]"
                          : keyHeld
                            ? "border-white/60 bg-[#111329] hover:scale-105 hover:border-white"
                            : "border-white/20 bg-[#111329]"
                  } ${isHacked ? "motion-safe:animate-pulse" : ""}`}
                >
                  <span className="mb-1 text-3xl">{isHacked ? "🔓" : isSafe ? "🛡️" : app.icon}</span>
                  <span className="text-sm font-bold text-white">{appName(app)}</span>
  
                  {/* Outcome text: the consequence the player should remember */}
                  <span className="mt-1 min-h-[2.5rem] text-[11px] leading-tight">
                    {isHacked && <span className="font-bold text-[#fb4b5b]">{appLoss(app)}</span>}
                    {isSafe && <span className="font-bold text-[#34D399]">{appLoss(app)}</span>}
                    {!result &&                     <span className="text-gray-400">🔒 {localize(locale, "Locked", "مقفل")}</span>}
                  </span>
  
                  {/* Password chip: matching red chips make the "same password" link visible */}
                  {result && (
                    <span
                      className={`absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border px-2 py-0.5 font-mono text-[9px] ${
                        isHacked
                          ? "border-[#fb4b5b] bg-black text-[#fb4b5b]"
                          : "border-[#34D399] bg-black text-[#34D399]"
                      }`}
                    >
                      {app.password}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
  
          {/* 6. The finale: side-by-side comparison that sticks */}
          {allTested && (
            <div className="mx-auto grid max-w-2xl grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
              <div className="rounded-xl border-2 border-[#fb4b5b] bg-[#2a0d12] p-4 text-center">
                <p className="text-[10px] font-bold tracking-widest text-[#fb4b5b]" style={MONO}>
                  {localize(locale, "ONE PASSWORD EVERYWHERE", "كلمة مرور واحدة في كل مكان")}
                </p>
                <p className="my-1 text-3xl font-black text-white">
                  {isArabic ? `خسرت ${hackedCount} من أصل ${total}` : `${hackedCount} of ${total} lost`}
                </p>
                <p className="text-xs text-gray-300">{localize(locale, "One leak opened almost your whole life.", "فتح تسريب واحد معظم حساباتك.")}</p>
              </div>
              <div className="rounded-xl border-2 border-[#34D399] bg-[#0c2118] p-4 text-center">
                <p className="text-[10px] font-bold tracking-widest text-[#34D399]" style={MONO}>
                  {localize(locale, "A UNIQUE PASSWORD EACH", "كلمة مرور فريدة لكل حساب")}
                </p>
                <p className="my-1 text-3xl font-black text-white">{isArabic ? `خسرت 1 من أصل ${total}` : `1 of ${total} lost`}</p>
                <p className="text-xs text-gray-300">{localize(locale, "Only GameHub falls. Everything else stays locked.", "يسقط GameHub فقط. وتبقى الحسابات الأخرى مقفلة.")}</p>
              </div>
            </div>
          )}
  
          {allTested && (
            <Summary
              title={localize(locale, "Credential Stuffing Simulated", "محاكاة تجربة كلمات المرور المسروقة على الحسابات")}
              score={score}
              max={PW_TASK_MAX_XP.domino}
              lines={[
                isArabic
                  ? `فتحت كلمة مرور واحدة مسرّبة ${hackedCount} من أصل ${total} حساباتك.`
                  : `One leaked password opened ${hackedCount} of your ${total} accounts.`,
                localize(locale, "Hackers do this automatically: they try a leaked password on many apps at once.", "يفعل المخترقون ذلك تلقائيًا: يجرّبون كلمة مرور مسرّبة على عدة تطبيقات في الوقت نفسه."),
                localize(locale, "Your email is the most dangerous to lose, because it can reset every other account.", "فقدان بريدك الإلكتروني أخطر من غيره، لأنه قد يتيح إعادة تعيين كلمات مرور حساباتك الأخرى."),
                localize(locale, "Use a different password for each important account. A password manager remembers them for you.", "استخدم كلمة مرور مختلفة لكل حساب مهم. يتذكرها لك تطبيق إدارة كلمات المرور."),
              ]}
              onDone={() => onComplete(score, 0)}
            />
          )}
        </div>
      </Panel>
    );
  }

/* ======================================================================
   TASK 3: THE POLICY DOCTOR (iPhone settings screen + simulated user)
   Source: NIST SP 800-63B-4 (2025), Sec. 3.1.1.2 (password verifiers)
   and Sec. 3.2.2 (rate limiting).
   8 rules: 4 help (keep: true), 4 backfire (keep: false). Everything starts OFF.
   ====================================================================== */
   // The eight password-policy rules. keep: true = a rule NIST SP 800-63B-4 supports (should be ON); keep: false = a rule that backfires (should stay OFF).
   const RULES = [
    { id: "len", text: "Require at least 15 characters (password-only sign-in)", keep: true, why: "NIST SP 800-63B-4: 15 characters minimum when a password is the only factor (8 when it is one part of multi-factor)." },
    { id: "comp", text: "Require an uppercase, number, and symbol", keep: false, why: "NIST: do not impose composition rules. Users respond in predictable ways, such as P@ssw0rd!." },
    { id: "block", text: "Reject known leaked passwords", keep: true, why: "NIST: check new passwords against a blocklist of commonly used and compromised passwords." },
    { id: "expiry", text: "Force a password change every 30 days", keep: false, why: "NIST: do not force routine changes. Require a change only when there is evidence the password is compromised." },
    { id: "spaces", text: "Allow spaces and passphrases of 64+ characters", keep: true, why: "NIST: accept at least 64 characters, including spaces, so passphrases work." },
    { id: "paste", text: "Block pasting into the password box", keep: false, why: "NIST supports password managers and autofill, which need paste to fill long, unique passwords." },
    { id: "rate", text: "Slow or lock down after repeated wrong guesses", keep: true, why: "NIST Sec. 3.2.2: limit failed attempts so online guessing cannot run forever." },
    { id: "secq", text: "Use security questions or password hints (first pet, birthplace)", keep: false, why: "NIST: do not use knowledge-based questions or visible hints. The answers are often on public profiles." },
  ] as const;
  // XP per correctly set switch: 48 / 8 = 6.
  const POLICY_PTS = PW_TASK_MAX_XP.policy / RULES.length;

  const RULE_TEXT_AR: Record<string, string> = {
    len: "اشترط 15 حرفًا على الأقل (عند تسجيل الدخول بكلمة مرور فقط)",
    comp: "اشترط حرفًا كبيرًا ورقمًا ورمزًا",
    block: "ارفض كلمات المرور المسرّبة المعروفة",
    expiry: "أجبر المستخدم على تغيير كلمة المرور كل 30 يومًا",
    spaces: "اسمح بالمسافات وعبارات المرور التي تتجاوز 64 حرفًا",
    paste: "امنع لصق كلمة المرور في الحقل",
    rate: "أبطئ المحاولات أو أوقفها بعد التخمينات الخاطئة المتكررة",
    secq: "استخدم أسئلة الأمان أو تلميحات كلمات المرور (أول حيوان أليف، مكان الولادة)",
  };
  const RULE_WHY_AR: Record<string, string> = {
    len: "توصي NIST SP 800-63B-4 بحد أدنى 15 حرفًا عندما تكون كلمة المرور عامل التحقق الوحيد (و8 أحرف عندما تكون جزءًا من تحقق متعدد العوامل).",
    comp: "توصي NIST بعدم فرض قواعد لتركيب كلمة المرور. فالناس غالبًا ما يختارون أنماطًا متوقعة مثل P@ssw0rd!.",
    block: "توصي NIST بالتحقق من كلمات المرور الجديدة باستخدام قائمة تحظر الكلمات الشائعة وكلمات المرور المخترقة.",
    expiry: "توصي NIST بعدم فرض التغيير الدوري. اطلب التغيير فقط عند وجود دليل على اختراق كلمة المرور.",
    spaces: "توصي NIST بقبول 64 حرفًا على الأقل، بما فيها المسافات، حتى تعمل عبارات المرور.",
    paste: "تدعم NIST مديري كلمات المرور والتعبئة التلقائية، وهما يحتاجان إلى اللصق لإدخال كلمات مرور طويلة وفريدة.",
    rate: "توصي NIST، في القسم 3.2.2، بتقييد المحاولات الفاشلة حتى لا يستمر التخمين عبر الإنترنت بلا نهاية.",
    secq: "توصي NIST بعدم استخدام أسئلة المعرفة الشخصية أو التلميحات الظاهرة؛ فكثيرًا ما تظهر الإجابات في الملفات الشخصية العامة.",
  };
  
  // PolicyTask (Vault level 3, "policy"): flip the settings of a pretend sign-in policy and watch a simulated user react.
  function PolicyTask({ onComplete, onMood }: TaskCallbacks) {
    const { locale } = useI18n();
    const isArabic = locale === "ar";
    // Every switch starts OFF. The player turns ON only what NIST supports.
    const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(RULES.map((r) => [r.id, false])));
    const [done, setDone] = useState(false);
  
    // FIX: one helper. A missing value counts as OFF, so a closed switch is never "undefined".
    const isOn = (id: string) => on[id] === true;
  
    // wrong = rules whose switch is in the wrong position. Score = 6 XP per correct switch; 1 shield is lost only if 4 or more are wrong.
    const wrong = RULES.filter((r) => isOn(r.id) !== r.keep);
    const score = Math.round((RULES.length - wrong.length) * POLICY_PTS);
    const rulesOn = RULES.filter((r) => isOn(r.id)).length;
  
    /* SIMULATED USER. Picks the most telling story for the rules you have right now. */
    // The simulated user reacts to the FIRST problem found, checked from top to bottom (the if / else if chain below).
    let sim: { typed: string; ok: boolean; note: string };
    if (isOn("comp")) sim = { typed: "P@ssw0rd!", ok: false, note: "Forced symbols pushed the user into a predictable pattern. Attackers try patterns like this first." };
    else if (isOn("expiry")) sim = { typed: "Summer2025!  (was Summer2024!)", ok: false, note: "Forced resets: the user just changed one character. The pattern is easy to guess." };
    else if (isOn("paste")) sim = { typed: "(pastes a manager password... blocked)", ok: false, note: "Paste is blocked, so the user gives up on the password manager and picks something short." };
    else if (isOn("secq")) sim = { typed: "Q: First pet?  A: Biscuit", ok: false, note: "The answer is on the user's public profile. An attacker can answer it too." };
    else if (!isOn("len") || !isOn("block")) sim = { typed: "summer2008", ok: false, note: "Nothing stops a short or commonly used password, so it is among the first guesses an attacker tries." };
    else if (!isOn("spaces")) sim = { typed: "lanternorbitpickle", ok: true, note: "Okay, but without spaces and long passphrases it is harder to type and remember." };
    else if (!isOn("rate")) sim = { typed: "lantern orbit pickle drizzle", ok: true, note: "Strong password, but nothing slows an attacker who keeps guessing online." };
    else sim = { typed: "lantern orbit pickle drizzle", ok: true, note: "Long, unrelated, easy to remember, and guessing is limited. This policy protects the user." };
    const simNoteAr: Record<string, string> = {
      "Forced symbols pushed the user into a predictable pattern. Attackers try patterns like this first.":
        "دفعت الرموز الإلزامية المستخدم إلى نمط متوقع. يجرّب المهاجمون أنماطًا كهذه أولًا.",
      "Forced resets: the user just changed one character. The pattern is easy to guess.":
        "التغيير الإجباري جعل المستخدم يغيّر حرفًا واحدًا فقط. يسهل تخمين هذا النمط.",
      "Paste is blocked, so the user gives up on the password manager and picks something short.":
        "اللصق محظور، لذا يتخلى المستخدم عن مدير كلمات المرور ويختار كلمة قصيرة.",
      "The answer is on the user's public profile. An attacker can answer it too.":
        "الإجابة موجودة في الملف الشخصي العام للمستخدم، ويمكن للمهاجم معرفتها أيضًا.",
      "Nothing stops a short or commonly used password, so it is among the first guesses an attacker tries.":
        "لا شيء يمنع كلمة مرور قصيرة أو شائعة، لذا ستكون من أوائل ما يجرّبه المهاجم.",
      "Okay, but without spaces and long passphrases it is harder to type and remember.":
        "مقبولة، لكن يصعب كتابة عبارة المرور الطويلة وتذكرها من دون مسافات.",
      "Strong password, but nothing slows an attacker who keeps guessing online.":
        "كلمة مرور قوية، لكن لا شيء يبطئ مهاجمًا يواصل التخمين عبر الإنترنت.",
      "Long, unrelated, easy to remember, and guessing is limited. This policy protects the user.":
        "طويلة، وكلماتها غير مترابطة، وسهلة التذكر، ومحاولات التخمين محدودة. هذه السياسة تحمي المستخدم.",
    };
    const simTyped = isArabic && sim.typed === "(pastes a manager password... blocked)"
      ? "(يلصق كلمة مرور من المدير... تم الحظر)"
      : isArabic && sim.typed === "Q: First pet?  A: Biscuit"
        ? "س: أول حيوان أليف؟  ج: Biscuit"
        : sim.typed;
  
    // save(): lock in the settings, set the mood (safe / calm / breach) and play a sound.
    function save() {
      setDone(true);
      onMood?.(wrong.length === 0 ? "safe" : wrong.length >= 3 ? "breach" : "calm");
      snd(wrong.length === 0 ? "good" : "bad");
    }
  
    if (done) {
      return (
        <Summary
          title={isArabic
            ? wrong.length === 0 ? "سياسة مثالية" : "تم ضبط السياسة"
            : wrong.length === 0 ? "Policy Perfect" : "Policy Set"}
          score={score}
          max={PW_TASK_MAX_XP.policy}
          lines={
            wrong.length === 0
              ? [localize(locale, "Your policy follows NIST SP 800-63B-4: length, a blocklist, long passphrases and limited guessing. No forced symbols, no routine resets, no security questions.", "تتبع سياستك توصيات NIST SP 800-63B-4: الطول، وحظر الكلمات الشائعة، وعبارات المرور الطويلة، والحد من التخمين. لا رموز إلزامية، ولا تغيير دوري إجباري، ولا أسئلة أمان.")]
              : wrong.slice(0, 3).map((r) =>
                  isArabic
                    ? `${r.keep ? "ينبغي التفعيل" : "ينبغي الإيقاف"}: ${RULE_TEXT_AR[r.id]}. ${RULE_WHY_AR[r.id]}`
                    : `${r.keep ? "Should be ON" : "Should be OFF"}: ${r.text}. ${r.why}`,
                )
          }
          onDone={() => onComplete(score, wrong.length >= 4 ? 1 : 0)}
        />
      );
    }
  
    return (
      <Panel title={localize(locale, "POLICY DOCTOR", "طبيب السياسات")} right={<span className="text-[10px] text-[#f6c453]" style={MONO}>{isArabic ? `${rulesOn} من أصل ${RULES.length} قواعد مفعّلة` : `${rulesOn} of ${RULES.length} rules ON`}</span>}>
        <div className="space-y-4 p-4">
          <div className="mx-auto max-w-md text-center">
            <h3 className="text-lg font-bold text-white">{localize(locale, "Write the sign-up rules.", "اكتب قواعد إنشاء الحساب.")}</h3>
            <p className="mt-1 text-sm text-[#b8b5c9]">
              {localize(locale, "Switch ON the rules that protect people. Leave OFF the ones that backfire. Watch the simulated user below react.", "فعّل القواعد التي تحمي المستخدمين، واترك القواعد التي تأتي بنتائج عكسية معطّلة. راقب تفاعل المستخدم الافتراضي أدناه.")}
            </p>
          </div>
  
          <div className="mx-auto w-full max-w-md overflow-hidden rounded-[28px] border-[6px] border-[#141418] bg-black shadow-xl">
            <div className="flex items-center justify-between px-5 pt-2 text-[11px] font-semibold text-white"><span>12:41</span><span>5G 🔋</span></div>
            <div className="mt-2 px-3 pb-4">
              <p className="px-3 pb-1.5 pt-3 text-[11px] uppercase tracking-wide text-[#8e8e93]">{localize(locale, "TixDrop sign-up requirements", "متطلبات إنشاء حساب TixDrop")}</p>
              <ul className="divide-y divide-white/10 overflow-hidden rounded-xl bg-[#1c1c1e]">
                {RULES.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="text-[14px] leading-snug text-white">{isArabic ? RULE_TEXT_AR[r.id] : r.text}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isOn(r.id)}
                      aria-label={isArabic ? RULE_TEXT_AR[r.id] : r.text}
                      onClick={() => { setOn((o) => ({ ...o, [r.id]: !(o[r.id] === true) })); snd("tick"); }}
                      className="relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      style={{ background: isOn(r.id) ? "#30d158" : "#39393d" }}
                    >
                      <span className="absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-all duration-200" style={{ left: isOn(r.id) ? 22 : 2 }} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
  
          <div className="mx-auto max-w-md rounded-xl border p-4" style={{ borderColor: sim.ok ? "#34D399" : "#fb4b5b", background: sim.ok ? "rgba(52,211,153,.06)" : "rgba(251,75,91,.06)" }} aria-live="polite">
            <p className="text-[10px] tracking-[0.25em] text-[#77748c]" style={MONO}>{localize(locale, "SIMULATED USER", "مستخدم افتراضي")}</p>
            <p className="mt-2 flex items-center gap-3">
              <span className="text-3xl" aria-hidden="true">{sim.ok ? "😎" : "😨"}</span>
              <span className="break-all text-sm text-[#f5f3ff]" style={MONO}>{localize(locale, "types:", "يكتب:")} {simTyped}</span>
              <span className="text-2xl" aria-hidden="true">{sim.ok ? "🛡️" : "💀"}</span>
            </p>
            <p className="mt-2 text-sm" style={{ color: sim.ok ? "#4ade80" : "#fb4b5b" }}>{isArabic ? simNoteAr[sim.note] : sim.note}</p>
          </div>
  
          <div className="flex justify-center"><Btn onClick={save}>{localize(locale, "Save Settings", "حفظ الإعدادات")}</Btn></div>
        </div>
      </Panel>
    );
  }

/* ======================================================================
   TASK 4: THE PROMPT STORM (swipe lock screen)
   🆕 V2: blurred lock-screen wallpaper, drag the notification LEFT (deny) or RIGHT (approve).
   Deny / Approve buttons are also provided (keyboard + screen-reader access).
   Each alert has `mine`: true if the player really started it. 5 seconds per alert; timeout = mistake.
   Phone vibrates and buzzes on each new alert where supported.
   ====================================================================== */
// Six sign-in alerts. mine: true = the player really started it (approve); false = an attack (deny).
const ALERTS = [
  { title: "SnapGram: Approve sign-in?", titleAr: "SnapGram: الموافقة على تسجيل الدخول؟", body: "Samsung Galaxy, Lagos. You are not in Lagos.", bodyAr: "Samsung Galaxy، لاغوس. وأنت لست في لاغوس.", mine: false },
  { title: "SnapGram: Approve sign-in?", titleAr: "SnapGram: الموافقة على تسجيل الدخول؟", body: "Your phone, just now. You tapped 'Log in' a second ago.", bodyAr: "هاتفك الآن. نقرتَ «تسجيل الدخول» قبل ثانية.", mine: true },
  { title: "Text: SnapGram Support", titleAr: "رسالة: دعم SnapGram", body: "We need to verify you. Reply with the 6-digit code we just sent.", bodyAr: "علينا التحقق منك. ردّ بالرمز المكوّن من 6 أرقام الذي أرسلناه للتو.", mine: false },
  { title: "Discord: Approve sign-in?", titleAr: "Discord: الموافقة على تسجيل الدخول؟", body: "Windows PC, another country. 3rd request in a row.", bodyAr: "حاسوب Windows، دولة أخرى. الطلب الثالث على التوالي.", mine: false },
  { title: "DM from 'Jay'", titleAr: "رسالة مباشرة من «Jay»", body: "omg my phone died, send me the code you just got!", bodyAr: "هاتفي مات! أرسل لي الرمز الذي وصل إليك للتو!", mine: false },
  { title: "TixDrop: Approve sign-in?", titleAr: "TixDrop: الموافقة على تسجيل الدخول؟", body: "Your laptop, just now. You opened the ticket queue.", bodyAr: "حاسوبك المحمول الآن. فتحتَ صفحة التذاكر.", mine: true },
];
// Time allowed per alert: 10 000 ms = 10 seconds.
const ALERT_MS = 10000;

// PromptsTask (Vault level 4, "prompts"): a lock screen shows sign-in alerts. Swipe right to approve, left to deny (buttons work too).
function PromptsTask({ onComplete, onMood }: TaskCallbacks) {
  const { locale } = useI18n();
  const isArabic = locale === "ar";
  const [i, setI] = useState(0);
  const [wrong, setWrong] = useState(0);
  // milliseconds left for the current alert
  const [left, setLeft] = useState(ALERT_MS);
  const [dx, setDx] = useState(0); // current drag offset in px
  const [dragging, setDragging] = useState(false);
  const [note, setNote] = useState("");
  const startX = useRef<number | null>(null);
  // All alerts handled?
  const finished = i >= ALERTS.length;

  /* each new alert: buzz, vibrate, reset the timer */
  useEffect(() => {
    if (finished) return;
    const restart = setTimeout(() => setLeft(ALERT_MS));
    setDx(0);
    snd("buzz");
    try { navigator.vibrate?.([200, 80, 200]); } catch {}
    return () => clearTimeout(restart);
  }, [i, finished]);

  /* countdown in 100 ms steps */
  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => setLeft((l) => Math.max(0, l - 100)), 100);
    return () => window.clearInterval(id);
  }, [i, finished]);

  /* out of time = the player froze = a mistake */
  useEffect(() => {
    if (!finished && left === 0) decide(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  /* approve: true = swipe right, false = swipe left, null = timeout */
  function decide(approve: boolean | null) {
    if (finished) return;
    const a = ALERTS[i];
    const right = approve !== null && approve === a.mine;
    if (right) {
      snd("good");
      onMood?.("safe");
      setNote(a.mine
        ? localize(locale, "Correct: you started that sign-in.", "صحيح: أنت من بدأ تسجيل الدخول.")
        : localize(locale, "Denied. You didn't start that, so someone probably has your password.", "رفضته. لم تبدأ هذا الطلب، لذا قد يعرف شخص ما كلمة مرورك."));
    } else {
      snd("bad");
      onMood?.("breach");
      setWrong((w) => w + 1);
      setNote(approve === null
        ? localize(locale, "Too slow! Ask yourself: did I just try to sign in?", "تأخرت! اسأل نفسك: هل حاولت تسجيل الدخول للتو؟")
        : a.mine
          ? localize(locale, "That one was really you. Approve only what you started.", "كان هذا طلبك فعلًا. وافق فقط على الطلبات التي بدأتَها.")
          : localize(locale, "Never approve a prompt you didn't start, or hand a code to 'support' or a friend's DM.", "لا توافق أبدًا على طلب لم تبدأه، ولا تعطِ رمزًا إلى «الدعم» أو في رسالة مباشرة من صديق."));
    }
    setLeft(ALERT_MS);
    setI((n) => n + 1);
  }

  /* pointer-based swipe: no extra library needed */
  function down(e: React.PointerEvent<HTMLDivElement>) {
    startX.current = e.clientX;
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    if (startX.current !== null) setDx(e.clientX - startX.current);
  }
  function up() {
    const d = dx;
    startX.current = null;
    setDragging(false);
    setDx(0);
    if (d > 90) decide(true);
    else if (d < -90) decide(false);
  }

  if (finished) {
    // Score = 60 XP x (alerts handled correctly / 6). At most 2 shields are lost.
    const xp = Math.round(PW_TASK_MAX_XP.prompts * ((ALERTS.length - wrong) / ALERTS.length));
    return (
      <Summary
        title={isArabic ? wrong === 0 ? "بلا أخطاء" : "نجوت من العاصفة" : wrong === 0 ? "Flawless" : "Storm Survived"}
        score={xp}
        max={PW_TASK_MAX_XP.prompts}
        lines={[
          isArabic
            ? `تعاملت مع ${ALERTS.length - wrong} من أصل ${ALERTS.length} تنبيهات بشكل صحيح.`
            : `${ALERTS.length - wrong} of ${ALERTS.length} handled correctly.`,
          localize(locale, "Only approve sign-ins YOU started, and never read a code to 'support' or a DM.", "وافق فقط على تسجيلات الدخول التي بدأتَها بنفسك، ولا تخبر «الدعم» أو أي رسالة مباشرة برمز."),
        ]}
        onDone={() => onComplete(xp, Math.min(wrong, 2))}
      />
    );
  }

  const a = ALERTS[i];
  const urgent = left < 2000;

  return (
    <div className={`relative overflow-hidden rounded-2xl border-4 transition-colors ${urgent ? "pw-pulse border-[#fb4b5b]" : "border-white/20"}`}>
      {/* blurred "locked phone" wallpaper */}
      <div aria-hidden="true" className="absolute inset-0" style={{ background: "radial-gradient(circle at 30% 20%, #4c1d95, transparent 55%), radial-gradient(circle at 80% 80%, #064e3b, transparent 55%), #0b0d1c", filter: "blur(14px)", opacity: 0.85 }} />
      <div className="relative z-10 space-y-4 p-5">
        <div className="flex items-center justify-between text-[10px] font-bold tracking-[0.2em]" style={MONO}>
          <span className="text-[#f6c453]">{isArabic ? `شاشة القفل &gt; ${i + 1} / ${ALERTS.length}` : `LOCK SCREEN &gt; ${i + 1} / ${ALERTS.length}`}</span>
          <span className="text-4xl font-black" style={{ color: urgent ? "#fb4b5b" : "#fff" }}>{Math.ceil(left / 1000)}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
          <div className="h-full rounded-full" style={{ width: `${(left / ALERT_MS) * 100}%`, background: urgent ? "#fb4b5b" : "#f6c453", transition: "width .1s linear" }} />
        </div>

        <div className="relative flex h-44 items-center justify-center">
          <span className="absolute start-1 text-xs text-[#fb4b5b]" style={MONO}>&larr; {localize(locale, "DENY", "ارفض")}</span>
          <span className="absolute end-1 text-xs text-[#4ade80]" style={MONO}>{localize(locale, "APPROVE", "وافق")} &rarr;</span>
          <div
            key={i}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            className="w-[76%] cursor-grab touch-none select-none rounded-2xl border bg-white/10 p-4 text-left shadow-2xl backdrop-blur-md"
            style={{
              transform: `translateX(${dx}px) rotate(${dx / 15}deg)`,
              transition: dragging ? "none" : "transform .2s",
              borderColor: dx > 40 ? "#4ade80" : dx < -40 ? "#fb4b5b" : "rgba(255,255,255,.2)",
            }}
          >
            <p className="text-sm font-bold text-white">{isArabic ? a.titleAr : a.title}</p>
            <p className="mt-1 text-sm text-white/80">{isArabic ? a.bodyAr : a.body}</p>
          </div>
        </div>

        <div className="flex justify-center gap-3">
          <button type="button" onClick={() => decide(false)} className="rounded-xl border-2 border-[#fb4b5b] bg-[#fb4b5b]/20 px-8 py-3 text-sm font-bold text-[#fb4b5b] active:scale-95">{localize(locale, "Deny", "رفض")}</button>
          <button type="button" onClick={() => decide(true)} className="rounded-xl border-2 border-[#4ade80] bg-[#4ade80]/20 px-8 py-3 text-sm font-bold text-[#4ade80] active:scale-95">{localize(locale, "Approve", "موافقة")}</button>
        </div>
        <p className="min-h-[20px] text-center text-sm text-white" aria-live="polite">{note}</p>
      </div>
    </div>
  );
}

/* ======================================================================
   TASK 5: THE SIEGE (boss fight)
   Four attack waves, three defenses each. Phantom fires a laser at your vault.
   Right defense = a shield stops the laser. Wrong = direct hit, Vault Integrity -30%.
   Each wave is worth 12 XP (4 waves = 48 XP = PW_TASK_MAX_XP.siege).
   ====================================================================== */
/* ======================================================================
   TASK 5: THE THREAT SORT (Drag & Drop Triage)
   All messages are on screen. Drag them to the correct bin (or tap Safe / Suspicious).
   Wrong drops bounce back and cost integrity.
   ====================================================================== */
// One message to sort: text, its real type ("safe" or "trap") and the explanation.
interface ThreatItem {
  id: number;
  text: string;
  textAr: string;
  type: "safe" | "trap";
  why: string;
  whyAr: string;
}

// The six messages to sort into the SAFE or SUSPICIOUS bin.
const THREAT_ITEMS: ThreatItem[] = [
  { id: 1, text: "Text: 'Your code is 483921.' You did not ask for a code.", textAr: "رسالة: «رمزك هو 483921». لم تطلب أي رمز.", type: "trap", why: "Someone is trying to sign in or reset your account. Don't share it, and change your password.", whyAr: "شخص ما يحاول تسجيل الدخول أو إعادة تعيين حسابك. لا تشاركه، وغيّر كلمة المرور." },
  { id: 2, text: "Jay: 'Bro FREE NITRO for 3 months, claim it fast!'", textAr: "Jay: «نيترو مجاني لمدة 3 أشهر! اطلبه بسرعة!»", type: "trap", why: "Classic gamer scam. His account is hacked.", whyAr: "احتيال كلاسيكي للاعبين. حسابه مخترق." },
  { id: 3, text: "Mom: 'Can you pick up milk on the way home?'", textAr: "أمي: «هل تجلب الحليب في طريق العودة إلى المنزل؟»", type: "safe", why: "Normal text from a known contact. No links.", whyAr: "رسالة عادية من جهة اتصال معروفة. ولا روابط." },
  { id: 4, text: "TixDrop: 'Your order is blocked. Verify at tixdr0p-help.com.'", textAr: "TixDrop: «طلبك موقوف. تحقق عبر tixdr0p-help.com»", type: "trap", why: "Look-alike domain (tixdr0p). They want your password.", whyAr: "نطاق يشبه الحقيقي (tixdr0p). يريدون كلمة مرورك." },
  { id: 5, text: "Code 849201 arrives right after you tap 'Send code' on the school portal.", textAr: "وصل الرمز 849201 مباشرة بعد نقرك «إرسال الرمز» في بوابة المدرسة.", type: "safe", why: "You asked for this code. Just don't share it.", whyAr: "طلبت هذا الرمز بنفسك. فلا تشاركه فقط." },
  { id: 6, text: "Principal: 'Reminder, school is closed Monday.'", textAr: "المدير: «تذكير: المدرسة مغلقة يوم الاثنين»", type: "safe", why: "Standard announcement. No links or requests.", whyAr: "إعلان عادي. لا روابط ولا طلبات." },
];

// SiegeTask (Vault level 5, "siege"): sort each message into the right bin by dragging it or tapping Safe / Suspicious.
// A wrong choice bounces back and costs 20% integrity.
function SiegeTask({ onComplete, onMood }: TaskCallbacks) {
  const { locale } = useI18n();
  const isArabic = locale === "ar";
  const [pool, setPool] = useState<ThreatItem[]>([...THREAT_ITEMS]);
  const [safeBin, setSafeBin] = useState<ThreatItem[]>([]);
  const [trapBin, setTrapBin] = useState<ThreatItem[]>([]);
  
  const [integrity, setIntegrity] = useState(100);
  const [wrong, setWrong] = useState(0);
  const [errorId, setErrorId] = useState<number | null>(null); // Tracks which card was sorted wrong
  // A ref (no re-render) so onComplete is called only once, even if the parent re-renders.
  const awarded = useRef(false);

  // Integrity bar colour: green above 60, amber above 30, red below.
  const meterColor = integrity > 60 ? "#34D399" : integrity > 30 ? "#f6c453" : "#fb4b5b";

  // Check for win condition
  useEffect(() => {
    // All messages sorted -> finish. STUDY NOTE: unlike the other tasks this calls onComplete straight from an effect (no Summary card).
    // The `awarded` ref makes sure XP is given only once, even if the parent passes a new onComplete function on every render.
    if (pool.length === 0 && !awarded.current) {
      awarded.current = true;
      snd("good");
      onMood?.("safe");
      // XP calculation: base XP minus 15 for every mistake
      const xp = Math.max(10, PW_TASK_MAX_XP.siege - (wrong * 15));
      onComplete(xp, Math.min(wrong, 2));
    }
  }, [pool, wrong, onComplete, onMood]);

  // Drag starts: store the card id in the drag data.
  function handleDragStart(e: React.DragEvent, id: number) {
    e.dataTransfer.setData("text/plain", id.toString());
  }

  // sortItem: used by both drag-and-drop and the tap buttons.
  // Correct -> the card moves into that bin; wrong -> bounce back, mood breach, integrity -20%, red flash for 0.6 s.
  function sortItem(id: number, zone: "safe" | "trap") {
    const item = pool.find(i => i.id === id);
    if (!item) return; // Already sorted

    if (item.type === zone) {
      // CORRECT
      snd("good");
      setPool(p => p.filter(i => i.id !== id));
      if (zone === "safe") setSafeBin(prev => [...prev, item]);
      else setTrapBin(prev => [...prev, item]);
    } else {
      // WRONG
      snd("bad");
      onMood?.("breach");
      setWrong(w => w + 1);
      setIntegrity(v => Math.max(0, v - 20));
      setErrorId(id);
      // Flash red for 600ms then reset
      setTimeout(() => setErrorId(null), 600);
    }
  }

  // Drop on a bin (desktop drag and drop): read the card id and sort it.
  function handleDrop(e: React.DragEvent, zone: "safe" | "trap") {
    e.preventDefault();
    const idStr = e.dataTransfer.getData("text/plain");
    if (!idStr) return;
    const id = parseInt(idStr);
    if (Number.isNaN(id)) return;
    sortItem(id, zone);
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault(); // Required to allow dropping
  }

  return (
    <Panel title={localize(locale, "INCOMING THREAT SCANNER", "ماسح التهديدات الواردة")}>
      <div className="space-y-5 p-5 flex flex-col h-[600px]">
        
        {/* Header & Meter */}
        <div className="space-y-2 shrink-0">
          <div className="flex justify-between text-[10px] font-bold tracking-[0.2em] text-[#b8b5c9]" style={MONO}>
            <span>{isArabic ? `التهديدات المتبقية: ${pool.length}` : `REMAINING THREATS: ${pool.length}`}</span>
            <span style={{ color: meterColor }}>{isArabic ? `سلامة النظام: ${integrity}%` : `SYSTEM INTEGRITY: ${integrity}%`}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${integrity}%`, background: meterColor, boxShadow: `0 0 10px ${meterColor}` }} />
          </div>
        </div>

        {/* THE POOL (Unsorted Messages) */}
        <div 
          className="flex-1 overflow-y-auto min-h-0 rounded-xl border border-white/10 bg-black/40 p-4"
          onDragOver={handleDragOver}
        >
          <p className="text-[10px] text-[#4cc9ff] uppercase tracking-widest mb-3 sticky top-0 bg-black/80 py-1" style={MONO}>
            {localize(locale, "Unclassified Messages (Drag to sort, or tap a button)", "رسائل غير مصنّفة (اسحبها لترتيبها أو اضغط زرًا)")}
          </p>
          
          <div className="flex flex-wrap gap-3 justify-center">
            {pool.map((item) => {
              const hasError = errorId === item.id;
              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, item.id)}
                  className={`w-full max-w-sm rounded-xl border-2 p-4 cursor-grab active:cursor-grabbing transition-all duration-200 shadow-lg ${
                    hasError 
                      ? "border-[#fb4b5b] bg-[#fb4b5b]/20 pw-shake" 
                      : "border-[#4cc9ff]/40 bg-[#181a38] hover:border-[#4cc9ff] hover:scale-[1.02]"
                  }`}
                  style={!hasError ? { boxShadow: "0 0 15px rgba(76,201,255,0.1)" } : {}}
                >
                  <p title={isArabic ? item.whyAr : item.why} className="text-sm text-[#f5f3ff] font-medium text-center">&quot;{isArabic ? item.textAr : item.text}&quot;</p>
                  {/* Tap buttons: drag and drop does not work on most phones, so every card can also be sorted by tapping. */}
                  <div className="mt-3 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => sortItem(item.id, "safe")}
                      className="rounded-lg border border-[#34D399] bg-[#34D399]/10 px-3 py-2 text-xs font-semibold text-[#34D399] active:scale-95"
                    >
                      {localize(locale, "Safe", "آمن")}
                    </button>
                    <button
                      type="button"
                      onClick={() => sortItem(item.id, "trap")}
                      className="rounded-lg border border-[#fb4b5b] bg-[#fb4b5b]/10 px-3 py-2 text-xs font-semibold text-[#fb4b5b] active:scale-95"
                    >
                      {localize(locale, "Suspicious", "مريب")}
                    </button>
                  </div>
                </div>
              );
            })}
            {pool.length === 0 && (
              <p className="text-[#34D399] font-bold animate-pulse text-lg mt-10">
                {localize(locale, "All threats sorted. System secured.", "تم ترتيب جميع التهديدات. النظام آمن.")}
              </p>
            )}
          </div>
        </div>

        {/* THE BINS (Drop Zones) */}
        <div className="grid grid-cols-2 gap-4 shrink-0 h-56">
          
          {/* SAFE BIN */}
          <div
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, "safe")}
            className="rounded-xl border-2 border-[#34D399]/50 bg-[#34D399]/5 p-3 flex flex-col overflow-hidden transition-colors hover:bg-[#34D399]/10"
          >
            <div className="flex items-center gap-2 border-b border-[#34D399]/30 pb-2 mb-2 shrink-0">
              <span className="text-xl">🛡️</span>
              <span className="text-xs font-bold text-[#34D399] tracking-widest" style={MONO}>{localize(locale, "SAFE", "آمن")}</span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pe-1">
              {safeBin.map((item) => (
                <div key={item.id} className="text-xs bg-[#34D399]/20 border border-[#34D399]/40 text-[#f5f3ff] p-2 rounded pw-in">
                  {isArabic ? item.textAr : item.text}
                </div>
              ))}
            </div>
          </div>

          {/* SUSPICIOUS BIN */}
          <div
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, "trap")}
            className="rounded-xl border-2 border-[#fb4b5b]/50 bg-[#fb4b5b]/5 p-3 flex flex-col overflow-hidden transition-colors hover:bg-[#fb4b5b]/10"
          >
            <div className="flex items-center gap-2 border-b border-[#fb4b5b]/30 pb-2 mb-2 shrink-0">
              <span className="text-xl">⚠️</span>
              <span className="text-xs font-bold text-[#fb4b5b] tracking-widest" style={MONO}>{localize(locale, "SUSPICIOUS", "مريب")}</span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pe-1">
              {trapBin.map((item) => (
                <div key={item.id} className="text-xs bg-[#fb4b5b]/20 border border-[#fb4b5b]/40 text-[#f5f3ff] p-2 rounded pw-in">
                  {isArabic ? item.textAr : item.text}
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </Panel>
  );
}

/* ======================================================================
   ENTRY POINT: MissionPlayer renders <PWTask task=... />
   ====================================================================== */
export default function PWTask({ task, onComplete, onMood }: { task: PWTaskId } & TaskCallbacks) {
  const { locale } = useI18n();
  const [ready, setReady] = useState(false);
  // ROUTER: the one component MissionPlayer renders. It gets the task id from the level files (last argument of pw/ph/se/ai).
  // It shows the practice round first (TaskBrief, content in lib/mission/briefs.ts). When the player clicks Start, `ready`
  // becomes true and the real mini-game replaces it.
  const brief = localizeMissionContent("vault", TASK_BRIEFS[task], locale);
  if (!ready && brief) {
    return <TaskBrief brief={brief} onStart={() => setReady(true)} />;
  }
  const p = { onComplete, onMood };
  return (
    <div className="pw-root w-full">
      <style>{PW_CSS}</style>
      {task === "guess" && <ProfileGuess {...p} />}
      {task === "domino" && <DominoTask {...p} />}
      {task === "policy" && <PolicyTask {...p} />}
      {task === "prompts" && <PromptsTask {...p} />}
      {task === "siege" && <SiegeTask {...p} />}
    </div>
  );
}

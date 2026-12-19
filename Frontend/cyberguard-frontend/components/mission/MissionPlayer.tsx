// components/mission/MissionPlayer.tsx

"use client"; // Next.js: this file runs in the BROWSER (needed for useState, useEffect, audio, clicks, etc.)

/*
  components/mission/MissionPlayer.tsx   (V2 "HEIST" EDITION)
  ====================================
  Main container for the game. It handles state (XP, shields, beat index),
  renders the background, the AI companion, and the current beat's UI.

  KEY VOCABULARY (read this first!)
    - "Mission": one full level/module of the game (e.g. the phishing module).
    - "Beat":    ONE step inside a mission. A mission is just an array of beats.
    - "XP":      points the player earns.
    - "Shields": the player's lives. Every mistake removes one (3 total).
    - "Companion": the animated character that reacts to what the player does.

  FILE MAP
    1. Constants       : API url, XP values, shield count
    2. Scene mapping   : which backdrop/music each beat uses
    3. CSS             : animations used by the game
    4. getFeedback()   : asks the backend AI to comment on a player's choice
    5. Small tasks     : PrimaryButton, InvestigateTask (+ V2 Doxx / Script / Voice components)
    6. BeatView        : the UI for ONE beat (companion + dialogue + task)
    7. MissionPlayer   : the main component that owns all the state
*/

/*
  HOW THE WHOLE FILE WORKS (plain-English summary added as a guide)
  -----------------------------------------------------------------
  1. A "mission" is a list of "beats". MissionPlayer keeps a number called `index`
     that says which beat the player is on right now.
  2. MissionPlayer draws the page frame (header, background, scene, security bar)
     and hands the current beat to BeatView.
  3. BeatView draws that one beat: the talking companion, the dialogue text, and
     the right kind of task for that beat's type (decision, investigate, etc.).
  4. When the player does something, BeatView calls the "on..." functions it was
     given (onAward, onResult, onNext...). Those functions live in MissionPlayer
     and change the state (XP, shields, index), which redraws the screen.
*/

// React tools: useState = remember a value, useEffect = run code when something changes,
// useRef = remember a value WITHOUT redrawing the screen when it changes.
import { useEffect, useRef, useState } from "react";
// TypeScript types only (they disappear when the app is built; they just help catch mistakes).
import type { CSSProperties, ReactNode } from "react";
// Gives the logged-in user's info (email, token).
import { useAuth } from "@/context/AuthContext";
// Browser text-to-speech: read a line aloud / stop reading.
import { speak, stopSpeaking } from "@/lib/speech";
// Shapes of the game data (what a Beat, Choice, Mission and Mood look like).
import type { Beat, Choice, Mission, Mood } from "@/lib/mission/types";
// Sound helpers: unlock audio, play sound effects, start/stop background music.
import { ensureAudio, sfx, startMusic, stopMusic } from "@/lib/mission/audio";
import type { SceneKey, SfxKind } from "@/lib/mission/audio";

// Game UI Components (each one is a separate file that draws one kind of task)
// DialogueBox = the typing speech bubble. DecisionPanel = multiple-choice answers.
// XpRewardModal = the "level complete" reward popup.
import DialogueBox from "@/components/game/DialogueBox";
import DecisionPanel from "@/components/game/DecisionPanel";
import type { DecisionFeedback } from "@/components/game/DecisionPanel";
import XpRewardModal from "@/components/game/XpRewardModal";
import { useRouter } from "next/navigation";

// TACKLEBOX COMPONENT (inline definition for phish-scale beat)
// WHAT: three clickable cards (relevance, sender, urgency). Clicking a card opens its
//       explanation. Used for the "phish-scale" beat type. `onNext` moves to the next beat.
function TackleBox({ onNext }: { onNext: () => void }) {
  const { t } = useI18n(); // t("key") returns the text in the current language (English or Arabic)
  const [openCard, setOpenCard] = useState<number | null>(null); // which card is open (null = none)
  // The three cards: a title and a help text each, both translated.
  const cards = [
    { title: t("mission.relevance"), desc: t("mission.relevanceHelp") },
    { title: t("mission.sender"), desc: t("mission.senderHelp") },
    { title: t("mission.urgency"), desc: t("mission.urgencyHelp") },
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {/* Draw one button per card. Clicking it opens it, clicking it again closes it. */}
        {cards.map((c, i) => (
          <button
            key={i}
            onClick={() => setOpenCard(openCard === i ? null : i)}
            className="rounded-xl border border-cyan-500/30 bg-[#16182c] p-4 text-start transition hover:border-cyan-400"
          >
            <p className="text-xs font-bold text-cyan-300" style={{ fontFamily: "var(--font-mono), monospace" }}>{c.title}</p>
            {/* If this card is open show its help text, otherwise show "inspect this clue" */}
            <p className="mt-2 text-xs text-slate-300">{openCard === i ? c.desc : t("mission.inspectClue")}</p>
          </button>
        ))}
      </div>
      {/* Continue button: goes to the next beat */}
      <button
        onClick={onNext}
        className="w-full rounded-xl bg-cyan-500 py-3 text-sm font-bold text-black transition hover:bg-cyan-400"
      >
        {t("mission.continueMission")}
      </button>
    </div>
  );
}


// Visual & Companion Components
// IntroScene = generic opening animation. scenes = backdrops, stages, wave decoration and CSS.
// CompanionSkeleton = the animated character that reacts to the player's mood.
import IntroScene from "./IntroScene";
import { MOODS, SCENE_CSS, SceneBackdrop, SceneStage, Waves } from "./scenes";
import type { AppState, StageKey, VirusState } from "./scenes";
import type { InboxState } from "./Phished/Phishedscenes";
import CompanionSkeleton from "./CompanionSkeleton";

import Link from "next/link";
// saveCompletion = save a finished level to the server. startAttempt = tell the server a level was started.
import { saveCompletion, startAttempt } from "@/lib/progress";

// ───────────── EDIT 1 · IMPORTS ─────────────
// Module 3 (social engineering, called "Whisper" in code): its task, intro, scenes and checkpoints.
import SETask, { SE_TASK_MAX_XP } from "@/components/game/SETasks";
import WhisperIntro from "@/components/mission/intros/ManipulatedIntro";
import {
  WhisperBackdrop,
  WhisperStage,
  whisperSceneFor,
  WHISPER_CSS,
} from "./manipulatedScenes";
import { WHISPER_CHECKPOINTS } from "@/lib/mission/Manipulated";

// Module 4 (safe AI use, called "Oracle" in code): its intro, scenes, task and checkpoints.
import OracleIntro from "@/components/mission/intros/OverSharedIntro";
import {
  OracleBackdrop,
  OracleStage,
  oracleSceneFor,
  ORACLE_CSS,
} from "./safeAI/OracleScene";
import { ORACLE_CHECKPOINTS } from "@/lib/mission/OverShared";

// Module 1 (passwords, called "Vault" in code): its tasks, intro, scenes and checkpoints.
import OracleTask, { AI_TASK_MAX_XP } from "@/components/game/OracleTasks";
import PWTask, { PW_TASK_MAX_XP } from "@/components/game/PWTasks";
import VaultIntro from "@/components/mission/intros/LockedOutIntro";
import {
  VaultBackdrop,
  VaultStage,
  vaultSceneFor,
  VAULT_CSS,
} from "./passwords/vaultScenes";
import { VAULT_CHECKPOINTS } from "@/lib/mission/LockedOut";

// Module 2 (phishing, called "Mirage" in code): its task, intro, scenes and checkpoints.
import PHTask, { PH_TASK_MAX_XP } from "@/components/game/PHTasks";
import MirageIntro from "@/components/mission/intros/PhishIntro";
import {
  MirageBackdrop,
  MirageStage,
  mirageSceneFor,
  MIRAGE_CSS,
} from "./Phished/Phishedscenes";
import { MIRAGE_CHECKPOINTS } from "@/lib/mission/Phished";
import { API_BASE_URL } from "@/lib/api"; // the backend's web address
import LanguageSwitcher from "@/components/layout/LanguageSwitcher"; // the English/Arabic button
import { useI18n, type TranslationKey } from "@/lib/i18n"; // translation helper (t) and current language (locale)

/* ======================================================================
   1. CONSTANTS
   ====================================================================== */
// Short name for the backend address, used when calling the server.
const API = API_BASE_URL;

// XP awarded for each kind of action
const XP = {
  clue: 5, // opening one clue card
  correctChoice: 20, // a correct multiple-choice answer
  passphrase: 30, // finishing the passphrase task
  otp: 30, // finishing the one-time-code task
  redFlag: 8, // spotting a red flag (used in the award sound check)
  liveInspector: 50, // final exam (defined here; the exam actually awards score/2)
};

const MAX_SHIELDS = 3; // player starts with 3 shields, each mistake removes one

// ───────────── EDIT 2 · CONSTANTS ─────────────
// For each module number, the list of "checkpoint" beat ids. If the player loses all
// shields in one of these modules, they can retry from the last checkpoint they passed.
// (Modules not listed here have no checkpoints and no "defeat" screen.)
const HARD_MODULES: Record<number, string[]> = {
  1: VAULT_CHECKPOINTS,
  2: MIRAGE_CHECKPOINTS,
  3: WHISPER_CHECKPOINTS,
  4: ORACLE_CHECKPOINTS,
};

// Helper type: pick one specific beat type, e.g. BeatOf<"decision">
type BeatOf<T extends Beat["type"]> = Extract<Beat, { type: T }>;

/* ======================================================================
   2. SCENE MAPPING
   ====================================================================== */
// WHAT: chooses which background "stage" (room, inbox, lab...) to show for a beat.
// It looks at the beat type, and for some types the answer depends on whether this is
// the phishing module (module 2). It is used for the default scenes and for the music.
function sceneFor(beat: Beat, module: number): StageKey {
  const phishing = module === 2;
  switch (beat.type) {
    case "csi-investigate":
      return phishing ? "pond" : "arena";
    case "live-inspector":
      return phishing ? "inbox" : "network";
    case "story":
      return "room";
    case "investigate":
      return phishing ? "inbox" : "network";
    case "decision":
      return phishing ? "hook" : "arena";
    case "learn":
      return "lab";
    case "cue-lesson":
      return phishing ? "inbox" : "lab";
    case "email":
      return phishing ? "pond" : "inbox";
    case "spot-phish":
      return phishing ? "pond" : "arena";
    case "passphrase":
    case "otp":
      return "phone";
    case "complete":
      return "sealed";
    case "pw-task":
      return "lab";
    case "se-task":
      return "room";
    case "ai-task":
      return "phone";
    case "ph-task":
      return "inbox"; // ───────────── EDIT 3 · sceneFor() ─────────────
    default:
      return "room";
  }
}

// WHAT: which background music track plays for each stage (some stages share a track).
const MUSIC_SCENE: Record<StageKey, SceneKey> = {
  room: "room",
  network: "network",
  arena: "arena",
  lab: "lab",
  phone: "phone",
  sealed: "sealed",
  inbox: "network",
  hook: "arena",
  pond: "network",
};

// WHAT: the English label shown in the small badge above each beat (e.g. "DECISION POINT").
const STAGE: Record<Beat["type"], string> = {
  "phish-scale": "THE PHISH SCALE",
  "damage-control": "DAMAGE CONTROL",
  story: "STORY",
  investigate: "INVESTIGATE",
  decision: "DECISION POINT",
  learn: "INTEL",
  email: "SPOT THE RED FLAGS",
  "spot-phish": "FORENSIC ANALYSIS",
  "cue-lesson": "HOW TO SPOT THE PHISH",
  passphrase: "HANDS-ON TASK",
  otp: "HANDS-ON TASK",
  complete: "MISSION COMPLETE",
  "csi-investigate": "CSI INVESTIGATION",
  "live-inspector": "FINAL EXAM",
  "se-task": "THREAT ASSESSMENT",
  "ai-task": "SAFE AI SORT",
  "pw-task": "PASSWORD LAB",
  "ph-task": "PHISHING LAB", // ───────────── EDIT 4 · STAGE ─────────────
};

// WHAT: the same badge labels as translation keys, so the Arabic version can show them in Arabic.
const STAGE_TRANSLATION_KEYS: Record<Beat["type"], TranslationKey> = {
  "phish-scale": "stage.phishScale",
  "damage-control": "stage.damageControl",
  story: "stage.story",
  investigate: "stage.investigate",
  decision: "stage.decision",
  learn: "stage.learn",
  email: "stage.email",
  "spot-phish": "stage.spotPhish",
  "cue-lesson": "stage.cueLesson",
  passphrase: "stage.handsOn",
  otp: "stage.handsOn",
  complete: "stage.complete",
  "csi-investigate": "stage.csi",
  "live-inspector": "stage.liveInspector",
  "se-task": "stage.socialTask",
  "ai-task": "stage.aiTask",
  "pw-task": "stage.passwordTask",
  "ph-task": "stage.phishTask",
};

// Two font styles reused across the file: DISPLAY for normal text, MONO for "hacker terminal" text.
const DISPLAY = { fontFamily: "var(--font-display), Tahoma, Arial, system-ui, sans-serif" };
const MONO = { fontFamily: "var(--font-mono), Tahoma, Arial, ui-monospace, monospace" };

/* ======================================================================
   3. CSS ANIMATIONS
   ====================================================================== */
// WHAT: one big block of CSS text. It is placed inside a <style> tag when the page is drawn
// (see "EDIT 11a" below). Each @keyframes block defines an animation (spin, shake, fade-in...)
// and the classes (.shake, .rise-in, .pop-in...) below it apply those animations.
const CSS = `
/* On a wide window, scale the level the way a 125% zoom does.
   min-height is divided back so the page is one screen tall, not 125% of one. */
@media (min-width: 1100px) {
  .mp-root { zoom: 1.22; min-height: calc(100vh / 1.22); }
  .mp-root .mp-fit { max-width: min(90rem, calc(100vw / 1.22 - 3rem)); }
}
@keyframes spinSlow { to { transform: rotate(360deg); } }
@keyframes spinRev  { to { transform: rotate(-360deg); } }
@keyframes glow     { 0%,100% { filter: drop-shadow(0 0 6px var(--c)); } 50% { filter: drop-shadow(0 0 24px var(--c)); } }
@keyframes shake    { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-9px); } 40% { transform: translateX(8px); } 60% { transform: translateX(-6px); } 80% { transform: translateX(4px); } }
@keyframes riseIn   { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes popIn    { 0% { opacity: 0; transform: scale(.6); } 70% { transform: scale(1.08); } 100% { opacity: 1; transform: scale(1); } }
@keyframes fall     { 0% { transform: translateY(-10vh) rotate(0); opacity: 1; } 100% { transform: translateY(110vh) rotate(720deg); opacity: .8; } }
@keyframes blink    { 50% { opacity: 0; } }
@keyframes pulseBar { 0%,100% { opacity: .5; } 50% { opacity: 1; } }

/* The Hacked Screen Glitch Effect */
@keyframes screenGlitch {
  0% { transform: translate(0); filter: none; }
  20% { transform: translate(-5px, 2px); filter: hue-rotate(90deg) contrast(150%); }
  40% { transform: translate(5px, -2px); filter: hue-rotate(-90deg); }
  60% { transform: translate(-2px, -2px); filter: invert(10%); }
  80% { transform: translate(2px, 2px); }
  100% { transform: translate(0); filter: none; }
}
.mp-root.glitch-active {
  animation: screenGlitch 0.3s cubic-bezier(.25,.46,.45,.94) both;
}
@keyframes redAlert {
  0% { opacity: 0; }
  50% { opacity: 0.4; }
  100% { opacity: 0; }
}
.red-overlay {
  position: fixed; inset: 0; background: #fb4b5b; pointer-events: none; z-index: 9999;
  mix-blend-mode: overlay; animation: redAlert 0.5s ease-out both;
}

/* 🆕 V2: voice-note waveform bars */
@keyframes waveBar { 0%,100% { transform: scaleY(.3); } 50% { transform: scaleY(1); } }
.mp-root .wave-bar { transform-origin: center; animation: waveBar .8s ease-in-out infinite; }

.mp-root .spin-slow { transform-origin: 100px 100px; animation: spinSlow 40s linear infinite; }
.mp-root .spin-rev  { transform-origin: 100px 100px; animation: spinRev 26s linear infinite; }
.mp-root .glow      { animation: glow 3s ease-in-out infinite; }
.mp-root .shake     { animation: shake .5s ease-in-out; }
.mp-root .rise-in   { animation: riseIn .45s ease-out both; }
.mp-root .pop-in    { animation: popIn .5s ease-out both; }
.mp-root .confetti  { position: fixed; top: 0; width: 9px; height: 14px; animation: fall linear forwards; pointer-events: none; z-index: 50; }
.mp-root .cursor    { animation: blink 1s steps(1) infinite; }
.mp-root .skeleton  { animation: pulseBar 1.2s ease-in-out infinite; }

@media (prefers-reduced-motion: reduce) {
  .mp-root *, .mp-root *::before, .mp-root *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
  }
}
`;

/* ======================================================================
   3b. 🆕 V2 HELPERS: heartbeat + countdown formatting
   ====================================================================== */
/* Starts a looping "lub-dub" heartbeat using the Web Audio API and returns a function that stops it.
   It creates its own AudioContext, so lib/mission/audio.ts does not need to change. */
function startHeartbeat(): () => void {
  // Find the browser's audio engine (older Safari uses a different name).
  const Ctx: typeof AudioContext | undefined =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return () => {}; // no audio support: do nothing and return an empty "stop" function
  const ctx = new Ctx();
  // one low "thump": a sine that drops in pitch, with a quick fade in/out
  const thump = (t: number, gain: number) => {
    const o = ctx.createOscillator(); // the sound generator
    const g = ctx.createGain(); // the volume control
    o.type = "sine";
    o.frequency.setValueAtTime(70, t); // start at 70 Hz...
    o.frequency.exponentialRampToValueAtTime(40, t + 0.12); // ...and fall to 40 Hz
    g.gain.setValueAtTime(0.0001, t); // start silent
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02); // fade in quickly
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); // fade out
    o.connect(g); // generator -> volume
    g.connect(ctx.destination); // volume -> speakers
    o.start(t);
    o.stop(t + 0.2);
  };
  // One heartbeat = a louder "lub" then a softer "dub" 0.22 seconds later.
  const lubDub = () => {
    const t = ctx.currentTime;
    thump(t, 0.22); // "lub"
    thump(t + 0.22, 0.13); // "dub"
  };
  lubDub(); // play the first beat right away
  const id = window.setInterval(lubDub, 950); // then repeat every 0.95 seconds
  // The function we return STOPS the heartbeat: it cancels the repeat and closes the audio engine.
  return () => {
    window.clearInterval(id);
    ctx.close().catch(() => {});
  };
}

/* ======================================================================
   4. AI FEEDBACK
   ====================================================================== */
// WHAT: after the player picks an answer, this asks the backend (/api/scenario-feedback)
// for a short AI explanation. It builds a text "context" for the AI, sends the request,
// and returns { text, source } where source is "ai" or "fallback".
// If anything fails (network, slow server, empty reply) it returns the authored fallback
// text instead, so the player always sees an explanation.
async function getFeedback(
  mission: Mission,
  beat: BeatOf<"decision">,
  choice: Choice,
  language: "en" | "ar",
): Promise<DecisionFeedback> {
  // The correct choice for this question (used to tell the AI the right answer and lesson).
  const right = beat.choices.find((c) => c.correct);

  // Build the text the AI will read: the scene, the question, what the player chose,
  // whether it was right, the correct answer, the only lesson it may teach, and the rules.
  // .filter(Boolean) removes empty lines; .join("\n") puts each piece on its own line.
  const context = [
    mission.incident,
    `QUESTION THE PLAYER FACED: ${beat.say}`,
    `THE PLAYER CHOSE: ${choice.text}`,
    `THAT ANSWER IS ${choice.correct ? "CORRECT" : "INCORRECT"}.`,
    right ? `THE CORRECT ANSWER IS: ${right.text}` : "",
    right ? `THE LESSON (the only fact you may teach): ${right.fallback}` : "",
    "RULES: Reply in 2 short sentences. Talk ONLY about this question and this choice.",
  ]
    .filter(Boolean)
    .join("\n");

  // Safety timer: if the server takes longer than 8 seconds, cancel the request.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    // Send the login token (if any) so the backend knows which user is asking.
    const token = window.localStorage.getItem("token");
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${API}/api/scenario-feedback`, {
      method: "POST",
      headers,
      signal: controller.signal, // lets the timer cancel this request
      body: JSON.stringify({
        module: mission.module,
        incident: context,
        choice_text: choice.text,
        correct: choice.correct, // the GAME decided this; the AI only explains it
        teaching_point: right?.fallback ?? "",
        language,
      }),
    });
    if (!res.ok) throw new Error(`status ${res.status}`); // server error -> jump to catch
    const data = await res.json();
    const text = typeof data.feedback === "string" ? data.feedback.trim() : "";
    if (!text) throw new Error("empty feedback"); // empty reply -> jump to catch
    // Respect the backend's flag: true when Groq generated feedback, false when we
    // used the authored fallback. The UI uses source to label the mentor feedback.
    const source = data.from_ai === true ? "ai" : "fallback";
    // When the AI is offline, explain the PLAYER's specific choice (why it was right
    // or wrong), not the correct-answer lesson — that keeps "Shield Lost" honest.
    const finalText = source === "ai" ? text : (choice.fallback || text);
    return { text: finalText, source };
  } catch {
    // Any failure: show a safe authored message (a fixed Arabic line, or the choice's own fallback).
    return {
      text: language === "ar"
        ? "تحقّق من تفاصيل الموقف قبل اتخاذ القرار. استخدم التطبيق أو الموقع الرسمي لحماية حسابك."
        : choice.fallback,
      source: "fallback",
    };
  } finally {
    clearTimeout(timer); // always stop the timer, whether we succeeded or failed
  }
}

/* ======================================================================
   5. SMALL REUSABLE TASKS
   ====================================================================== */
// WHAT: the standard rounded button used for "Continue" and similar actions.
// It takes the button text (children), a click handler, and an optional disabled flag.
// Its colour comes from the CSS variable --c (the accent colour of the current mission).
function PrimaryButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="rounded-xl px-6 py-3 text-sm font-semibold tracking-wide text-[#070711] transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
      style={{ background: "var(--c)" }}
    >
      {children}
    </button>
  );
}

/* 🆕 V2: fake hacker-forum post, built from the clues the player just opened.
   Purpose: make "what you post publicly" feel personal and scary. All data is fictional. */
// WHAT: shows a pretend hacker-forum post listing the clue items (title: value), then a
// yellow box explaining how attackers used that public information.
function DoxxPost({
  items,
}: {
  items: { id: string; title: string; shown: string }[];
}) {
  const { t } = useI18n();
  return (
    <div
      className="rise-in overflow-hidden rounded-xl border border-[#fb4b5b]/60 bg-black/95 shadow-[0_0_30px_rgba(251,75,91,0.15)]"
      style={MONO}
    >
      {/* HACKER FORUM HEADER */}
      <div className="flex items-center justify-between border-b border-[#fb4b5b]/30 bg-[#fb4b5b]/10 px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="animate-pulse text-[10px]">🔴</span>
          <span className="text-xs font-bold tracking-widest text-[#fb4b5b]">
            {t("mission.forum")}
          </span>
        </div>
        <span className="text-[10px] text-gray-500">{t("mission.postedBy")}</span>
      </div>

      <div className="space-y-4 p-4 text-xs">
        {/* HACKER'S POST */}
        <div>
          <p className="text-[#f5f3ff] font-bold text-sm mb-2">
            {t("mission.hackerPost")}
          </p>

          {/* THE STOLEN DATA DUMP */}
          {/* One line per clue: the label on the left, the value on the right. */}
          <div className="rounded bg-[#111329] border border-white/10 p-3 space-y-1.5">
            {items.map((it) => (
              <p key={it.id} className="flex justify-between items-start gap-4">
                <span className="text-gray-500 shrink-0">{it.title}:</span>
                <span className="text-[#34D399] font-bold text-end break-all">
                  {it.shown}
                </span>
              </p>
            ))}
          </div>
        </div>

        {/* THE LESSON */}
        <div className="rounded border border-[#f6c453]/40 bg-[#f6c453]/10 p-3">
          <p className="font-bold text-[#f6c453] flex items-center gap-2 mb-1">
            <span>⚠️</span> {t("mission.howTheyGotIn")}
          </p>
          <p className="text-[#f5f3ff] leading-relaxed">
            {t("mission.hackerExplanation")}{" "}
            <strong className="text-[#f6c453]">{t("mission.publicDetailsEnough")}</strong>
          </p>
        </div>
      </div>
    </div>
  );
}

/* 🆕 V2: a voice-message bubble for the AI voice-clone beat (the browser voice reads the line aloud). */
// WHAT: a decorative pill that looks like a voice message: a play triangle, 18 animated
// bars (the waveform) and a label. The bars have different heights/delays so they look random.
function VoiceNoteChip() {
  const { t } = useI18n();
  return (
    <div
      className="pop-in flex items-center gap-3 rounded-full border border-white/15 bg-[#1b2433] px-4 py-2"
      style={MONO}
    >
      <span className="text-[#f6c453]" aria-hidden="true">
        &#9654;
      </span>
      <span className="flex h-6 items-center gap-0.5" aria-hidden="true">
        {Array.from({ length: 18 }).map((_, i) => (
          <span
            key={i}
            className="wave-bar inline-block w-0.5 rounded bg-[#f6c453]"
            style={{
              height: `${8 + ((i * 7) % 16)}px`, // pseudo-random height between 8 and 23 px
              animationDelay: `${i * 0.05}s`, // each bar starts a little later than the last
            }}
          />
        ))}
      </span>
      <span className="text-[10px] tracking-[0.2em] text-[#b8b5c9]">
        {t("mission.voiceNote")}
      </span>
    </div>
  );
}

// WHAT: the "investigate" beat. The player clicks clue cards; each new card gives XP.
// The Continue button stays disabled until every card has been opened.
// Props: beat (the data), onAward (give XP), onNext (go to next beat), doxx (show the hacker post at the end).
function InvestigateTask({
  beat,
  onAward,
  onNext,
  doxx,
}: {
  beat: BeatOf<"investigate">;
  onAward: (points: number) => void;
  onNext: () => void;
  doxx?: boolean; // 🆕 V2: show the hacker-forum post once every clue is open
}) {
  const { t } = useI18n();
  const [opened, setOpened] = useState<string[]>([]); // ids of the cards opened so far
  const total = beat.items.length;
  // 🆕 V2: 4 clues fit better in 2 columns than 3 (Tailwind needs full class names, so no string-building)
  const cols = total >= 4 ? "sm:grid-cols-2" : "sm:grid-cols-3";

  // Open one clue: ignore it if already open, otherwise remember it and give clue XP.
  function openClue(id: string) {
    if (opened.includes(id)) return;
    setOpened([...opened, id]);
    onAward(XP.clue);
  }

  return (
    <>
      <div className={`grid gap-3 ${cols}`}>
        {/* One clickable card per clue. Open cards get a bright border and show the clue text. */}
        {beat.items.map((item) => {
          const isOpen = opened.includes(item.id);
          return (
            <button
              key={item.id}
              onClick={() => openClue(item.id)}
              className={`rounded-2xl border p-4 text-start transition active:scale-[0.98] ${isOpen ? "border-[var(--c)] bg-[#181a38]" : "border-white/10 bg-[#111329]/80 hover:border-white/30"}`}
            >
              <p
                className="text-xs uppercase tracking-widest text-[#77748c]"
                style={MONO}
              >
                {item.title}
              </p>
              <p
                className="mt-1 break-words text-lg font-semibold text-[#f5f3ff]"
                style={MONO}
              >
                {item.shown}
              </p>
              {/* Opened: show the explanation. Not opened: show the "inspect" prompt. */}
              {isOpen ? (
                <p className="rise-in mt-2 text-sm text-[#f6c453]">
                  {item.clue}
                </p>
              ) : (
                <p className="mt-2 text-xs text-[var(--c)]">{t("mission.inspectClueButton")}</p>
              )}
            </button>
          );
        })}
      </div>
      {/* 🆕 V2: the doxxing reveal */}
      {doxx && opened.length === total && <DoxxPost items={beat.items} />}
      {/* Continue is disabled until all clues are open; the label shows the "x of y" progress. */}
      <PrimaryButton onClick={onNext} disabled={opened.length < total}>
        {opened.length < total
          ? t("mission.inspectAll").replace(/\{total\}/g, String(total)).replace("{opened}", String(opened.length))
          : t("mission.continue")}
      </PrimaryButton>
    </>
  );
}

/* ======================================================================
   6. BEAT VIEW
   ====================================================================== */
// WHAT: the list of things MissionPlayer hands to BeatView (the data and the functions
// BeatView can call to tell MissionPlayer that something happened).
interface ViewProps {
  beat: Beat; // the current step to draw
  mission: Mission; // the whole level (title, badge, debrief...)
  xp: number; // XP earned so far
  shields: number; // shields left
  mood: Mood; // the companion's current mood
  onAward: (points: number) => void; // give XP
  onMood: (mood: Mood) => void; // change the companion's mood
  onResult: (correct: boolean, severe?: boolean) => void; // report a right/wrong answer
  hubHref: string; // where to go after finishing the level
  onTaskDone: (task: "passphrase" | "otp") => void; // report a finished phone task
  onPhish: (found: number, total: number) => void; // report phishing clues found
  onNext: () => void; // go to the next beat
  onRestart: () => void; // restart the level
  onSpeak: (text: string) => void; // read text aloud
}

// WHAT: draws ONE beat: the stage label, the dialogue box, the companion, and then
// (after the dialogue finishes typing) the correct task for the beat's type.
function BeatView({
  beat,
  mission,
  xp,
  shields,
  mood,
  onAward,
  onMood,
  onResult,
  onTaskDone,
  onNext,
  onRestart,
  hubHref,
  onSpeak,
}: ViewProps) {
  const router = useRouter(); // lets the code move to another page
  const { email } = useAuth();
  const { locale, t } = useI18n(); // locale = "en" or "ar"
  const [lineDone, setLineDone] = useState(false); // becomes true when the dialogue finishes typing

  // WHAT: asks the server to send a practice one-time code. Returns true if it worked.
  // Without a login token it returns false.
  async function sendCode(): Promise<boolean> {
    const token = window.localStorage.getItem("token");
    if (!token) return false;
    const res = await fetch(`${API}/api/practice-otp/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    });
    return res.ok;
  }

  // WHAT: checks a typed code with the server. Returns true if correct.
  // With no login token (preview mode) it accepts only the demo code "123456".
  async function verifyCode(code: string): Promise<boolean> {
    const token = window.localStorage.getItem("token");
    if (!token) return code === "123456";
    const res = await fetch(`${API}/api/practice-otp/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ code }),
    });
    const data = res.ok ? await res.json() : null;
    return !!data?.correct;
  }

  // WHAT: runs when a hands-on task finishes. Gives the XP, records each mistake as a lost
  // shield, sets the companion's mood, and moves on to the next beat.
  function finishTask(xpEarned: number, taskMistakes: number) {
    onAward(xpEarned);
    for (let i = 0; i < taskMistakes; i++) onResult(false);
    onMood(taskMistakes === 0 ? "safe" : "alert");
    // Losing the last shield is a failed level. Do not advance into the badge screen.
    if (shields - taskMistakes <= 0) return;
    onNext();
  }

  return (
    <div className="space-y-5">
      {/* The small label badge (e.g. DECISION POINT). Arabic uses the translated version. */}
      <p
        className="pop-in inline-block rounded-full border border-[var(--c)]/40 px-3 py-1 text-[10px] font-bold tracking-[0.3em] text-[var(--c)]"
        style={MONO}
      >
        {locale === "ar" ? t(STAGE_TRANSLATION_KEYS[beat.type]) : STAGE[beat.type]}
      </p>

      {/* 🆕 V2: voice-note bubble on the AI voice-clone beat */}
      {beat.id === "m1-gate-voice" && <VoiceNoteChip />}

      {/* Dialogue bubble + animated companion character side by side */}
      <div className="flex flex-col-reverse items-center gap-5 sm:flex-row sm:items-center">
        <div className="relative min-w-0 w-full flex-1">
          <DialogueBox
            speakerName=""
            dialogueText={beat.say}
            hint={"hint" in beat ? beat.hint : undefined}
            onTypingDone={() => setLineDone(true)}
          />
          {/* The little diamond that makes the bubble point at the companion */}
          <span
            aria-hidden="true"
            className="absolute end-[-9px] top-1/2 hidden h-4 w-4 -translate-y-1/2 rotate-45 border-s border-t border-white/10 bg-[#111329] sm:block"
          />
        </div>
        <div className="relative flex h-44 w-36 shrink-0 items-end justify-center sm:h-48 sm:w-40">
          <CompanionSkeleton mood={mood} />
        </div>
      </div>

      {/* Everything below stays hidden until the dialogue has finished typing (lineDone),
          then it fades in. */}
      <div className={`${lineDone ? "rise-in space-y-6" : "hidden"}`}>
        {/* "complete" beat with shields left: show the reward popup (XP, badge, back button) */}
        {beat.type === "complete" && shields > 0 && (
          <div className="flex justify-center pb-4">
            <XpRewardModal
              isOpen={true}
              baseXp={xp + (MAX_SHIELDS - shields) * 20}
              xpEarned={xp}
              stageTitle={mission.title}
              badge={mission.badge}
              shields={shields}
              maxShields={MAX_SHIELDS}
              onContinue={() => router.push(hubHref)}
              continueLabel={t("mission.backToLevels")}
              homeHref="/map"
            />
          </div>
        )}

        {/* "story" beat: just a Continue button */}
        {beat.type === "story" && (
          <PrimaryButton onClick={onNext}>{t("mission.continue")}</PrimaryButton>
        )}

        {/* "investigate" beat: clickable clue cards */}
        {beat.type === "investigate" && (
          // 🆕 V2: doxx reveal only on Module 1's investigate beat
          <InvestigateTask
            beat={beat}
            onAward={onAward}
            onNext={onNext}
            doxx={beat.id === "m1-alert-5"}
          />
        )}

        {/* "decision" beat: the multiple-choice question. When the player picks an answer:
            - fetchFeedback asks the AI (or fallback) for an explanation (see getFeedback above)
            - onChoice changes the mood, records right/wrong (shield + XP) and gives XP if correct
            - onContinue goes to the next beat */}
        {beat.type === "decision" && (
          <DecisionPanel
            choices={beat.choices}
            points={XP.correctChoice}
            onSpeak={onSpeak}
            fetchFeedback={(choice) => getFeedback(mission, beat, choice, locale)}
            onChoice={(choice, awarded) => {
              onMood(choice.correct ? "safe" : choice.severe ? "breach" : "alert");
              onResult(choice.correct, !!choice.severe && !choice.correct);
              if (awarded > 0) onAward(awarded);
            }}
            onContinue={onNext}
          />
        )}

        {/* "learn" beat: a lesson screen with just a Continue button */}
        {beat.type === "learn" && (
          <PrimaryButton onClick={onNext}>{t("mission.continue")}</PrimaryButton>
        )}

        {/* "phish-scale" beat: the three-card TackleBox defined at the top of the file */}
        {beat.type === "phish-scale" && <TackleBox onNext={onNext} />}

        {/* All the hands-on task types are drawn inside this one wrapper.
            Only one of the blocks below shows, depending on beat.type. */}
        {["se-task", "ai-task", "pw-task", "ph-task", "passphrase", "otp", "csi-investigate"].includes(beat.type) && (
          <div className="flex w-full flex-col">
            {/* Social-engineering task (module 3). `task` picks which mini-game; default "gauntlet". */}
            {beat.type === "se-task" && (
              <SETask
                task={beat.task ?? "gauntlet"}
                onMood={onMood}
                onComplete={finishTask}
              />
            )}

            {/* Safe-AI task (module 4). Default mini-game "switchboard". */}
            {beat.type === "ai-task" && (
              <OracleTask
                task={beat.task ?? "switchboard"}
                onMood={onMood}
                onComplete={finishTask}
              />
            )}

            {/* Password task (module 1). Default mini-game "guess". */}
            {beat.type === "pw-task" && (
              <PWTask
                task={beat.task ?? "guess"}
                onMood={onMood}
                onComplete={finishTask}
              />
            )}

            {/* ───────────── EDIT 5 · BeatView: new ph-task ───────────── */}
            {/* Phishing task (module 2). Default mini-game "domain". */}
            {beat.type === "ph-task" && (
              <PHTask
                task={beat.task ?? "domain"}
                onMood={onMood}
                onComplete={finishTask}
              />
            )}


            {/* ───────────── EDIT 6 · CSI investigation ───────────── */}
            {/* "csi-investigate": a pretend forensic desktop of files. Clicking a file marks it
                opened and reveals whether it is a threat or safe. The button then moves on. */}
            {beat.type === "csi-investigate" && (
              <div className="space-y-4">
                <p className="text-xs text-slate-300" style={{ fontFamily: "var(--font-mono), monospace" }}>{t("mission.forensicDesktop")}</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {beat.files.map((f: any) => {
                    const [opened, setOpened] = useState(false); // each file remembers if it was opened
                    return (
                      <button
                        key={f.id}
                        onClick={() => setOpened(true)}
                        className={`rounded-xl border p-4 text-start transition ${opened ? 'border-cyan-500/50 bg-[#1a1d36]' : 'border-white/10 bg-[#111329]'}`}
                      >
                        <span className="text-xl">{f.icon || '📄'}</span>
                        <p className="mt-2 text-xs font-bold text-white truncate">{f.name}</p>
                        <p className="text-[10px] text-slate-400">{opened ? (f.threat ? `⚠️ ${t("mission.threat")}` : `✅ ${t("mission.safe")}`) : t("mission.openFile")}</p>
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={() => onNext()}
                  className="w-full rounded-xl bg-cyan-500 py-3 text-sm font-bold text-black transition hover:bg-cyan-400"
                >
                  {t("mission.completeInvestigation")}
                </button>
              </div>
            )}
          </div>
        )}

        {/* On the final "complete" beat, if the player still has shields, show the debrief:
            a title and a bulleted list of the key lessons, each fading in one after another. */}
        {beat.type === "complete" && shields > 0 && mission.debrief && (
          <div className="space-y-3 rounded-2xl border border-[var(--c)]/40 bg-[#181a38]/80 p-5">
            <h3
              className="text-sm font-bold uppercase tracking-[0.2em] text-[var(--c)]"
              style={MONO}
            >
              {mission.debrief.title}
            </h3>
            <ul className="space-y-2">
              {mission.debrief.points.map((p, i) => (
                <li
                  key={i}
                  className="rise-in flex gap-3 text-[#f5f3ff]"
                  style={{ animationDelay: `${i * 0.15}s` }}
                >
                  <span className="text-[var(--c)]">&#9670;</span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

/* ======================================================================
   7. THE MAIN CONTAINER
   ====================================================================== */
// WHAT: the main game screen. It OWNS all the state (which beat, XP, mistakes, sound settings...)
// and draws the page frame. Props:
//   mission  = the level data   | fontClass = optional extra font class
//   level    = level number     | hubHref   = where "back" goes (default /map)
//   opening  = true if the intro animation should play first
export default function MissionPlayer({
  mission,
  fontClass = "",
  level = 1,
  hubHref = "/map",
  opening = false,
}: {
  mission: Mission;
  fontClass?: string;
  level?: number;
  hubHref?: string;
  opening?: boolean;
}) {
  const { t } = useI18n();
  // ---- STATE: values that change while playing; changing one redraws the screen ----
  const [index, setIndex] = useState(0); // which beat the player is on
  const [xp, setXp] = useState(0); // XP earned
  const [override, setOverride] = useState<Mood | null>(null); // temporary companion mood (null = use the beat's own mood)
  const [muted, setMuted] = useState(false); // voice (text-to-speech) muted?
  const [sfxOn, setSfxOn] = useState(true); // sound effects on?
  const [musicOn, setMusicOn] = useState(true); // background music on?
  const [unlocked, setUnlocked] = useState(false); // has the player clicked yet? (browsers block audio until a click)
  const [mistakes, setMistakes] = useState(0); // wrong answers so far (shields lost)
  const [virus, setVirus] = useState<VirusState>("idle"); // the little virus animation state
  const [app, setApp] = useState<AppState>({ pass: false, otp: false }); // which phone tasks are done
  const [phish, setPhish] = useState<InboxState>({ found: 0, total: 0 }); // phishing clues found
  const [flash, setFlash] = useState<{ text: string; color: string } | null>(
    null,
  ); // the temporary banner message ("Safe move", "Shield lost"...)
  const [showIntro, setShowIntro] = useState(opening); // show the intro animation before the level?

  // ---- REFS: remembered values that do NOT redraw the screen when they change ----
  const mutedRef = useRef(muted); // copy of `muted` that timers/effects can read without going stale
  const sfxRef = useRef(sfxOn); // same idea for sound effects
  const checkpoint = useRef({ index: 0, xp: 0 }); // the last checkpoint reached (for "retry")

  const { token } = useAuth();
  const [access, setAccess] = useState<"checking" | "ok" | "locked">(
    "checking",
  ); // result of asking the server if this level is unlocked
  const startedFor = useRef<string | null>(null); // remembers which login already counted this attempt

  // ---- DERIVED VALUES: calculated from the state above on every draw ----
  const shields = Math.max(0, MAX_SHIELDS - mistakes); // shields left (never below 0)
  const beat = mission.beats[index]; // the current beat
  const mood: Mood = override ?? beat.mood ?? "calm"; // override first, then the beat's mood, then "calm"
  const progress =
    mission.beats.length > 1 ? (index / (mission.beats.length - 1)) * 100 : 100; // progress bar percentage
  const scene = sceneFor(beat, mission.module); // default background for this beat

  // Which module is this? Each module has its own backdrop/stage/intro/CSS.
  const isWhisper = mission.module === 3; // social engineering
  const wScene = whisperSceneFor(beat);
  const isOracle = mission.module === 4; // safe AI
  const oScene = oracleSceneFor(beat);
  const isVault = mission.module === 1; // passwords
  const vScene = vaultSceneFor(beat);

  // ───────────── EDIT 8 · MissionPlayer: derived values ─────────────
  const isMirage = mission.module === 2; // phishing
  const mScene = mirageSceneFor(beat);

  // Checkpoints for this module (if it has any). "defeated" = all shields lost in a checkpoint module.
  const hardCheckpoints: string[] | undefined = HARD_MODULES[mission.module];
  const defeated = !!hardCheckpoints && shields === 0;

  // Accent colour used as the CSS variable --c (mission's own colour, or the mood's colour).
  const accent = mission.accent ?? MOODS[mood].color;

  // The most XP the player could possibly earn in this level: add up the XP of every beat.
  // Used to work out the "account security" percentage bar.
  const maxXp = mission.beats.reduce((sum, b) => {
    if (b.type === "damage-control") return sum + 50;
    if (b.type === "investigate") return sum + b.items.length * XP.clue;
    if (b.type === "decision") return sum + XP.correctChoice;
    if (b.type === "passphrase") return sum + XP.passphrase;
    if (b.type === "otp") return sum + XP.otp;
    if (b.type === "csi-investigate") return sum + 50;
    if (b.type === "live-inspector") return sum + 50;
    if (b.type === "se-task") return sum + SE_TASK_MAX_XP[b.task ?? "gauntlet"];
    if (b.type === "ai-task") return sum + AI_TASK_MAX_XP[b.task ?? "switchboard"];
    if (b.type === "pw-task") return sum + PW_TASK_MAX_XP[b.task ?? "guess"];
    // ───────────── EDIT 9 · maxXp reduce: add one line ─────────────
    if (b.type === "ph-task") return sum + PH_TASK_MAX_XP[b.task ?? "domain"];
    return sum;
  }, 0);

  // Security bar: starts at 10% and grows to 100% as XP approaches the maximum.
  const security =
    maxXp > 0 ? Math.min(100, Math.round(10 + 90 * (xp / maxXp))) : 10;

  // EFFECT 1: when the level opens, tell the server an attempt started, and ask if the level
  // is unlocked. With no login token (preview mode) nothing is saved or locked.
  useEffect(() => {
    if (!token) {
      setAccess("ok");
      return;
    } // preview mode / not logged in: nothing saved, nothing locked
    if (startedFor.current === token) return; // already counted (also stops React dev double-run)
    startedFor.current = token;
    startAttempt(token, mission.module, mission.id, level).then(setAccess);
  }, [token, mission.module, mission.id, level]);

  // EFFECTS 2 and 3: keep the refs in sync with the on/off switches, so code that runs later
  // (timers, sounds) always sees the latest setting.
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  useEffect(() => {
    sfxRef.current = sfxOn;
  }, [sfxOn]);

  // Show a temporary banner message for 2.2 seconds, then clear it.
  function showFlash(text: string, color: string) {
    setFlash({ text, color });
    setTimeout(() => setFlash(null), 2200);
  }
  // Play a sound effect, but only if sound effects are switched on.
  function play(kind: SfxKind) {
    if (sfxRef.current) sfx(kind);
  }

  // EFFECT 4: browsers block audio until the user interacts. The first click anywhere
  // unlocks audio (once), and the cleanup removes the listener if the screen closes first.
  useEffect(() => {
    const unlock = () => {
      ensureAudio();
      setUnlocked(true);
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  // EFFECT 5: start the music for the current scene (or stop it) when the scene or the music
  // switch changes. EFFECT 6 stops the music when the screen is left.
  useEffect(() => {
    if (musicOn && unlocked) startMusic(MUSIC_SCENE[scene]);
    else stopMusic();
  }, [scene, musicOn, unlocked]);
  useEffect(() => () => stopMusic(), []);

  /* 🆕 V2: HEARTBEAT. Plays only on decisions and hands-on tasks, only if SFX is on and audio is unlocked. */
  // EFFECT 7: only in Module 1, not during the intro, on decision and password-task beats.
  useEffect(() => {
    if (!isVault || showIntro || !sfxOn || !unlocked) return;
    if (beat.type !== "decision" && beat.type !== "pw-task") return;
    return startHeartbeat(); // the returned function stops the heartbeat when the beat changes
  }, [isVault, showIntro, sfxOn, unlocked, beat.type, beat.id]);

  // WHAT: called when the player answers or finishes something. Correct = celebrate with
  // sounds and a green banner. Wrong = lose a shield and 20 XP, red banner, screen glitch
  // and a red flash that disappear after half a second.
  function handleResult(correct: boolean, severe = false) {
    // A safe choice never uses the fail treatment. Ordinary mistakes get an amber
    // banner. The full-screen flash is only for handing over a secret or a code.
    const good = t("game.safeMove");
    if (correct) {
      setVirus("dead");
      play("zap");
      setTimeout(() => play("good"), 350);
      showFlash(good, "#34D399");
      return;
    }
    setVirus("laugh");
    play("bad");
    setMistakes((m) => m + 1); // one more mistake = one fewer shield
    setXp((x) => Math.max(0, x - 20)); // lose 20 XP but never go below 0
    showFlash(t("game.shieldLost"), "#fb4b5b");
    const root = document.querySelector(".mp-root");
    if (root) {
      root.classList.add("glitch-active"); // start the glitch animation
      const overlay = document.createElement("div"); // create the red flash layer
      overlay.className = "red-overlay";
      document.body.appendChild(overlay);
      setTimeout(() => {
        root.classList.remove("glitch-active");
        overlay.remove();
      }, 500); // clean both up after 0.5 s
    }
    void severe; // `severe` is received but not used (this line just avoids an "unused" warning)
  }

  // EFFECT 8: runs EVERY time the beat changes (a new step starts). It resets the mood and the
  // virus, reads the beat aloud (unless muted), plays the alert buzz on a first alert beat,
  // announces hands-on tasks, saves the result and plays the win sound on the final beat,
  // and remembers checkpoints. The returned function stops speech when leaving the beat.
  useEffect(() => {
    setOverride(null);
    setVirus("idle");
    if (!mutedRef.current && !showIntro) speak(beat.say);
    if (index === 0 && beat.mood === "alert")
      setTimeout(() => play("buzz"), 500);
    if (
      [
        "passphrase",
        "otp",
        "email",
        "spot-phish",
        "csi-investigate",
        "live-inspector",
        "damage-control",
        "se-task",
        "ai-task",
        "pw-task",
        "ph-task", // ───────────── EDIT 9b · hands-on array ─────────────
      ].includes(beat.type)
    ) {
      play("unlock");
      showFlash(t("mission.handsOnUnlocked"), "#4cc9ff");
    }
    if (beat.type === "complete" && shields > 0) {
      play("win");
      saveCompletion(token, mission.module, mission.id, xp, level);
    }
    if (hardCheckpoints?.includes(beat.id)) checkpoint.current = { index, xp };
    return () => stopSpeaking();
  }, [beat, showIntro]);

  // Go to the next beat (never past the last one) and scroll back to the top of the page.
  function next() {
    setIndex((i) => Math.min(i + 1, mission.beats.length - 1));
    window.scrollTo(0, 0);
  }

  // Start the level again from the beginning: reset everything, replay the intro,
  // and count it as a new attempt on the server.
  function restart() {
    setIndex(0);
    setXp(0);
    setMistakes(0);
    setOverride(null);
    setVirus("idle");
    setApp({ pass: false, otp: false });
    setPhish({ found: 0, total: 0 });
    setShowIntro(true);
    checkpoint.current = { index: 0, xp: 0 };
    // a replay counts as a new attempt
    startAttempt(token, mission.module, mission.id, level);
  }

  // Go back to the last checkpoint (its beat and its XP) with fresh shields.
  function retry() {
    setIndex(checkpoint.current.index);
    setXp(checkpoint.current.xp);
    setMistakes(0);
    setOverride(null);
    setVirus("idle");
  }

  // Switch the voice on/off, and stop any speech that is currently playing.
  function toggleMute() {
    setMuted((m) => !m);
    stopSpeaking();
  }

  // While the server answers, show a short loading screen. If the previous module isn't finished, show a lock screen.
  if (access === "checking") {
    return (
      <div
        className="grid min-h-screen place-items-center bg-[#070711] text-xs tracking-[0.3em] text-[#b8b5c9]"
        style={MONO}
      >
        {t("mission.checkingClearance")}
      </div>
    );
  }
  if (access === "locked") {
    return (
      <div className="grid min-h-screen place-items-center bg-[#070711] p-6 text-[#f5f3ff]">
        <div
          className="w-full max-w-md space-y-4 rounded-2xl border-2 border-[#fb4b5b] bg-[#111329] p-6 text-center"
          style={{ boxShadow: "0 0 50px rgba(251,75,91,.35)" }}
        >
          <p className="text-4xl" aria-hidden="true">
            &#128274;
          </p>
          <h1 className="text-2xl font-bold text-[#fb4b5b]" style={MONO}>
            {t("map.accessDenied")}
          </h1>
          <p className="text-sm text-[#b8b5c9]">
            {t("mission.lockedMessage").replace("{title}", mission.title)}
          </p>
          <Link
            href="/map"
            className="inline-block rounded-xl bg-[#4cc9ff] px-6 py-3 text-sm font-semibold text-[#070711]"
          >
            Back to the map
          </Link>
        </div>
      </div>
    );
  }

  // ───────────── EDIT 10 · the intro ─────────────
  // If the intro should be shown, return the intro screen that belongs to this module
  // (this replaces the whole page until the intro calls onDone). Other modules use the generic IntroScene.
  if (showIntro) {
    if (isVault) return <VaultIntro onDone={() => setShowIntro(false)} />;
    if (isMirage) return <MirageIntro onDone={() => setShowIntro(false)} />;
    if (isWhisper) return <WhisperIntro onDone={() => setShowIntro(false)} />;
    if (isOracle) return <OracleIntro onDone={() => setShowIntro(false)} />;
    return (
      <IntroScene module={mission.module} onDone={() => setShowIntro(false)} />
    );
  }

  // CSS classes shared by the small on/off buttons in the header.
  const toggle =
    "shrink-0 whitespace-nowrap rounded-lg border border-white/15 px-3 py-1 text-xs text-[#b8b5c9]";

  // ---- THE PAGE (everything below is what the player actually sees) ----
  return (
    <div
      aria-hidden={showIntro}
      // 🆕 V2: "vault-cursor" turns on the crosshair cursor for Module 1 only
      className={`mp-root relative min-h-screen bg-[#070711] text-[#f5f3ff] ${fontClass}`}
      style={{ ...DISPLAY, "--c": accent } as CSSProperties}
    >
      {/* ───────────── EDIT 11a · render: styles ───────────── */}
      {/* Put the CSS text into the page: the shared CSS + scene CSS + this module's extra CSS. */}
      <style>
        {CSS +
          SCENE_CSS +
          (isWhisper ? WHISPER_CSS : "") +
          (isOracle ? ORACLE_CSS : "") +
          (isVault ? VAULT_CSS : "") +
          (isMirage ? MIRAGE_CSS : "")}
      </style>

      {/* ───────────── EDIT 11b · render: backdrop ───────────── */}
      {/* The full-screen background picture: module-specific, or the default one plus waves. */}
      {isVault ? (
        <VaultBackdrop scene={vScene} />
      ) : isMirage ? (
        <MirageBackdrop scene={mScene} />
      ) : isWhisper ? (
        <WhisperBackdrop scene={wScene} />
      ) : isOracle ? (
        <OracleBackdrop scene={oScene} />
      ) : (
        <>
          <SceneBackdrop scene={scene} />
          <Waves />
        </>
      )}

      {/* The temporary banner ("Safe move", "Shield lost", "Hands-on unlocked"). It shows only
          while `flash` has a value, and does not block clicks (pointer-events-none). */}
      {flash && (
        <div className="pointer-events-none fixed inset-x-0 top-24 z-40 flex justify-center px-4">
          <div
            key={flash.text}
            className="pop-in rounded-xl border-2 bg-[#070711]/90 px-6 py-3 text-center text-sm font-bold tracking-[0.25em] backdrop-blur"
            style={{
              ...MONO,
              color: flash.color,
              borderColor: flash.color,
              boxShadow: `0 0 30px ${flash.color}55`,
            }}
          >
            {flash.text}
          </div>
        </div>
      )}

      {/* The "all shields lost" popup. It covers the screen and offers two choices:
          Retry (go back to the last checkpoint) or Restart level (start over). */}
      {defeated && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-[#070711]/90 p-6 backdrop-blur"
          role="alertdialog"
          aria-label={t("mission.allShieldsLost")}
        >
          <div
            className="pop-in w-full max-w-md space-y-4 rounded-2xl border-2 border-[#fb4b5b] bg-[#111329] p-6 text-center"
            style={{ boxShadow: "0 0 50px rgba(251,75,91,.4)" }}
          >
            <p className="text-4xl" aria-hidden="true">
              &#128737;
            </p>
            <h2 className="text-2xl font-bold text-[#fb4b5b]" style={MONO}>
              {t("mission.allShieldsLost")}
            </h2>
            <p className="text-sm text-[#b8b5c9]">
              {t("mission.defeatMessage")}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <PrimaryButton onClick={retry}>{t("mission.retry")}</PrimaryButton>
              <button
                onClick={restart}
                className="rounded-xl border border-white/20 px-6 py-3 text-sm text-[#f5f3ff] hover:border-white/50"
              >
                {t("mission.restartLevel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* THE HEADER (sticks to the top while scrolling): place name + level title on the left;
          on the right the Map button, shields, XP, the music / sound / voice switches and the
          language button. Under it, a progress bar showing how far through the level you are. */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070711]/90 px-5 py-3 backdrop-blur">
        <div className="mp-fit mx-auto flex w-full max-w-[90rem] flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p
              className="text-[10px] uppercase tracking-[0.35em] text-[var(--c)]"
              style={MONO}
            >
              {mission.place}
            </p>
            <h1 className="text-xl font-bold">{mission.title}</h1>
          </div>
          <div className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-3">
            {/* Back-to-map link: also stops speech and music before leaving the page */}
            <Link
              href="/map"
              onClick={() => {
                stopSpeaking();
                stopMusic();
              }}
              aria-label={t("mission.backToMap")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--c)]/60 px-4 py-1.5 text-xs font-bold tracking-wide text-[#f5f3ff] transition hover:border-[var(--c)] hover:bg-white/10 active:scale-95"
              style={MONO}
            >
              {t("mission.backToMap")}
            </Link>
            {/* Shield icons: full brightness for shields left, faded for lost ones */}
            <p
              className="shrink-0 whitespace-nowrap text-lg"
              title={t("mission.shieldsTitle")}
              aria-label={t("mission.shieldsLeft").replace("{left}", String(shields)).replace("{total}", String(MAX_SHIELDS))}
            >
              {Array.from({ length: MAX_SHIELDS }).map((_, i) => (
                <span key={i} style={{ opacity: i < shields ? 1 : 0.2 }}>
                  &#128737;
                </span>
              ))}
            </p>
            {/* XP counter */}
            <p className="shrink-0 whitespace-nowrap text-sm" style={MONO}>
              <span className="text-[#f6c453]">{xp}</span> XP
            </p>
            {/* Music / sound effects / voice on-off buttons */}
            <button
              onClick={() => setMusicOn((v) => !v)}
              className={toggle}
              style={MONO}
            >
              {musicOn ? t("game.musicOn") : t("game.musicOff")}
            </button>
            <button
              onClick={() => setSfxOn((v) => !v)}
              className={toggle}
              style={MONO}
            >
              {sfxOn ? t("game.sfxOn") : t("game.sfxOff")}
            </button>
            <button onClick={toggleMute} className={toggle} style={MONO}>
              {muted ? t("game.voiceOff") : t("game.voiceOn")}
            </button>
            <LanguageSwitcher />
          </div>
        </div>
        {/* The level progress bar (width = progress percentage) */}
        <div className="mp-fit mx-auto mt-3 h-1.5 w-full max-w-[90rem] overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${progress}%`, background: "var(--c)" }}
          />
        </div>
      </header>

      {/* MAIN AREA: two columns on a large screen. Left = the scene picture + security bar
          (stays in view while scrolling). Right = the current beat (BeatView). */}
      <main className="mp-fit relative z-10 mx-auto grid w-full max-w-[90rem] gap-8 px-6 py-6 pb-8 lg:grid-cols-[minmax(280px,380px)_1fr] lg:items-start">
        {/* dir="ltr": keeps the scene artwork left-to-right even in Arabic (right-to-left) mode,
            so the pretend phones and browsers are not mirrored */}
        <div dir="ltr" className="space-y-4 lg:sticky lg:top-28">
          {/* ───────────── EDIT 11c · render: stage ───────────── */}
          {/* The scene picture (the "stage") that reacts to the companion's mood: module-specific or default */}
          {isVault ? (
            <VaultStage scene={vScene} mood={mood} app={app} />
          ) : isMirage ? (
            <MirageStage scene={mScene} mood={mood} />
          ) : isWhisper ? (
            <WhisperStage scene={wScene} mood={mood} />
          ) : isOracle ? (
            <OracleStage scene={oScene} mood={mood} />
          ) : (
            <SceneStage scene={scene} mood={mood} virus={virus} app={app} />
          )}

          {/* The "account security" bar: its fill grows with the XP earned (the `security` value),
              and turns green when it reaches 100% */}
          <div className="w-full">
            <div
              className="mb-1 flex justify-between text-[10px] tracking-[0.25em] text-[#b8b5c9]"
              style={MONO}
            >
              <span>{t("mission.accountSecurity")}</span>
              <span style={{ color: "var(--c)" }}>{security}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${security}%`,
                  background: security >= 100 ? "#4ade80" : "var(--c)",
                }}
              />
            </div>
          </div>
        </div>

        {/* The current beat. key={beat.id} makes React treat each beat as a brand-new component,
            so its own small state (like "dialogue finished") starts fresh on every step. */}
        <div key={beat.id} className="w-full">
          {/* Here MissionPlayer gives BeatView the data (beat, mission, xp, shields, mood) and the
              functions it can call: onAward adds XP and plays a tick sound for clue/red-flag XP;
              onMood sets the temporary mood; onResult = handleResult; onTaskDone marks a phone
              task as done; onPhish stores phishing progress; onNext goes forward; onRestart
              restarts; onSpeak reads text aloud unless the voice is muted. */}
          <BeatView
            beat={beat}
            mission={mission}
            xp={xp}
            shields={shields}
            mood={mood}
            onAward={(n) => {
              setXp((x) => x + n);
              if (n === XP.clue || n === XP.redFlag) play("tick");
            }}
            onMood={setOverride}
            onResult={handleResult}
            onTaskDone={(task) =>
              setApp((a) => ({
                ...a,
                [task === "passphrase" ? "pass" : "otp"]: true,
              }))
            }
            onPhish={(found, total) => setPhish({ found, total })}
            hubHref={hubHref}
            onNext={next}
            onRestart={restart}
            onSpeak={(t) => { if (!mutedRef.current) speak(t); }}
          />
        </div>
      </main>
    </div>
  );
}
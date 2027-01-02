/*
  lib/speech.ts
  Speaks one line at a time with the Piper voice from the backend.
  The browser's robot voice is used only when the server did not return a wav.
*/

import { duckMusic, ensureAudio } from "@/lib/mission/audio";
import { API_BASE_URL } from "@/lib/api";

const API = API_BASE_URL;

type SpeechLocale = "en" | "ar";
type Line = { text: string; locale: SpeechLocale; pitch: number };
const pending: Line[] = [];
const cache = new Map<string, ArrayBuffer>();
let current: AudioBufferSourceNode | null = null;
let element: HTMLAudioElement | null = null;
let held: { wav: ArrayBuffer; token: number; pitch: number } | null = null;
let busy = false;
let generation = 0;

/* Is the guide's voice sounding right now? The mascot moves its mouth with this. */
let talking = false;
const listeners = new Set<() => void>();
function setTalking(on: boolean) {
  if (talking === on) return;
  talking = on;
  listeners.forEach((tell) => tell());
}
export const isTalking = () => talking;
export function watchTalking(tell: () => void) {
  listeners.add(tell);
  return () => { listeners.delete(tell); };
}
/** Only the line that is still current counts. Another pitch is another character: the music drops, but the mascot's mouth stays shut. */
const voiceOn = (token: number, pitch: number) => { if (token === generation) { duckMusic(true); setTalking(pitch === 1); } };
const voiceOff = (token: number) => { if (token === generation) { duckMusic(false); setTalking(false); } };

function unlockAudio() {
  const ctx = ensureAudio();
  if (ctx && ctx.state === "suspended") void ctx.resume();
}

// A click has to unlock sound before the wav comes back from the server.
if (typeof window !== "undefined") {
  window.speechSynthesis?.getVoices();   // browsers load the list late: ask early
  window.addEventListener(
    "pointerdown",
    () => {
      unlockAudio();
      if (!held || held.token !== generation) return;
      const waiting = held;
      held = null;
      void playWav(waiting.wav.slice(0), waiting.token, waiting.pitch);
    },
    { capture: true },
  );
}

/** The nicest browser voice for this line. Other characters get another voice than the mascot, when there is one. */
function pickVoice(locale: SpeechLocale, pitch: number) {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(locale));
  const best = voices.find((v) => /natural/i.test(v.name)) ?? voices.find((v) => /google/i.test(v.name)) ?? voices.find((v) => v.lang === "en-US") ?? voices[0];
  if (pitch === 1) return best;
  const wanted = pitch < 1 ? /\b(male|guy|david|mark|george|ryan|daniel|shakir|naayf)\b/i : /\b(female|jenny|zira|hazel|susan|samantha|salma|hoda)\b/i;
  return voices.find((v) => v !== best && wanted.test(v.name.replace(/Online|M$/g, ""))) ?? best;
}

function browserSpeak({ text, locale, pitch }: Line, token: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      resolve();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale === "ar" ? "ar-SA" : "en-US";
    const voice = pickVoice(locale, pitch);
    if (voice) { utterance.voice = voice; utterance.lang = voice.lang; }
    utterance.rate = 1;
    utterance.pitch = Math.max(0.3, 1 + (pitch - 1) * 3);
    utterance.onstart = () => voiceOn(token, pitch);
    utterance.onend = utterance.onerror = () => { voiceOff(token); resolve(); };
    window.speechSynthesis.speak(utterance);
  });
}

async function fetchWav(text: string): Promise<ArrayBuffer | null> {
  const cached = cache.get(text);
  if (cached) return cached.slice(0);
  try {
    const res = await fetch(`${API}/api/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text.slice(0, 500) }),
    });
    if (!res.ok) {
      console.warn(`Piper narration request failed with HTTP ${res.status}`);
      return null;
    }
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength < 44) {
      console.warn("Piper narration returned an invalid WAV response");
      return null;
    }
    cache.set(text, bytes);
    return bytes.slice(0);
  } catch (error) {
    console.warn("Piper narration request could not reach the backend", error);
    return null;
  }
}

function playElement(bytes: ArrayBuffer, token: number, pitch: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (token !== generation) {
      resolve(true);
      return;
    }
    const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
    const audio = new Audio(url);
    element = audio;
    audio.preservesPitch = false;
    audio.playbackRate = pitch;
    audio.onplaying = () => voiceOn(token, pitch);
    const finish = (ok: boolean) => {
      voiceOff(token);
      URL.revokeObjectURL(url);
      if (element === audio) element = null;
      resolve(ok);
    };
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    audio.play().catch(() => finish(false));
  });
}

/** Play the Piper wav. Never substitutes the browser voice when the file itself arrived. */
async function playWav(bytes: ArrayBuffer, token: number, pitch: number): Promise<boolean> {
  const ctx = ensureAudio();
  if (ctx && token === generation) {
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        /* the audio element below is the second route */
      }
    }
    if (ctx.state === "running") {
      try {
        const decoded = await ctx.decodeAudioData(bytes.slice(0));
        if (token !== generation) return true;
        const source = ctx.createBufferSource();
        source.buffer = decoded;
        source.playbackRate.value = pitch;
        source.connect(ctx.destination);
        current = source;
        source.start();
        voiceOn(token, pitch);
        await new Promise<void>((resolve) => {
          source.onended = () => resolve();
        });
        voiceOff(token);
        if (current === source) current = null;
        return true;
      } catch {
        /* a bad decode still gets one try as a plain audio file */
      }
    }
  }
  return playElement(bytes, token, pitch);
}

async function drain(token: number) {
  if (busy) return;
  busy = true;
  while (pending.length && token === generation) {
    const item = pending.shift() as Line;
    const { text, locale, pitch } = item;
    if (locale === "ar") {
      await browserSpeak(item, token);
      continue;
    }
    const wav = await fetchWav(text);
    if (token !== generation) break;
    if (!wav) {
      await browserSpeak(item, token);
      continue;
    }
    const played = await playWav(wav.slice(0), token, pitch);
    if (token !== generation) break;
    if (!played) held = { wav, token, pitch };
  }
  if (token !== generation) return;   // stopped: a newer line may already be using the voice
  busy = false;
  if (pending.length) drain(token);
}

/** Queue a line. A new line waits until the one already speaking finishes. Pitch 1 is the mascot; below 1 is a deeper, slower voice. */
export function speak(text: string, locale?: SpeechLocale, pitch = 1) {
  if (typeof window === "undefined" || !text.trim()) return;
  unlockAudio();
  const activeLocale = locale ?? (document.documentElement.lang === "ar" ? "ar" : "en");
  pending.push({ text, locale: activeLocale, pitch });
  drain(generation);
}

/** Stop the current line and drop the rest. Used by mute and by leaving a beat. */
export function stopSpeaking() {
  generation += 1;
  setTalking(false);
  duckMusic(false);
  pending.length = 0;
  held = null;
  busy = false;
  if (element) {
    element.pause();
    element = null;
  }
  if (current) {
    try {
      current.stop();
    } catch {
      /* already finished */
    }
    current = null;
  }
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

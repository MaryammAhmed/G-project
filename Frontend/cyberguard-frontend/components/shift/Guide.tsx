"use client";

/* BONES, the co-worker who talks you through The Shift. Every line is written in the bubble too, so sound is never needed. */
import { useEffect, type ReactNode } from "react";
import CompanionSkeleton from "@/components/mission/CompanionSkeleton";
import { useI18n } from "@/lib/i18n";
import { startMusic, stopMusic, type SceneKey } from "@/lib/mission/audio";
import type { Mood } from "@/lib/mission/types";
import { speak, stopSpeaking } from "@/lib/speech";

/** Say a line whenever it changes, or when `again` goes up. null = quiet. A new line cuts off the old one. */
export function useVoice(line: string | null, pitch = 1, again = 0) {
  const { locale } = useI18n();
  useEffect(() => {
    if (!line) return;
    speak(locale === "en" ? line.replace(/\.example/g, " dot example") : line, locale, pitch);
    return stopSpeaking;
  }, [line, locale, pitch, again]);
}

/** The music of the moment. null = silence. */
export function useMusic(scene: SceneKey | null) {
  useEffect(() => {
    if (!scene) return;
    startMusic(scene);
    return stopMusic;
  }, [scene]);
}

export default function Guide({ mood, line, row = false, onPoke, poke, children }: { mood: Mood; line: string; row?: boolean; /** Press Bones to hear the line again. */ onPoke?: () => void; poke?: string; children: ReactNode }) {
  return (
    <div className={`sh-guide ${row ? "row" : ""}`}>
      <div key={line} className="sh-say sh-pop">{children}</div>
      {onPoke ? <button type="button" className="sh-bones" aria-label={poke} title={poke} onClick={onPoke}><CompanionSkeleton mood={mood} /></button>
        : <div className="sh-bones"><CompanionSkeleton mood={mood} /></div>}
    </div>
  );
}

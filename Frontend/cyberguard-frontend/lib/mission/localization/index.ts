import type { Locale } from "@/lib/i18n";
import type { Beat, Mission } from "../types";
import { breachedTranslation } from "./breached";
import { oracleTranslation } from "./oracle";
import { phishTranslation } from "./phish";
import { socialTranslation } from "./social";
import type { BeatTranslation, MissionTranslationMap } from "./types";
import { vaultTranslation } from "./vault";

const translations: MissionTranslationMap = {
  vault: vaultTranslation,
  "spot-the-phish": phishTranslation,
  "social-engineering": socialTranslation,
  "safe-ai": oracleTranslation,
  breached: breachedTranslation,
};

function localizeBeat(beat: Beat, translation: BeatTranslation): Beat {
  if (beat.type !== "decision") {
    return {
      ...beat,
      say: translation.say,
      ...(translation.hint !== undefined ? { hint: translation.hint } : {}),
    };
  }

  return {
    ...beat,
    say: translation.say,
    ...(translation.hint !== undefined ? { hint: translation.hint } : {}),
    choices: beat.choices.map((choice) => {
      const localizedChoice = translation.choices?.[choice.id];
      return localizedChoice ? { ...choice, ...localizedChoice, correct: choice.correct } : choice;
    }),
  };
}

export function localizeMission(mission: Mission, locale: Locale): Mission {
  if (locale !== "ar") return mission;

  const translation = translations[mission.id];
  if (!translation) return mission;

  const levels = mission.levels.map((level) => {
    const levelTranslation = translation.levels[level.level];
    if (!levelTranslation) {
      console.warn(`Missing Arabic translation for mission ${mission.id}, level ${level.level}; keeping English.`);
      return level;
    }
    return {
      ...level,
      title: levelTranslation.title,
      badge: levelTranslation.badge,
      incident: levelTranslation.incident,
      beats: level.beats.map((beat) => {
        const beatTranslation = levelTranslation.beats[beat.id];
        if (!beatTranslation) {
          console.warn(`Missing Arabic translation for mission ${mission.id}, beat ${beat.id}; keeping English.`);
          return beat;
        }
        if (beat.type === "decision") {
          for (const choice of beat.choices) {
            if (!beatTranslation.choices?.[choice.id]) {
              console.warn(`Missing Arabic translation for mission ${mission.id}, choice ${beat.id}:${choice.id}; keeping English.`);
            }
          }
        }
        return localizeBeat(beat, beatTranslation);
      }),
    };
  });

  const firstLevel = levels[0];
  return {
    ...mission,
    title: translation.title,
    badge: translation.badge,
    incident: firstLevel?.incident ?? mission.incident,
    beats: firstLevel?.beats ?? mission.beats,
    levels,
  };
}

export function localizeMissionBlurb(missionId: string, locale: Locale, fallback: string): string {
  return locale === "ar" ? translations[missionId]?.blurb ?? fallback : fallback;
}

export function localizeMissionBadge(
  module: number,
  level: number,
  locale: Locale,
  fallback: string,
): string {
  if (locale !== "ar") return fallback;
  const missionId = ["", "vault", "spot-the-phish", "social-engineering", "safe-ai", "", "breached"][module];
  return missionId ? translations[missionId]?.levels[level]?.badge ?? fallback : fallback;
}

export function localizeMissionContent<T>(missionId: string, content: T, locale: Locale): T {
  if (locale !== "ar") return content;

  const strings = translations[missionId]?.briefStrings;
  if (!strings) {
    console.warn(`Missing Arabic task-brief translations for mission ${missionId}; keeping English.`);
    return content;
  }

  function translate(value: unknown, key?: string): unknown {
    if (typeof value === "string") {
      if (key === "kind" || key === "type" || key === "id") return value;
      const localized = strings?.[value];
      if (localized === undefined) {
        console.warn(`Missing Arabic task-brief translation for mission ${missionId}; keeping English: ${value}`);
        return value;
      }
      return localized;
    }
    if (Array.isArray(value)) return value.map((item) => translate(item, key));
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([childKey, item]) => [childKey, translate(item, childKey)]),
      );
    }
    return value;
  }

  return translate(content) as T;
}

export interface BeatTranslation {
  say: string;
  hint?: string;
  choices?: Record<string, { text: string; fallback: string; correct?: boolean }>;
}

export interface LevelTranslation {
  title: string;
  badge: string;
  incident: string;
  beats: Record<string, BeatTranslation>;
}

export interface MissionTranslation {
  title: string;
  badge: string;
  incident: string;
  blurb: string;
  levels: Record<number, LevelTranslation>;
  briefStrings?: Record<string, string>;
}

export type MissionTranslationMap = Record<string, MissionTranslation>;
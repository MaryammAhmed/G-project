"use client";

/*
  Plays a single level, after checking it exists.
  Shields and score start at zero because this component mounts fresh each visit.
*/

import Link from "next/link";
import type { Mission } from "@/lib/mission/types";
import { missionLevel } from "@/lib/mission/make";
import { localizeMission } from "@/lib/mission/localization";
import { useI18n } from "@/lib/i18n";
import MissionPlayer from "./MissionPlayer";

const MONO = { fontFamily: "var(--font-mono), ui-monospace, monospace" };

export default function LevelPlay({
  mission,
  level,
  hubHref,
  fontClass,
}: {
  mission: Mission;
  level: number;
  hubHref: string;
  fontClass: string;
}) {
  const { locale, t } = useI18n();

  if (!Number.isInteger(level) || level < 1 || level > mission.levels.length) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#120726] p-6 text-[#f5f3ff]">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/15 bg-[#1b0f38] p-6 text-center">
          <h1 className="text-2xl font-bold" style={MONO}>{t("mission.noSuchLevel")}</h1>
          <p className="text-sm text-[#cfc3ea]">
            {t("mission.noSuchLevelMessage")}
          </p>
          <Link href={hubHref} className="inline-block rounded-xl bg-[#4cc9ff] px-6 py-3 text-sm font-semibold text-[#120726]">
            {t("mission.backToLevels")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <MissionPlayer
      mission={missionLevel(localizeMission(mission, locale), level)}
      level={level}
      hubHref={hubHref}
      fontClass={fontClass}
      opening={level === 1}
    />
  );
}

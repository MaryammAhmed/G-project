"use client";

/*
  Plays a single level, after checking it is unlocked.
  Shields and score start at zero because this component mounts fresh each visit.
*/

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Mission } from "@/lib/mission/types";
import { missionLevel } from "@/lib/mission/make";
import { localizeMission } from "@/lib/mission/localization";
import { useAuth } from "@/context/AuthContext";
import { fetchProgress, levelUnlocked } from "@/lib/progress";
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
  const { token } = useAuth();
  const { locale, t } = useI18n();
  const [gate, setGate] = useState<"check" | "ok" | "locked" | "missing">("check");

  useEffect(() => {
    if (!Number.isInteger(level) || level < 1 || level > mission.levels.length) {
      const restart = setTimeout(() => setGate("missing"));
      return () => clearTimeout(restart);
    }
    fetchProgress(token).then((snap) => {
      setGate(levelUnlocked(mission.module, level, snap) ? "ok" : "locked");
    });
  }, [token, level, mission.module, mission.levels.length]);

  if (gate === "check") {
    return (
      <div className="grid min-h-screen place-items-center bg-[#070711] text-xs tracking-[0.3em] text-[#b8b5c9]" style={MONO}>
        {t("mission.checkingClearance")}
      </div>
    );
  }

  if (gate !== "ok") {
    return (
      <div className="grid min-h-screen place-items-center bg-[#070711] p-6 text-[#f5f3ff]">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/15 bg-[#111329] p-6 text-center">
          <h1 className="text-2xl font-bold" style={MONO}>{gate === "missing" ? t("mission.noSuchLevel") : t("mission.levelLocked")}</h1>
          <p className="text-sm text-[#b8b5c9]">
            {gate === "missing" ? t("mission.noSuchLevelMessage") : t("mission.levelLockedMessage")}
          </p>
          <Link href={hubHref} className="inline-block rounded-xl bg-[#4cc9ff] px-6 py-3 text-sm font-semibold text-[#070711]">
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

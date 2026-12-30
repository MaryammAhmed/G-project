import { expect, test } from "@playwright/test";
import { TASK_BRIEFS } from "../lib/mission/briefs";
import { breached } from "../lib/mission/Breached";
import { vault } from "../lib/mission/LockedOut";
import { localizeMission, localizeMissionContent } from "../lib/mission/localization";
import { socialEngineeringMission } from "../lib/mission/Manipulated";
import { safeAIMission } from "../lib/mission/OverShared";
import { spotThePhishMission } from "../lib/mission/Phished";
import type { Mission } from "../lib/mission/types";

/* No browser: walks every story string, so it covers what the crawl cannot reach. */
const arabic = /[\u0600-\u06FF]/;
const shown = new Set(["title", "badge", "incident", "say", "hint", "label", "feedback", "fallback"]);

function untranslated(value: unknown, key = "", path = ""): string[] {
  if (typeof value === "string") return shown.has(key) && value && !arabic.test(value) ? [`${path}: ${value}`] : [];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => untranslated(v, Array.isArray(value) ? key : k, `${path}/${k}`));
}

for (const mission of [vault, spotThePhishMission, socialEngineeringMission, safeAIMission, breached] as Mission[]) {
  test(`every story string has Arabic: ${mission.id}`, () => {
    const warnings: string[] = [];
    const warn = console.warn;
    console.warn = (m: string) => void warnings.push(m);
    try {
      const localized = localizeMission(mission, "ar");
      expect(localized.levels).toHaveLength(5);
      expect(untranslated(localized.levels)).toEqual([]);
      const tasks = mission.levels.flatMap((l) => l.beats).flatMap((b) => ("task" in b && ["pw", "ph", "se"].includes(b.type) ? [b.task as string] : []));
      for (const task of tasks) localizeMissionContent(mission.id, TASK_BRIEFS[task], "ar");
    } finally {
      console.warn = warn;
    }
    expect(warnings).toEqual([]);
  });
}

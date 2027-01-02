"use client";

/*
  The path inside one realm. Five levels, all open: play them in any order.
  The first unfinished one is highlighted as the suggested next step.

  Design: levels on the left, Bones on the right, in his purple night. The mission's `accent` tints the waves and badges.
*/

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Mission } from "@/lib/mission/types";
import { useAuth } from "@/context/AuthContext";
import { fetchProgress, levelDone } from "@/lib/progress";
import type { ProgressSnapshot } from "@/lib/progress";
import { localizeMission, localizeMissionBlurb } from "@/lib/mission/localization";
import { useI18n } from "@/lib/i18n";
import BonesWorld from "@/components/layout/BonesWorld";
import { BonesButton } from "@/components/layout/BonesBuddy";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";

const MONO = { fontFamily: "var(--font-mono), ui-monospace, monospace" };

export default function LevelPath({
  mission,
  hrefBase,
  blurb,
}: {
  mission: Mission;
  hrefBase: string;
  blurb: string;
}) {
  const router = useRouter();
  const { token } = useAuth();
  const { locale, t } = useI18n();
  const [snap, setSnap] = useState<ProgressSnapshot | null>(null);
  const [ready, setReady] = useState(false);
  const accent = mission.accent ?? "#67e8f9";
  const localizedMission = localizeMission(mission, locale);
  const localizedBlurb = localizeMissionBlurb(mission.id, locale, blurb);

  useEffect(() => {
    fetchProgress(token).then((next) => {
      setSnap(next);
      setReady(true);
    });
  }, [token]);

  const states = localizedMission.levels.map((level) => ({
    level,
    done: ready && levelDone(mission.module, level.level, snap),
  }));
  const doneCount = states.filter((s) => s.done).length;
  const nextUp = ready ? states.find((s) => !s.done) : undefined;

  return (
    <main className="cg-page">
      <BonesWorld />
      <div className="relative z-10 mx-auto max-w-6xl px-6 pb-40 pt-8 md:px-10">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3">
          <LanguageSwitcher />
          <Link
            href="/map"
            className="inline-flex min-h-10 items-center rounded-full border-2 border-[#8b5cf6] bg-[#1b0f38]/95 px-5 font-bold text-white transition hover:border-[#67e8f9]"
            style={MONO}
          >
            {t("mission.backToMap")}
          </Link>
          <Link
            href="/profile"
            className="inline-flex min-h-10 items-center rounded-full border-2 border-[#8b5cf6] bg-[#1b0f38]/95 px-5 font-bold text-white transition hover:border-[#67e8f9]"
            style={MONO}
          >
            {t("mission.profile")}
          </Link>
        </div>

        <div className="mt-8 grid items-start gap-10 md:grid-cols-[1fr_minmax(15rem,20rem)] md:gap-14">
          {/* ======== LEFT: title + level path ======== */}
          <div className="flex max-w-2xl flex-col gap-8">
            <header>
              <p className="text-sm tracking-[0.3em]" style={{ ...MONO, color: accent }}>
                {localizedMission.place}
              </p>
              <h1 className="mt-2 text-5xl font-extrabold leading-tight md:text-6xl">
                <span
                  className="bg-clip-text text-transparent"
                  style={{ backgroundImage: `linear-gradient(90deg, ${accent}, #f0abfc 60%, #c084fc)` }}
                >
                  {localizedMission.title}
                </span>
              </h1>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-[#cfcbe0]">{localizedBlurb}</p>

              {/* progress strip: one segment per level */}
              <div className="mt-5 flex max-w-xl items-center gap-3">
                <div className="flex flex-1 gap-1.5" aria-hidden="true">
                  {states.map((s) => (
                    <span
                      key={s.level.level}
                      className="h-2 flex-1 rounded-full transition-all duration-500"
                      style={{ background: s.done ? accent : "rgba(255,255,255,.14)" }}
                    />
                  ))}
                </div>
                <span className="text-sm text-[#cfc3ea]" style={MONO}>
                  {ready ? `${doneCount}/${states.length}` : "..."}
                </span>
              </div>
            </header>

            <ol className="space-y-4">
              {states.map(({ level, done }) => {
                const isNext = nextUp?.level.level === level.level;
                return (
                  <li key={level.level}>
                    <button
                      type="button"
                      onClick={() => router.push(`${hrefBase}/${level.level}`)}
                      className="group flex w-full items-center gap-5 rounded-[1.6rem] border-[3px] px-5 py-3 text-start transition duration-200 hover:-translate-y-1"
                      style={{
                        borderColor: done || isNext ? accent : "#6d4bb8",
                        background: done ? `color-mix(in srgb, ${accent} 20%, #1b0f38)` : "rgba(27,15,56,.96)",
                        boxShadow: `0 .35rem 0 #12062a${isNext ? `, 0 0 28px ${accent}66` : ""}`,
                      }}
                    >
                      <span
                        className="grid h-14 w-14 shrink-0 place-items-center rounded-full border text-xl"
                        style={{
                          borderColor: accent,
                          color: accent,
                          background: done ? `${accent}26` : "rgba(7,7,17,.6)",
                        }}
                        aria-hidden="true"
                      >
                        {done ? "✓" : level.icon}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold tracking-[0.22em] text-[#c3b4e6]" style={MONO}>
                          {t("mission.level")} {level.level} {done ? t("mission.cleared") : t("mission.open")}
                        </span>
                        <span className="block text-xl font-bold">{level.title}</span>
                        <span className="block text-base text-[#d9cdf5]">
                          {done ? level.badge : `${t("mission.badge")} ${level.badge}`}
                        </span>
                      </span>

                      {isNext && (
                        <span
                          className="hidden shrink-0 rounded-full px-4 py-1.5 text-sm font-bold text-[#120726] sm:block"
                          style={{ background: accent }}
                        >
                          {t("mission.play")}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* ======== RIGHT: mascot ======== */}
          <aside className="order-first flex justify-center md:sticky md:top-8 md:order-last">
            <BonesButton mood={ready && doneCount === states.length ? "safe" : "calm"} className="h-44 w-44 md:h-80 md:w-80" />
          </aside>
        </div>
      </div>

      {/* Waves pinned to the bottom of the screen (fixed), so no scrolling is needed to see them */}
      <div className="pointer-events-none fixed bottom-0 start-0 z-0 w-full overflow-hidden leading-none" dir="ltr">
        <style>{`
          @keyframes lp-wave-scroll { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
          .lp-wave-track { animation: lp-wave-scroll 16s linear infinite; width: 200%; display: flex; }
          @media (prefers-reduced-motion: reduce) { .lp-wave-track { animation: none; } }
        `}</style>
        <div className="lp-wave-track" dir="ltr">
          {[0, 1].map((i) => (
            <svg style={{ direction: "ltr" }} key={i} viewBox="0 0 1440 150" className="h-28 w-1/2 md:h-36" preserveAspectRatio="none" aria-hidden="true">
              <path
                d="M0,80 C240,140 480,20 720,70 C960,120 1200,30 1440,80 L1440,150 L0,150 Z"
                fill={accent}
                fillOpacity="0.28"
              />
            </svg>
          ))}
        </div>
        <svg style={{ direction: "ltr" }}
          viewBox="0 0 1440 150"
          className="absolute bottom-0 h-20 w-full md:h-28"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0,100 C360,40 1080,160 1440,90 L1440,150 L0,150 Z" fill="#ec4899" fillOpacity="0.22" />
        </svg>
      </div>
    </main>
  );
}

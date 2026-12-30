"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import CyberShell from "@/components/layout/CyberShell";
import { TerminalHeader } from "@/components/ui/CyberInteractive";
import CompanionSkeleton from "@/components/mission/CompanionSkeleton";
import type { Mood } from "@/lib/mission/types";
import { API_BASE_URL } from "@/lib/api";
import { useI18n, type TranslationKey } from "@/lib/i18n";
import { localizeMissionBadge } from "@/lib/mission/localization";

const API = API_BASE_URL;
const MONO = { fontFamily: "var(--font-mono), ui-monospace, monospace" };

type ModuleProgress = {
  module: number;
  scenario: string;
  completed: boolean;
  best_score: number;
  attempts: number;
};

type EarnedBadge = { id: string; title: string; icon: string; module: number; level: number };

type ProgressResponse = {
  modules: ModuleProgress[];
  levels?: { module: number; level: number; completed: boolean; badge_title: string; badge_icon: string }[];
  badges?: EarnedBadge[];
  total_score: number;
};

const BADGE_COLORS = ["#34D399", "#22D3EE", "#A855F7", "#FBBF24", "", "#FB923C"];

const MODULE_META: Record<number, { icon: string; title: string; color: string }> = {
  1: { icon: "🔐", title: "Locked Out", color: "#34D399" },
  2: { icon: "🎣", title: "Phished", color: "#22D3EE" },
  3: { icon: "🎭", title: "Manipulated", color: "#A855F7" },
  4: { icon: "🤖", title: "Overshared", color: "#FBBF24" },
  6: { icon: "🏢", title: "Breached", color: "#FB923C" },
};
const MODULE_TITLE_KEYS: Record<number, TranslationKey> = {
  1: "profile.module.vault",
  2: "profile.module.phish",
  3: "profile.module.social",
  4: "profile.module.ai",
  6: "profile.module.work",
};

export default function ProfilePage() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [progress, setProgress] = useState<ProgressResponse | null>(null);
  const [username, setUsername] = useState<string>("Agent");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("username") : null;
    if (saved) setUsername(saved);

    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login");
      return;
    }

    fetch(`${API}/api/progress`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (r) => {
        if (r.status === 401) {
          localStorage.removeItem("token");
          router.push("/login");
          return;
        }
        if (!r.ok) throw new Error(await r.text());
        return r.json();
      })
      .then(setProgress)
      .catch((e) => setError(String(e)));

  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    router.push("/login");
  };

  const handleDelete = async () => {
    if (!confirm(t("profile.deleteConfirm"))) return;

    setBusy(true);
    const token = localStorage.getItem("token");
    const res = await fetch(`${API}/api/account`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    setBusy(false);

    if (res.ok) {
      localStorage.removeItem("token");
      localStorage.removeItem("username");
      router.push("/login");
    } else {
      const body = await res.json().catch(() => ({}));
      alert(t("profile.deleteFailed") + (body.detail || res.status));
    }
  };

  // Determine skeleton mood based on progress
  let skeletonMood: Mood = "calm";
  let completedCount = 0;
  if (progress) {
    completedCount = progress.modules.filter((m) => m.completed).length;
    if (completedCount === progress.modules.length) skeletonMood = "safe";
    else if (completedCount > 0) skeletonMood = "alert";
  }

  if (error) return (
    <CyberShell variant="app" accent="brick">
      <div className="p-8 text-red-500 font-mono text-center">
        <p className="text-2xl font-bold mb-4">{t("profile.systemError")}</p>
        <p>{error}</p>
        <button onClick={() => router.push("/map")} className="mt-6 px-4 py-2 border border-red-500 rounded hover:bg-red-500/20">{t("profile.returnToMap")}</button>
      </div>
    </CyberShell>
  );

  if (!progress) return (
    <CyberShell variant="app" accent="cyan">
      <div className="grid h-screen place-items-center text-cyan-300 font-mono tracking-widest animate-pulse">
        {t("profile.decrypting")}
      </div>
    </CyberShell>
  );

  const totalAttempts = progress.modules.reduce((s, m) => s + m.attempts, 0);

  return (
    <CyberShell variant="app" accent="cyan">
      <div className="fixed inset-0 z-10 flex flex-col p-2 sm:p-4">
        <div className="mx-auto flex min-h-0 w-full max-w-[1200px] flex-1 flex-col">
          
          <TerminalHeader
            title="cyberguard_XD"
            status="ONLINE"
            statusLabel={t("profile.online")}
            statusPrefix={t("terminal.statusPrefix")}
            clearance={t("profile.agentClearance")}
            clearancePrefix={t("terminal.clearancePrefix")}
            right={
              <Link href="/map" className="rounded-full border border-cyan-300/40 bg-cyan-300/10 px-3 py-1 text-[10px] font-bold tracking-[0.2em] text-cyan-200 transition hover:border-cyan-200 hover:bg-cyan-300/20" style={MONO}>
                &larr; {t("mission.backToMap")}
              </Link>
            }
          />

          <main className="relative flex-1 overflow-y-auto rounded-b-2xl border border-t-0 border-cyan-300/20 bg-[#050611]/95 p-6 sm:p-8">
            
            {/* Ambient background grid */}
            <div className="pointer-events-none absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "40px 40px" }} />

            <div className="relative z-10 mx-auto max-w-5xl space-y-8">
              
              {/* --- HEADER SECTION --- */}
              <div className="flex flex-col items-center text-center space-y-2">
                <div className="grid h-20 w-20 place-items-center rounded-2xl border-2 border-cyan-400 bg-[#0a1428] shadow-[0_0_30px_rgba(34,211,238,0.3)]">
                  <span className="text-4xl">💀 </span>
                </div>
                <h1 className="text-3xl font-black tracking-widest text-[#f5f3ff] uppercase" style={MONO}>
                  {username}
                </h1>
                <p className="text-xs tracking-[0.3em] text-cyan-400" style={MONO}>{t("profile.clearance")}</p>
              </div>

              {/* --- STATS SECTION --- */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-amber-300/30 bg-amber-300/5 p-4 text-center">
                  <p className="text-[10px] tracking-widest text-amber-300/70 mb-1" style={MONO}>{t("profile.totalXp")}</p>
                  <p className="text-3xl font-black text-amber-300" style={MONO}>{progress.total_score}</p>
                </div>
                <div className="rounded-xl border border-cyan-300/30 bg-cyan-300/5 p-4 text-center">
                  <p className="text-[10px] tracking-widest text-cyan-300/70 mb-1" style={MONO}>{t("profile.modulesSecured")}</p>
                  <p className="text-3xl font-black text-cyan-300" style={MONO}>{completedCount} / {progress.modules.length}</p>
                </div>
                <div className="rounded-xl border border-emerald-300/30 bg-emerald-300/5 p-4 text-center">
                  <p className="text-[10px] tracking-widest text-emerald-300/70 mb-1" style={MONO}>{t("profile.totalAttempts")}</p>
                  <p className="text-3xl font-black text-emerald-300" style={MONO}>{totalAttempts}</p>
                </div>
              </div>

              {/* --- MODULES SECTION --- */}
              <div className="space-y-4">
                <h2 className="text-sm font-bold tracking-[0.3em] text-[#f5f3ff] border-b border-white/10 pb-2" style={MONO}>{t("profile.archives")}</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {progress.modules.map((m, index) => {
                    const meta = MODULE_META[m.module];
                    const isDone = m.completed;

                    return (
                      <div 
                        key={m.module} 
                        className="relative overflow-hidden rounded-xl border p-5 transition-all"
                        style={{ 
                          borderColor: isDone ? `${meta.color}80` : "rgba(255,255,255,0.2)",
                          background: isDone ? `${meta.color}10` : "rgba(10,15,30,0.6)"
                        }}
                      >
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <p className="text-[10px] tracking-widest mb-1" style={{ ...MONO, color: meta.color }}>{t("map.realm")} 0{index + 1}</p>
                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                              <span>{meta.icon}</span> {locale === "ar" ? t(MODULE_TITLE_KEYS[m.module]) : meta.title}
                            </h3>
                          </div>
                          <span className="text-2xl" title={isDone ? t("profile.secured") : t("profile.unlocked")}>
                            {isDone ? "✅" : "🔓"}
                          </span>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-2 text-xs" style={MONO}>
                          <div className="rounded bg-black/40 p-2 border border-white/5">
                            <span className="block text-[9px] text-gray-500 mb-0.5">{t("profile.bestScore")}</span>
                            <span className="text-amber-300">{m.best_score} XP</span>
                          </div>
                          <div className="rounded bg-black/40 p-2 border border-white/5">
                            <span className="block text-[9px] text-gray-500 mb-0.5">{t("profile.attempts")}</span>
                            <span className="text-white">{m.attempts}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-white/10">
                <h2 className="text-sm font-bold tracking-[0.3em] text-[#f5f3ff]" style={MONO}>{t("profile.levelBadges")}</h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {(progress.levels ?? []).map((level) => {
                    const color = BADGE_COLORS[level.module - 1] ?? "#f5f3ff";
                    return (
                      <div
                        key={`${level.module}-${level.level}`}
                        className="rounded-2xl border p-3 text-center"
                        style={{
                          borderColor: level.completed ? color : "rgba(255,255,255,.08)",
                          background: level.completed ? `${color}18` : "rgba(0,0,0,.25)",
                          opacity: level.completed ? 1 : 0.45,
                          boxShadow: level.completed ? `0 0 18px ${color}33` : undefined,
                        }}
                      >
                        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border text-xl" style={{ borderColor: color }}>
                          {level.completed ? level.badge_icon : "🔒"}
                        </div>
                        <p className="mt-2 text-[10px] tracking-widest" style={{ ...MONO, color }}>{localizeMissionBadge(level.module, level.level, locale, level.badge_title).toUpperCase()}</p>
                      </div>
                    );
                  })}
                </div>
                {completedCount === progress.modules.length && <Badge icon="⭐" label={locale === "ar" ? "نخبة CyberGuard" : "CyberGuard Elite"} color="#f5f3ff" />}
              </div>

              {/* --- DANGER ZONE / ACTIONS --- */}
              <div className="grid gap-3 border-t border-white/10 pt-8 sm:grid-cols-2">
                <Link href="/company" className="rounded-xl border border-cyan-300/50 bg-cyan-300/10 py-3 text-center text-sm font-bold text-cyan-100 transition hover:bg-cyan-300/20">🏢 {t("nav.company")}</Link>
                <Link href="/certificate" className="rounded-xl border border-emerald-300/50 bg-emerald-300/10 py-3 text-center text-sm font-bold text-emerald-100 transition hover:bg-emerald-300/20">🏅 {t("nav.certificate")}</Link>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <button 
                  onClick={handleLogout} 
                  className="flex-1 rounded-xl border border-white/20 bg-white/5 py-3 text-xs font-bold tracking-widest text-white transition hover:bg-white/10"
                  style={MONO}
                >
                  {t("profile.logout")}
                </button>
                <button
                  onClick={handleDelete}
                  disabled={busy}
                  className="flex-1 rounded-xl border border-rose-500/50 bg-rose-500/10 py-3 text-xs font-bold tracking-widest text-rose-400 transition hover:bg-rose-500/20 disabled:opacity-50"
                  style={MONO}
                >
                  {busy ? t("profile.deleting") : t("profile.deleteAccount")}
                </button>
              </div>
              
            </div>
            
            {/* The skeleton companion sits in the bottom right of the main frame */}
            <div className="pointer-events-none fixed bottom-4 end-4 z-50 origin-bottom-right scale-75 sm:scale-100">
              <CompanionSkeleton mood={skeletonMood} />
            </div>

          </main>
        </div>
      </div>
    </CyberShell>
  );
}

function Badge({ icon, label, color }: { icon: string; label: string; color: string }) {
  return (
    <div 
      className="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold tracking-widest"
      style={{ 
        ...MONO,
        borderColor: `${color}50`, 
        background: `${color}10`,
        color: color,
        boxShadow: `0 0 15px ${color}20`
      }}
    >
      <span>{icon}</span>
      <span>{label.toUpperCase()}</span>
    </div>
  );
}

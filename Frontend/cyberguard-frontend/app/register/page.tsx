"use client";

/*
  app/register/page.tsx
  =====================
  THE RECRUIT DESK: fill in the form on the left, watch your agent ID card build itself on the right.

  Bones stands beside the form: he covers his eyes at the password box and cheers when it is strong.
*/

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CyberShell from "@/components/layout/CyberShell";
import BonesSays from "@/components/layout/BonesSays";
import { AUTH_CSS, MODULES, MODULE_TRANSLATION_KEYS, ModIcon } from "@/components/ui/moduleMarks";
import { API_BASE_URL } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { PASSWORD_RULES } from "@/lib/password";
import { serverText } from "@/lib/serverText";

const MONO = { fontFamily: "var(--font-mono), ui-monospace, monospace" };

const STRENGTH = ["#fb4b5b", "#fb923c", "#FBBF24", "#34D399"];


export default function Register() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [atPassword, setAtPassword] = useState(false);   // the cursor is in the password box

  // Holds the redirect timer so it can be cancelled if the user leaves the page first
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
    };
  }, []);


  const passed = PASSWORD_RULES.filter((r) => r.test(password, username.trim())).length;
  const strong = passed === PASSWORD_RULES.length;
  const accent = password ? STRENGTH[passed] : "#a78bfa";   // the ID card shows how strong the password is
  const hide = atPassword && !strong && !status ? (showPw ? "peek" : "hide") : undefined;
  const agent = username.trim() || t("auth.unnamedAgent");
  const maskedEmail = email ? email.replace(/^(.{2}).*(@.*)$/, "$1•••$2") : "••••@••••";
  const agentId = `CG-${((username.length * 7919 + email.length * 104729 + 13) % 46656).toString(36).toUpperCase().padStart(3, "0")}`;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password }),
      });
      if (res.status >= 500) throw new Error("server down");   // not the player's fault: say so below
      const data = await res.json();

      if (res.ok) {
        setStatus({ kind: "ok", text: locale === "ar" ? t("auth.registrationSuccess") : data.message });
        // Show the success message briefly, then go to the login page
        redirectTimer.current = setTimeout(() => router.push("/login"), 1500);
      } else {
        setStatus({ kind: "err", text: serverText(data.detail, locale, t("auth.registrationFailed")) });
      }
    } catch {
      setStatus({ kind: "err", text: t("auth.serverUnavailable") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <CyberShell variant="center" accent="emerald">
      <div className="ax-root contents">
        <style>{AUTH_CSS}</style>
        <div className="auth-card wide cg-glass grid items-center gap-x-10 gap-y-2 md:grid-cols-[1.1fr_1fr]">
          {/* ======== the form ======== */}
          <div className="auth-stack order-2 md:order-1">
            <div>
              <p className="cg-kicker">{t("auth.agentRegistration")}</p>
              <h2 className="cg-title">{t("auth.registrationTitle")}</h2>
            </div>

            <form onSubmit={handleRegister} className="auth-stack" aria-busy={busy}>
              <div>
                <label htmlFor="rg-user" className="cg-label">{t("auth.username")}</label>
                <input id="rg-user" type="text" required autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} className="cg-input" placeholder="e.g. Layla_H" />
              </div>
              <div>
                <label htmlFor="rg-mail" className="cg-label">{t("auth.email")}</label>
                <input id="rg-mail" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="cg-input" placeholder="you@example.com" />
              </div>
              <div>
                <label htmlFor="rg-pass" className="cg-label">{t("auth.password")}</label>
                <div className="relative">
                  <input id="rg-pass" type={showPw ? "text" : "password"} required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} onFocus={() => setAtPassword(true)} onBlur={() => setAtPassword(false)} className="cg-input pe-20" placeholder="••••••••" />
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setShowPw((s) => !s)} aria-label={showPw ? t("auth.hidePassword") : t("auth.showPassword")} className="absolute end-1 top-1/2 min-h-10 -translate-y-1/2 px-3 font-bold text-[#67e8f9] hover:text-white">
                    {showPw ? (locale === "ar" ? "إخفاء" : "Hide") : locale === "ar" ? "إظهار" : "Show"}
                  </button>
                </div>

                {/* password rules: always 2 compact columns, so they stay short even on a phone */}
                <ul className="mt-1.5 flex flex-wrap gap-x-4" aria-live="polite">
                  {PASSWORD_RULES.map((r) => {
                    const ok = r.test(password, username.trim());
                    return (
                      <li key={r.text} className="text-[0.95rem] leading-snug font-semibold" style={{ color: ok ? "#6ee7b7" : "#c3b4e6" }}>
                        {ok ? "\u2713" : "\u25CB"} {t(r.text)}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {status && (
                <p className={`auth-note ax-in ${status.kind === "ok" ? "good" : "bad"}`} role={status.kind === "ok" ? "status" : "alert"}>
                  {status.kind === "ok" ? "\u2713" : "\u2715"} {status.text}
                  {status.kind === "ok" && (<> <Link href="/login" className="font-bold underline">{t("auth.signInNow")} &rarr;</Link></>)}
                </p>
              )}

              <button type="submit" disabled={busy} className="cg-btn">
                {busy ? t("auth.creatingAccount") : t("auth.createAccount")}
              </button>
            </form>

            <p className="text-center text-base text-[#d9cdf5]">
              {t("auth.alreadyRegistered")}{" "}
              <Link href="/login" className="auth-link">{t("auth.signInHere")}</Link>
            </p>
          </div>

          {/* ======== Bones, and the agent ID card that fills itself in (the card is hidden on phones) ======== */}
          <aside className="auth-stack order-1 md:order-2" aria-label={t("auth.agentId")}>
            <BonesSays mood={status?.kind === "err" ? "breach" : status?.kind === "ok" || strong ? "safe" : "calm"} hide={hide}>
              {status?.kind === "err" ? (locale === "ar" ? "لم ينجح الأمر. اقرأ الرسالة وحاول مجددًا." : "Uh-oh, that didn't work. Read the message and try again.")
                : status?.kind === "ok" ? (locale === "ar" ? "مرحبًا بك في الفريق! سجّل الدخول لنبدأ." : "Welcome to the crew! Sign in and let's play.")
                : strong ? (locale === "ar" ? "واو، كلمة مرور بقوة العظام!" : "Whoa, that password is strong as bone!")
                : hide === "peek" ? (locale === "ar" ? "انتبه! كلمة مرورك ظاهرة. هل ينظر أحد إلى شاشتك؟" : "Careful, your password is showing! Is anyone behind you?")
                : hide ? (locale === "ar" ? "لا أنظر! جرّب أربع كلمات عشوائية." : "I'm not looking! Try four random words.")
                : (locale === "ar" ? "مرحبًا! أنا عظام. من أنت؟" : "Hi! I'm Bones. Who are you?")}
            </BonesSays>
            <div className="hidden rounded-2xl border-2 p-4 transition-colors md:block" style={{ borderColor: accent, background: "#120726" }}>
              <p className="text-[10px] font-bold tracking-[0.3em]" style={{ ...MONO, color: accent }}>{t("auth.agentId")}</p>
              <div className="mt-2 flex items-center gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 text-xl font-black" style={{ borderColor: accent, color: accent, background: `${accent}14` }} aria-hidden="true">
                  {agent[0].toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{agent.toUpperCase()}</p>
                  <p className="truncate text-[10px] text-text-secondary" style={MONO}>{maskedEmail}</p>
                  <p className="text-[9px] tracking-widest text-text-secondary" style={MONO}>{agentId}</p>
                </div>
              </div>
              <p className="mt-2 text-[9px] tracking-[0.2em] text-text-secondary" style={MONO}>{t("auth.tierClearance")}</p>

              <div className="mt-1.5 flex gap-1" aria-hidden="true">
                {PASSWORD_RULES.map((_, i) => <span key={i} className="h-1.5 flex-1 rounded-full transition-all duration-500" style={{ background: i < passed ? accent : "rgba(255,255,255,.12)" }} />)}
              </div>
            </div>

            <div className="hidden md:block">
              <p className="mb-1.5 font-bold text-[#d9cdf5]">{t("auth.badgesToEarn")}</p>
              <ul className="flex gap-2">
                {MODULES.map((m) => {
                  const badge = locale === "ar" ? t(MODULE_TRANSLATION_KEYS[m.id].badge) : m.badge;
                  return <li key={m.id} title={badge} className="grid h-12 w-12 place-items-center rounded-full border-2 bg-[#120726]" style={{ borderColor: m.color }}><ModIcon id={m.id} color={m.color} /><span className="sr-only">{badge}</span></li>;
                })}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </CyberShell>
  );
}

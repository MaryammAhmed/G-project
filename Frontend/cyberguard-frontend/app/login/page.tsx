"use client";

/*
  app/login/page.tsx
  ==================
  Bones at the front door. He tells you about one of the five realms at a time, covers his eyes while you
  type your password, warns you when the password is showing, and panics when the sign-in fails.
*/

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import CyberShell from "@/components/layout/CyberShell";
import { API_BASE_URL } from "@/lib/api";

import BonesSays from "@/components/layout/BonesSays";
import { useI18n } from "@/lib/i18n";
import { AUTH_CSS, MODULES, MODULE_TRANSLATION_KEYS, ModIcon } from "@/components/ui/moduleMarks";

export default function Login() {
  const { t, locale } = useI18n();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  /* UI-only state */
  const [error, setError] = useState<string | null>(null);   // inline error (replaces alert(err.message))
  const [busy, setBusy] = useState(false);                   // true while the request is running
  const [showPw, setShowPw] = useState(false);               // show/hide the password
  const [caps, setCaps] = useState(false);                   // is Caps Lock on?
  const [active, setActive] = useState(0);                   // which realm Bones is talking about
  const [atPassword, setAtPassword] = useState(false);       // the cursor is in the password box

  const { login } = useAuth();
  const router = useRouter();

  const mod = MODULES[active];
  const typing = username.length > 0 || password.length > 0;

  /* The realm changes every ~4s, but pauses while typing and for people who prefer less motion. */
  useEffect(() => {
    if (typing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setActive((a) => (a + 1) % MODULES.length), 4200);
    return () => window.clearInterval(t);
  }, [typing]);

  /* ---------------- LOGIN LOGIC: same as before ---------------- */
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      if (res.status >= 500) throw new TypeError("server down");   // TypeError is also what fetch throws when offline
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || (locale === "ar" ? t("auth.loginFailed") : "Login failed"));
      }

      const data = await res.json();

      if (data.otp_required) {
        router.push(`/verify-otp?username=${encodeURIComponent(data.username)}`);
        return;
      }

      // Updated: Removed age_group since tiers were dropped
      login(data.token, data.email);
      alert(locale === "ar" ? `مرحبًا بعودتك أيها العميل ${username}.` : `Welcome back, Agent ${username}.`);
    } catch (err: unknown) {
      console.error("Login failed:", err);
      setError(err instanceof TypeError ? t("auth.serverUnavailable")
        : locale === "ar" ? t("auth.invalidCredentials")
        : err instanceof Error ? err.message : "Login failed"); // CHANGED: shown inside the card instead of alert()
    } finally {
      setBusy(false);
    }
  };

  const hide = atPassword && !error && !busy ? (showPw ? "peek" : "hide") : undefined;
  const says = error ? (locale === "ar" ? "لم ينجح الدخول. اقرأ الرسالة وحاول مجددًا." : "Uh-oh, that didn't work. Read the message and try again.")
    : busy ? (locale === "ar" ? "لحظة، أتحقق من بياناتك..." : "One second, I'm checking...")
    : hide === "peek" ? (locale === "ar" ? "انتبه! كلمة مرورك ظاهرة. هل ينظر أحد إلى شاشتك؟" : "Careful, your password is showing! Is anyone behind you?")
    : hide ? (locale === "ar" ? "لا أنظر! ولا تخبر أحدًا بكلمة مرورك، حتى أنا." : "I'm not looking! Never tell anyone your password, not even me.")
    : `${t(MODULE_TRANSLATION_KEYS[mod.id].topic)}: ${t(MODULE_TRANSLATION_KEYS[mod.id].promise)}`;

  return (
    <CyberShell variant="center" accent="cyan">
      <div className="ax-root contents">
        <style>{AUTH_CSS}</style>
        <div className="auth-card wide cg-glass grid items-center gap-x-10 gap-y-2 md:grid-cols-2">
          {/* ======== Bones and the five realms (only Bones on phones) ======== */}
          <aside className="auth-stack" aria-label={t("auth.missions")}>
            <div className="hidden md:block">
              <h1 className="cg-title">{t("auth.fourDoors")}<br />{t("auth.oneAgent")}</h1>
              <p className="mt-2 text-lg text-[#d9cdf5]">{t("auth.resumeTraining")}</p>
            </div>
            <BonesSays mood={error ? "breach" : busy ? "alert" : "calm"} hide={hide}>{says}</BonesSays>
            <ul className="hidden gap-3 md:flex">
              {MODULES.map((m, i) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => setActive(i)}
                    aria-pressed={i === active}
                    aria-label={t(MODULE_TRANSLATION_KEYS[m.id].name)}
                    title={t(MODULE_TRANSLATION_KEYS[m.id].name)}
                    className="grid h-12 w-12 place-items-center rounded-full border-2 transition hover:-translate-y-1 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#67e8f9]"
                    style={{ borderColor: m.color, background: i === active ? `${m.color}44` : "#120726", boxShadow: i === active ? `0 0 18px ${m.color}88` : "none" }}
                  >
                    <ModIcon id={m.id} color={m.color} />
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          {/* ======== the sign-in form ======== */}
          <div className="auth-stack">
            <div>
              <p className="cg-kicker">{t("auth.secureTerminal")}</p>
              <h2 className="cg-title">{t("auth.welcomeBack")}</h2>
            </div>

            <form onSubmit={handleLogin} className="auth-stack" aria-busy={busy}>
              <div>
                <label htmlFor="lg-user" className="cg-label">{t("auth.username")}</label>
                <input id="lg-user" type="text" required autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} className="cg-input" placeholder={t("auth.yourUsername")} />
              </div>

              <div>
                <label htmlFor="lg-pass" className="cg-label">{t("auth.password")}</label>
                <div className="relative">
                  <input
                    id="lg-pass"
                    type={showPw ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => { setAtPassword(true); setError(null); }}
                    onBlur={() => setAtPassword(false)}
                    onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))}  /* warn if Caps Lock is on */
                    className="cg-input pe-20"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}  /* keeps the cursor in the box */
                    onClick={() => setShowPw((s) => !s)}
                    aria-label={showPw ? t("auth.hidePassword") : t("auth.showPassword")}
                    className="absolute end-1 top-1/2 min-h-10 -translate-y-1/2 px-3 font-bold text-[#67e8f9] hover:text-white"
                  >
                    {showPw ? (locale === "ar" ? "إخفاء" : "Hide") : locale === "ar" ? "إظهار" : "Show"}
                  </button>
                </div>
                {caps && <p className="mt-1 font-semibold text-warning" role="status">&#9650; {locale === "ar" ? "مفتاح الأحرف الكبيرة يعمل" : "Caps Lock is on"}</p>}
              </div>

              {error && <p className="auth-note bad ax-in" role="alert">&#10005; {error}</p>}

              <button type="submit" disabled={busy} className="cg-btn">{busy ? t("auth.signingIn") : t("auth.login")}</button>
            </form>

            <p className="text-center"><Link href="/forgot-password" className="auth-link">{t("auth.forgotPassword")}</Link></p>
            <p className="text-center text-[#d9cdf5]">
              {t("auth.newHere")}{" "}
              <Link href="/register" className="auth-link">{t("auth.createAccount")}</Link>
            </p>
          </div>
        </div>
      </div>
    </CyberShell>
  );
}

"use client";

/*
  app/reset-password/page.tsx
  ===========================
  RESET PASSWORD: the player enters their email, the one-time code we sent, and a new password.

  The form posts to /api/auth/reset-password. On success we send the player to /login.
*/

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BonesSays from "@/components/layout/BonesSays";
import CyberShell from "@/components/layout/CyberShell";
import { API_BASE_URL } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { PASSWORD_RULES } from "@/lib/password";
import { serverText } from "@/lib/serverText";



export default function ResetPasswordPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [atPassword, setAtPassword] = useState(false);   // the cursor is in the password box: Bones looks away
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const passed = PASSWORD_RULES.filter((r) => r.test(newPassword, email.split("@")[0])).length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp_code: otpCode, new_password: newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(serverText(data.detail, locale, t("auth.resetFailed")));
      }
      router.push("/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.genericError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <CyberShell>
      <div className="auth-card auth-stack cg-glass">
        <BonesSays mood={error ? "breach" : passed === PASSWORD_RULES.length ? "safe" : "calm"} hide={atPassword && passed < PASSWORD_RULES.length ? (showPw ? "peek" : "hide") : undefined}>{t("auth.resetDescription")}</BonesSays>
          <p className="cg-kicker">
            {t("auth.resetHeading")}
          </p>
          <h1 className="cg-title">{t("auth.newPasswordTitle")}</h1>

          <form onSubmit={handleSubmit} className="auth-stack">
            <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor="rp-email" className="cg-label">{t("auth.email")}</label>
              <input
                id="rp-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="cg-input"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label htmlFor="rp-otp" className="cg-label">{t("auth.resetCode")}</label>
              <input
                id="rp-otp"
                type="text"
                required
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="cg-input"
                placeholder={t("auth.sixDigitCode")}
              />
            </div>
            </div>

            <div>
              <label htmlFor="rp-pass" className="cg-label">{t("auth.newPassword")}</label>
              <div className="relative mt-1">
                <input
                  id="rp-pass"
                  type={showPw ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  onFocus={() => setAtPassword(true)}
                  onBlur={() => setAtPassword(false)}
                  className="cg-input pe-20"
                  placeholder={t("auth.newPassword")}
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? t("auth.hidePassword") : t("auth.showPassword")}
                  className="absolute end-1 top-1/2 min-h-10 -translate-y-1/2 px-3 font-bold text-[#67e8f9] hover:text-white"
                >
                  {showPw ? (locale === "ar" ? "إخفاء" : "Hide") : locale === "ar" ? "إظهار" : "Show"}
                </button>
              </div>
              <p className="mt-1.5 text-base text-[#d9cdf5]">{t("auth.passwordTip")}</p>
              <div className="mt-1.5 flex gap-1" aria-hidden="true">
                {PASSWORD_RULES.map((_, i) => (
                  <span
                    key={i}
                    className="h-1 flex-1 rounded-full transition-all"
                    style={{ background: i < passed ? "#34D399" : "rgba(255,255,255,.12)" }}
                  />
                ))}
              </div>
            </div>

            {error && (
              <p className="auth-note bad" role="alert">
                {"✕ "}{error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="cg-btn"
            >
              {busy ? t("auth.resetting") : t("auth.resetPassword")}
            </button>
          </form>

          <p className="text-center text-base text-[#d9cdf5]">
            {t("auth.rememberedIt")}{" "}
            <Link href="/login" className="auth-link">
              {t("auth.login")}
            </Link>
          </p>
      </div>
    </CyberShell>
  );
}

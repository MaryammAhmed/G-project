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
import CyberShell from "@/components/layout/CyberShell";
import { API_BASE_URL } from "@/lib/api";
import { useI18n, type TranslationKey } from "@/lib/i18n";

const MONO = { fontFamily: "var(--font-mono), ui-monospace, monospace" };

const RULES: { test: (p: string) => boolean; text: TranslationKey }[] = [
  { test: (p) => p.length >= 8, text: "auth.atLeastEight" },
  { test: (p) => /[A-Z]/.test(p), text: "auth.uppercase" },
  { test: (p) => /[a-z]/.test(p), text: "auth.lowercase" },
  { test: (p) => /\d/.test(p), text: "auth.number" },
  { test: (p) => /[@#$%!^&*]/.test(p), text: "auth.specialCharacter" },
];

export default function ResetPasswordPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const passed = RULES.filter((r) => r.test(newPassword)).length;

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
        throw new Error(locale === "ar" ? t("auth.resetFailed") : data.detail || t("auth.resetFailed"));
      }
      router.push("/login");
    } catch (err) {
      setError(locale === "ar" ? t("auth.genericError") : err instanceof Error ? err.message : t("auth.genericError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <CyberShell>
      <main className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0c0e22] p-6 shadow-2xl">
          <p className="text-[10px] font-bold tracking-[0.3em] text-emerald-400" style={MONO}>
            {t("auth.resetHeading")}
          </p>
          <h1 className="mt-2 text-xl font-bold text-white">{t("auth.newPasswordTitle")}</h1>
          <p className="mt-1 text-xs text-slate-400">
            {t("auth.resetDescription")}
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div>
              <label htmlFor="rp-email" className="block text-xs font-bold text-slate-300">{t("auth.email")}</label>
              <input
                id="rp-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label htmlFor="rp-otp" className="block text-xs font-bold text-slate-300">{t("auth.resetCode")}</label>
              <input
                id="rp-otp"
                type="text"
                required
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                placeholder={t("auth.sixDigitCode")}
              />
            </div>

            <div>
              <label htmlFor="rp-pass" className="block text-xs font-bold text-slate-300">{t("auth.newPassword")}</label>
              <div className="relative mt-1">
                <input
                  id="rp-pass"
                  type={showPw ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 pe-14 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                  placeholder={t("auth.newPassword")}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? t("auth.hidePassword") : t("auth.showPassword")}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-[10px] font-bold tracking-widest text-slate-400 hover:text-white"
                  style={MONO}
                >
                  {showPw ? t("auth.hidePassword") : t("auth.showPassword")}
                </button>
              </div>
              <div className="mt-1.5 flex gap-1" aria-hidden="true">
                {RULES.map((_, i) => (
                  <span
                    key={i}
                    className="h-1 flex-1 rounded-full transition-all"
                    style={{ background: i < passed ? "#34D399" : "rgba(255,255,255,.12)" }}
                  />
                ))}
              </div>
            </div>

            {error && (
              <p className="rounded-lg border border-red-500/50 bg-red-500/10 px-3 py-2 text-xs text-red-300" role="alert">
                {"✕ "}{error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold uppercase tracking-wider text-white transition hover:bg-emerald-500 disabled:cursor-wait disabled:opacity-60"
            >
              {busy ? t("auth.resetting") : t("auth.resetPassword")}
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-slate-400">
            {t("auth.rememberedIt")}{" "}
            <Link href="/login" className="font-semibold text-emerald-400 hover:underline">
              {t("auth.login")}
            </Link>
          </p>
        </div>
      </main>
    </CyberShell>
  );
}

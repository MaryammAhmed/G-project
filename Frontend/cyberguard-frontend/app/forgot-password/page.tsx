"use client";

/*
  app/forgot-password/page.tsx
  ============================
  FORGOT PASSWORD: the player enters their email and we send a one-time reset code.

  The form posts to /api/auth/forgot-password. The server always replies with the
  same message whether or not the email exists, so this page cannot be used to
  enumerate accounts. On success we move to /reset-password.
*/

import { useState } from "react";
import Link from "next/link";
import BonesSays from "@/components/layout/BonesSays";
import CyberShell from "@/components/layout/CyberShell";
import { API_BASE_URL } from "@/lib/api";
import { useI18n } from "@/lib/i18n";


export default function ForgotPasswordPage() {
  const { t, locale } = useI18n();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(locale === "ar" ? t("auth.tryAgain") : data.detail || t("auth.tryAgain"));
      }
      setSent(true);
    } catch (err) {
      setError(locale === "ar" ? t("auth.genericError") : err instanceof Error ? err.message : t("auth.genericError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <CyberShell>
      <div className="auth-card auth-stack cg-glass">
        <BonesSays mood={error ? "breach" : sent ? "safe" : "calm"}>{t("auth.recoveryDescription")}</BonesSays>
          <p className="cg-kicker">
            {t("auth.recoveryHeading")}
          </p>
          <h1 className="cg-title">{t("auth.recoveryTitle")}</h1>

          {!sent ? (
            <form onSubmit={handleSubmit} className="auth-stack">
              <div>
                <label htmlFor="fp-email" className="cg-label">{t("auth.email")}</label>
                <input
                  id="fp-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="cg-input"
                  placeholder="you@example.com"
                />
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
                {busy ? t("auth.sending") : t("auth.sendResetCode")}
              </button>
            </form>
          ) : (
            <div className="auth-note good">
              <p className="font-bold">{t("auth.recoverySuccess")}</p>
              <p className="mt-1">{t("auth.checkInbox")}</p>
              <Link href="/reset-password" className="mt-2 inline-block font-bold underline">
                {t("auth.resetPage")} &rarr;
              </Link>
            </div>
          )}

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

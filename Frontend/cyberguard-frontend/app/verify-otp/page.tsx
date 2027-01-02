"use client";

/*
  app/verify-otp/page.tsx
  =======================
  THE DECRYPTION DIAL: six tumblers around a vault lock light up as you type the code.
  Right code: the dial turns emerald, the shackle opens, and you sail to the map.
  Wrong code: the dial turns red and shakes.

  LOGIC IS UNCHANGED: same /api/verify-otp and /api/resend-otp calls, same login(token, email), same /map redirect.

  WHAT CHANGED IN THIS VERSION (layout only):
    1. NO SCROLL: the page is locked to the screen height (100dvh). Every size (dial, digit boxes,
       text, spacing) uses clamp() so it shrinks smoothly on short screens and phones.
    2. NO SCROLLBAR: the white scrollbar is hidden everywhere. If a really tiny screen (like a phone
       in landscape) cannot fit everything, the card can still be swiped, but no bar is ever drawn.
    3. SYMMETRICAL BUTTON: the digit boxes and the Verify button now share the SAME width and are
       centred together, so the button lines up perfectly with the boxes. It is also a bit taller.
    4. RESPONSIVE: the digit boxes stretch to fill the row (flex-1) instead of a fixed 56px each.
*/

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import CyberShell from "@/components/layout/CyberShell";
import BonesSays from "@/components/layout/BonesSays";
import { AUTH_CSS } from "@/components/ui/moduleMarks";
import { API_BASE_URL } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

const MONO = { fontFamily: "var(--font-mono), ui-monospace, monospace" };
const CODE_LEN = 6;


function VerifyOtpInner() {
  const { t, locale } = useI18n();
  const [code, setCode] = useState("");     // what the user is typing into the box
  const [error, setError] = useState("");   // holds an error message, if any

  /* UI-only state */
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);                 // true after the right code
  const [info, setInfo] = useState("");                // "new code sent" message
  const [cool, setCool] = useState(0);                 // resend cooldown (seconds)
  const [left, setLeft] = useState(300);               // code lifetime (seconds)
  const inputRef = useRef<HTMLInputElement>(null);

  const router = useRouter();               // lets us redirect after success
  const searchParams = useSearchParams();   // reads values from the page's URL

  // Pulls "username" out of the URL, e.g. /verify-otp?username=Layla_H
  // Falls back to "" if it's somehow missing, so the page never crashes
  const username = searchParams.get("username") ?? "";

  // Your AuthContext exposes "login": it stores the token and email centrally.
  const { login } = useAuth();

  /* LAYOUT: lock the page itself so the browser never shows a page-level scrollbar.
     The old overflow values are put back when the user leaves this page. */
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.overflow;
    const prevBody = body.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prevHtml;
      body.style.overflow = prevBody;
    };
  }, []);

  /* countdown timers */
  useEffect(() => {
    const id = window.setInterval(() => {
      setLeft((s) => Math.max(0, s - 1));
      setCool((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const color = ok ? "#34D399" : error ? "#fb4b5b" : "#22D3EE";
  const mm = String(Math.floor(left / 60)).padStart(1, "0");
  const ss = String(left % 60).padStart(2, "0");

  const submit = async () => {
    if (busy || ok) return;
    if (code.length < CODE_LEN) {
      setError(t("auth.enterAllDigits").replace("{count}", String(CODE_LEN)));
      return;
    }
    setError("");
    setBusy(true);
    try {
      // Send the typed code + username to the backend for checking
      const res = await fetch(`${API_BASE_URL}/api/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, code }),
      });
      const data = await res.json(); // read the backend's response

      if (res.ok) {
        // Correct code: backend sent back token and email. login(...) stores both centrally.
        login(data.token, data.email);
        localStorage.setItem("username", data.username);

        setOk(true);
        window.setTimeout(() => router.push("/map"), 900); // short success animation, then into the app
      } else {
        // Wrong/expired code: show whatever message the backend gave us
        setError(locale === "ar" ? t("auth.invalidCode") : typeof data.detail === "string" ? data.detail : "Invalid code");
      }
    } catch {
      setError(t("auth.serverUnavailable"));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (cool > 0) return;
    setError("");
    setInfo("");
    try {
      // Just triggers a new code. The user will wait for the new email.
      await fetch(`${API_BASE_URL}/api/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      setInfo(t("auth.newCodeSent"));
      setCode("");
      setLeft(300);
      setCool(30);
      inputRef.current?.focus();
    } catch {
      setError(t("auth.requestCodeFailed"));
    }
  };

  return (
    <CyberShell variant="center" accent="cyan">
      <div className="ax-root contents">
        <style>{AUTH_CSS}</style>
        <div className="auth-card auth-stack cg-glass text-center">
          <BonesSays mood={ok ? "safe" : error ? "breach" : "calm"}>
            {ok ? (locale === "ar" ? "تم السماح بالدخول. جارٍ الانتقال..." : "Access granted. Setting sail...")
            : error ? (locale === "ar" ? "لم يعمل الرمز. تحقق من بريدك الإلكتروني وحاول مجددًا." : "That code didn't work. Check your email and try again.")
            : left === 0 ? (locale === "ar" ? "انتهت صلاحية الرمز. اطلب رمزًا جديدًا." : "This code has expired. Request a new one.")
            : (locale === "ar" ? "تحقق من بريدك الإلكتروني. لا تشارك هذا الرمز مع أحد." : "Check your email, agent. Never share this code with anyone.")}
          </BonesSays>

          <div>
            <p className="cg-kicker">{t("auth.verifyIdentity")}</p>
            <h1 className="cg-title">{t("auth.codeTitle")}</h1>
            <p className="mt-1 text-base text-[#d9cdf5]">
              {left > 0 ? <>{t("auth.codeExpiresIn")} <span style={{ color }}>{mm}:{ss}</span></> : <span className="text-brick">{t("auth.codeExpired")}</span>}
            </p>
          </div>

          {/* six digit boxes; one invisible real input sits on top, so typing, pasting and mobile keyboards all work.
              otp-col gives the row the SAME width as the button below, so everything lines up. */}
          <div className="relative flex" style={{ gap: "clamp(.25rem, 1.8vw, .5rem)" }} onClick={() => inputRef.current?.focus()}>
            {Array.from({ length: CODE_LEN }).map((_, i) => {
              const filled = i < code.length;
              const active = i === code.length && !ok;
              return (
                <div
                  key={i}
                  className="grid min-w-0 flex-1 place-items-center rounded-2xl border-2 font-bold transition"
                  style={{
                    ...MONO,
                    height: "clamp(2.9rem, 9dvh, 4.5rem)",          /* box height follows screen height */
                    fontSize: "clamp(1.4rem, 3.6dvh + .3rem, 2.25rem)",
                    borderColor: active ? color : filled ? `${color}99` : "#7c5cc4",
                    background: filled ? `${color}12` : "#120726",
                    boxShadow: active ? `0 0 14px ${color}55` : "none",
                  }}
                >
                  {filled ? code[i] : active ? <span className="ax-blink" style={{ color }}>_</span> : ""}
                </div>
              );
            })}
            <input
              ref={inputRef}
              value={code}
              onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, CODE_LEN)); setError(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
              maxLength={CODE_LEN}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              aria-label={`${CODE_LEN}-digit code`}
              className="absolute inset-0 h-full w-full cursor-text opacity-0"
            />
          </div>

          {error && <p className="auth-note bad ax-in" role="alert">&#10005; {error}</p>}
          {info && !error && <p className="auth-note good ax-in" role="status">&#10003; {info}</p>}

          {/* the Verify button: same width as the digit row (otp-col), centred label, a bit taller (ax-verify) */}
          <div>
            <button onClick={submit} disabled={busy || ok} className="cg-btn">
              {ok ? t("auth.accessGranted") : busy ? t("auth.signingIn") : t("auth.verify")}
            </button>
          </div>

          <button onClick={resend} disabled={cool > 0} className="auth-link min-h-11 disabled:opacity-70">
            {cool > 0 ? t("auth.resendIn").replace("{seconds}", String(cool)) : t("auth.resendCode")}
          </button>
        </div>
      </div>
    </CyberShell>
  );
}

export default function VerifyOtpPage() {
  const { t } = useI18n();
  return (
    <Suspense fallback={
      <main className="min-h-screen bg-[#0d0618] flex items-center justify-center text-slate-400">
        {t("auth.loading")}
      </main>
    }>
      <VerifyOtpInner />
    </Suspense>
  );
}

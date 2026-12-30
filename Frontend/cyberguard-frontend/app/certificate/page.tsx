"use client";

/*
  CERTIFICATE. Two uses:
    /certificate              the signed-in player's own certificate (print it or save it as PDF)
    /certificate?code=12-ab…  public check: is this certificate real?
*/

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import CyberShell from "@/components/layout/CyberShell";
import { API_BASE_URL } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

type Certificate = { name: string; date: string; code: string };
type State = "loading" | "error" | "none" | "invalid" | Certificate;

export default function CertificatePage() {
  return <CyberShell variant="app" accent="emerald"><Suspense><CertificateView /></Suspense></CyberShell>;
}

function CertificateView() {
  const { locale } = useI18n();
  const tx = (en: string, ar: string) => (locale === "ar" ? ar : en);
  const checking = useSearchParams().get("code");
  const [state, setState] = useState<State>("loading");

  useEffect(() => {
    const get = (path: string, headers?: HeadersInit) => fetch(`${API_BASE_URL}/api${path}`, { headers }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
    (checking
      ? get(`/certificate/verify?code=${encodeURIComponent(checking)}`).then((d) => setState(d.valid ? { name: d.name, date: d.date, code: checking } : "invalid"))
      : get("/certificate", { Authorization: `Bearer ${localStorage.getItem("token")}` }).then((d) => setState(d.certificate ?? "none"))
    ).catch(() => setState("error"));
  }, [checking]);

  if (typeof state === "string") {
    const text = {
      loading: tx("Loading…", "جارٍ التحميل…"),
      error: tx("Sign in to see your certificate, then try again.", "سجّل الدخول لرؤية شهادتك، ثم حاول مجددًا."),
      none: tx("Finish all five realms to earn your certificate.", "أنهِ المجالات الخمسة كلها لتحصل على شهادتك."),
      invalid: tx("This certificate is not valid. Check the code.", "هذه الشهادة غير صالحة. تحقّق من الرمز."),
    }[state];
    return (
      <div className="mx-auto mt-20 max-w-md rounded-2xl border border-white/10 bg-[#0c0e22] p-8 text-center text-slate-200">
        <p className="text-lg" role="status">{text}</p>
        <Link href={state === "error" ? "/login" : "/map"} className="mt-5 inline-block font-bold text-emerald-300 hover:underline">{state === "error" ? tx("Sign in", "تسجيل الدخول") : tx("Go to the map", "اذهب إلى الخريطة")}</Link>
      </div>
    );
  }

  const link = `${window.location.origin}/certificate?code=${state.code}`;
  return (
    <div className="mx-auto max-w-3xl pt-10">
      {/* Printing shows the certificate alone, on white paper. */}
      <style>{`@media print {
        @page { size: A4 landscape; margin: 12mm; }
        body * { visibility: hidden; }
        #certificate, #certificate * { visibility: visible; color: #111 !important; }
        #certificate { position: fixed; inset: 0; background: #fff !important; box-shadow: none; }
      }`}</style>
      {checking && <p className="mb-4 rounded-lg border border-emerald-400/50 bg-emerald-400/10 px-4 py-3 text-emerald-200" role="status">✔ {tx("This certificate is real.", "هذه الشهادة صحيحة.")}</p>}
      <article id="certificate" className="rounded-3xl border-4 border-double border-emerald-400 bg-[#0c0e22] p-10 text-center text-slate-200">
        <p className="text-4xl" aria-hidden="true">🛡️</p>
        <h1 className="mt-3 text-3xl font-bold text-white">{tx("Certificate of Completion", "شهادة إتمام")}</h1>
        <p className="mt-6">{tx("This confirms that", "نؤكد أن")}</p>
        <p className="mt-2 text-4xl font-bold text-emerald-300"><bdi>{state.name}</bdi></p>
        <p className="mx-auto mt-4 max-w-xl">{tx("completed CyberGuard security awareness training: 25 levels on passwords, phishing, social engineering, safe AI use and workplace attacks.", "أتمّ تدريب CyberGuard للتوعية الأمنية: 25 مستوى عن كلمات المرور والتصيّد والهندسة الاجتماعية والاستخدام الآمن للذكاء الاصطناعي وهجمات بيئة العمل.")}</p>
        <p className="mt-6">{new Date(state.date + "T00:00:00").toLocaleDateString(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { dateStyle: "long" })}</p>
        <p className="mt-6 text-xs text-slate-400">{tx("Check it at", "تحقّق منها عبر")}<br /><bdi className="break-all" dir="ltr">{link}</bdi></p>
        <p className="mt-3 text-xs text-slate-400">{tx("A record of training. It is not a professional certification.", "سجل تدريب، وليست شهادة مهنية معتمدة.")}</p>
      </article>
      {!checking && <button type="button" onClick={() => window.print()} className="mt-5 rounded-lg border border-emerald-300/50 bg-emerald-300/10 px-5 py-2 font-bold text-emerald-100 hover:bg-emerald-300/20">{tx("Print or save as PDF", "اطبعها أو احفظها PDF")}</button>}
    </div>
  );
}

"use client";

import CyberShell from "@/components/layout/CyberShell";
import { TerminalHeader } from "@/components/ui/CyberInteractive";
import { useI18n } from "@/lib/i18n";

const MONO = { fontFamily: "var(--font-mono), ui-monospace, monospace" };

export default function PrivacyPage() {
  const { t } = useI18n();
  return (
    <CyberShell variant="app" accent="cyan">
      <TerminalHeader
        title={t("privacy.header")}
        right={
          <a href="/login" className="rounded-full border border-cyan-300/40 px-3 py-1 text-[10px] font-bold tracking-[0.2em] text-cyan-100 hover:border-cyan-200" style={MONO}>{t("auth.login")}</a>
        }
      />

      <div className="mx-auto mt-6 max-w-3xl cg-glass p-6 sm:p-8 space-y-6 text-[#efe7fb]">
        <div>
          <p className="text-[10px] font-bold tracking-[0.3em] text-cyan-300" style={MONO}>{t("nav.privacy")}</p>
          <h1 className="mt-1 text-2xl font-bold text-white">{t("privacy.title")}</h1>
          <p className="mt-2 text-xs text-[#c3b4e6]">
            {t("privacy.intro")}
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-cyan-200 tracking-wider" style={MONO}>{t("privacy.dataTitle")}</h2>
          <p className="text-base text-[#d9cdf5] leading-relaxed">
            {t("privacy.dataBody")}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-cyan-200 tracking-wider" style={MONO}>{t("privacy.aiTitle")}</h2>
          <p className="text-base text-[#d9cdf5] leading-relaxed">
            {t("privacy.aiBody")}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-cyan-200 tracking-wider" style={MONO}>{t("privacy.rightsTitle")}</h2>
          <p className="text-base text-[#d9cdf5] leading-relaxed">
            {t("privacy.rightsBody")}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-cyan-200 tracking-wider" style={MONO}>{t("privacy.contactTitle")}</h2>
          <p className="text-base text-[#d9cdf5] leading-relaxed">
            {t("privacy.contactBody")}
          </p>
        </section>

        <div className="pt-4 border-t border-white/10 flex justify-between items-center text-xs text-[#c3b4e6]">
          <span>{t("privacy.footer")}</span>
          <a href="/register" className="text-cyan-300 hover:underline font-bold" style={MONO}>{t("privacy.return")} &rarr;</a>
        </div>
      </div>
    </CyberShell>
  );
}

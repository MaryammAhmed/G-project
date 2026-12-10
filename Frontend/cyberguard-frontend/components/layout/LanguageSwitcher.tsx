"use client";

import { useI18n } from "@/lib/i18n";

export default function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  const nextLocale = locale === "en" ? "ar" : "en";

  return (
    <button
      type="button"
      onClick={() => setLocale(nextLocale)}
      lang={nextLocale}
      aria-label={t("language.label")}
      className="inline-flex min-h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-white/20 bg-[#111329]/90 px-3 py-2 text-sm leading-none font-semibold text-white shadow-lg backdrop-blur transition hover:border-cyan-300 hover:text-cyan-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
    >
      {t("language.switch")}
    </button>
  );
}

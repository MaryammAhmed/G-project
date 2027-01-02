"use client"; // Next.js: this component runs in the browser (needed for interactive/animated UI)

import Link from "next/link"; // Next.js Link: navigates between pages without a full reload
import BonesWorld from "@/components/layout/BonesWorld";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import { BonesButton } from "@/components/layout/BonesBuddy";
import { useI18n } from "@/lib/i18n";

// Home = the landing page component. Next.js shows it at the "/" route.
export default function Home() {
  const { t } = useI18n();
  return (
    // ROOT WRAPPER
    // h-dvh            -> exactly the visible screen height (dvh = "dynamic viewport height",
    //                     it also behaves correctly on mobile when the browser bar shows/hides).
    //                     This is what stops the page from growing -> NO SCROLLING.
    // overflow-hidden  -> anything that sticks out is clipped instead of creating a scrollbar.
    // relative         -> lets the absolutely-positioned children (glow, waves) anchor to it.
    // flex flex-col    -> stacks children vertically: nav on top, main content below.
    <div className="cg-page flex h-dvh w-full flex-col overflow-hidden">
      <BonesWorld clear />

      {/* ===== WAVES (pinned to the bottom of the screen) ===== */}
      {/* absolute bottom-0 inset-x-0 = glued to the bottom edge, full width.
          Because it's absolute, it takes NO space in the layout, so it can never
          push the content down or cause scrolling.
          h-[16dvh]  = 16% of screen height, min-h-16 / max-h-40 keep it between 4rem and 10rem.
          z-0        = sits behind the main content (which is z-10). */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[9dvh] max-h-24 min-h-10 overflow-hidden leading-none" dir="ltr">
        {/* CSS for the scrolling wave animation.
            The track is 200% wide and holds two identical waves side by side.
            Sliding it left by 50% (exactly one wave) and looping = seamless endless movement. */}
        <style>{`
          @keyframes wave-scroll { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
          .wave-track { animation: wave-scroll 14s linear infinite; width: 200%; display: flex; }
        `}</style>

        {/* Back wave (purple, moving). h-full = fills the wave container's height */}
        <div className="wave-track h-full" dir="ltr">
          {/* Two copies of the same SVG so the loop has no gap.
              preserveAspectRatio="none" lets the wave stretch to any width/height. */}
          <svg viewBox="0 0 1440 150" className="h-full w-1/2" preserveAspectRatio="none">
            {/* "path d=..." draws the curve. fillOpacity makes it semi-transparent */}
            <path d="M0,80 C240,140 480,20 720,70 C960,120 1200,30 1440,80 L1440,150 L0,150 Z" fill="#9333ea" fillOpacity="0.35" />
          </svg>
          <svg viewBox="0 0 1440 150" className="h-full w-1/2" preserveAspectRatio="none">
            <path d="M0,80 C240,140 480,20 720,70 C960,120 1200,30 1440,80 L1440,150 L0,150 Z" fill="#9333ea" fillOpacity="0.35" />
          </svg>
        </div>

        {/* Front wave (pink, static). Sits on top of the purple one at the very bottom */}
        <svg viewBox="0 0 1440 150" className="absolute bottom-0 h-[80%] w-full" preserveAspectRatio="none">
          <path d="M0,100 C360,40 1080,160 1440,90 L1440,150 L0,150 Z" fill="#ec4899" fillOpacity="0.25" />
        </svg>
      </div>

      {/* ===== NAV BAR ===== */}
      {/* z-20 = above everything so the buttons are always clickable.
          shrink-0 = the nav never gets squished when the screen is short.
          flex-wrap + gap = on tiny screens the buttons wrap under the logo.
          px-/py- values grow at breakpoints (sm:, lg:) = more padding on bigger screens. */}
      <nav className="relative z-20 mx-auto flex w-full max-w-[90rem] shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-3 px-3 py-3 sm:px-6 sm:py-4 lg:px-10">
        {/* Logo: "CYBER" in a gradient + "GUARD" in white.
            clamp(min, preferred, max) = font size scales with screen width within limits */}
        <span className="shrink-0 whitespace-nowrap text-[clamp(1rem,5vw,1.875rem)] font-extrabold tracking-wide">
          {/* bg-clip-text + text-transparent = shows the gradient *through* the letters */}
          <span className="bg-gradient-to-r from-fuchsia-400 via-pink-400 to-purple-400 bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(236,72,153,0.5)]">
            CYBER
          </span>
          <span className="text-white/90">GUARD</span>
        </span>

        {/* Buttons container */}
        <div className="flex items-center gap-2 sm:gap-4">
          <LanguageSwitcher />
          {/* Privacy Link: subtle text link, goes to /privacy */}
          <Link
            href="/privacy"
            className="whitespace-nowrap text-xs font-medium text-white/70 transition-colors hover:text-fuchsia-300 sm:text-sm"
          >
            {t("nav.privacy")}
          </Link>
          {/* Sign In: outlined button, goes to /login */}
          <Link href="/login" className="cg-btn soft whitespace-nowrap max-sm:px-3 max-sm:text-sm">
            {t("nav.signIn")}
          </Link>
          <Link href="/register" className="cg-btn whitespace-nowrap max-sm:px-3 max-sm:text-sm">
            {t("nav.playNow")}
          </Link>
        </div>
      </nav>

      {/* ===== MAIN CONTENT ===== */}
      {/* flex-1  = takes ALL the space left under the nav.
          min-h-0 = lets it shrink instead of forcing the page taller (key for no-scroll).
          justify-center = vertically centers title + skeleton + quote.
          pb-[7dvh] = leaves room at the bottom so content doesn't touch the waves.
          z-10 = above the waves. */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center gap-[1.5dvh] px-4 pb-[7dvh] text-center sm:px-6">
        <p className="text-lg font-bold text-[#67e8f9] sm:text-2xl">{t("home.tagline")}</p>

        {/* Bone-white letters with Bones's violet edge. The smaller of width and height decides the size, so it always fits. */}
        <h1 className="cg-title whitespace-nowrap" style={{ fontSize: "clamp(2.2rem, min(13vw, 13dvh), 7.5rem)", lineHeight: 1 }}>CYBERGUARD</h1>

        <div className="flex max-w-full items-center justify-center gap-4 max-sm:flex-col-reverse max-sm:gap-1">
          <BonesButton mood="calm" className="shrink-0" style={{ width: "clamp(6rem, 52dvh - 11rem, 21rem)", height: "clamp(6rem, 52dvh - 11rem, 21rem)" }} />
          <p className="cg-say max-w-[17rem] text-lg sm:text-xl">{t("home.quote")}</p>
        </div>

        <p className="max-w-[40rem] px-2 text-base text-[#efe7fb] sm:text-lg">{t("home.what")}</p>
        <div className="flex flex-wrap justify-center gap-4">
          <Link href="/shift" className="cg-btn">{t("home.shift")}</Link>
          <Link href="/company" className="cg-btn soft">{t("home.companies")}</Link>
        </div>
      </main>
    </div>
  );
}

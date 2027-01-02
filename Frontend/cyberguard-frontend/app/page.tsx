"use client"; // Next.js: this component runs in the browser (needed for interactive/animated UI)

import Link from "next/link"; // Next.js Link: navigates between pages without a full reload
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import { Bones } from "@/components/mission/CompanionSkeleton";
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
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#0d0618] font-sans text-white">
      {/* ===== BACKGROUND GLOW (purely decorative) ===== */}
      {/* absolute inset-0 = covers the whole page; pointer-events-none = clicks pass through it */}
      <div className="pointer-events-none absolute inset-0">
        {/* Purple blob, top-left. blur makes it a soft glow instead of a hard circle */}
        <div className="absolute start-[10%] top-[-10%] h-[60%] w-[60%] rounded-full bg-[#9333ea] opacity-30 blur-[120px]" />
        {/* Pink blob, bottom-right */}
        <div className="absolute bottom-[-15%] end-[5%] h-[55%] w-[55%] rounded-full bg-[#ec4899] opacity-25 blur-[130px]" />
      </div>

      {/* ===== WAVES (pinned to the bottom of the screen) ===== */}
      {/* absolute bottom-0 inset-x-0 = glued to the bottom edge, full width.
          Because it's absolute, it takes NO space in the layout, so it can never
          push the content down or cause scrolling.
          h-[16dvh]  = 16% of screen height, min-h-16 / max-h-40 keep it between 4rem and 10rem.
          z-0        = sits behind the main content (which is z-10). */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[16dvh] max-h-40 min-h-16 overflow-hidden leading-none" dir="ltr">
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
          <Link
            href="/login"
            className="inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-full border border-fuchsia-400/40 px-2.5 py-2 text-xs leading-none font-semibold text-fuchsia-200 transition-all hover:bg-fuchsia-500/10 sm:min-h-11 sm:px-5 sm:py-2.5 sm:text-base lg:px-7"
          >
            {t("nav.signIn")}
          </Link>
          {/* Play Now: filled gradient button, goes to /register.
              hover:scale-105 = grows slightly on hover, active:scale-95 = shrinks when pressed */}
          <Link
            href="/register"
            className="inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-full bg-gradient-to-r from-fuchsia-500 to-purple-500 px-2.5 py-2 text-xs leading-none font-bold text-white shadow-lg shadow-fuchsia-500/30 transition-all hover:scale-105 active:scale-95 sm:min-h-11 sm:px-5 sm:py-2.5 sm:text-base lg:px-7"
          >
            {t("nav.playNow")}
          </Link>
        </div>
      </nav>

      {/* ===== MAIN CONTENT ===== */}
      {/* flex-1  = takes ALL the space left under the nav.
          min-h-0 = lets it shrink instead of forcing the page taller (key for no-scroll).
          justify-center = vertically centers title + skeleton + quote.
          pb-[8dvh] = leaves room at the bottom so content doesn't touch the waves.
          z-10 = above the waves. */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center gap-[1.5dvh] px-4 pb-[8dvh] text-center sm:px-6">
        {/* Small tagline above the title */}
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-fuchsia-300/80 sm:text-base sm:tracking-[0.3em] md:text-lg">
          {t("home.tagline")}
        </p>

        {/* Big title.
            Font size = the SMALLER of 9% of screen width or 9% of screen height (min 1.5rem, max 6rem),
            so on short screens the title shrinks instead of pushing everything down. */}
        <h1 className="max-w-full whitespace-nowrap text-[clamp(1.5rem,min(9vw,9dvh),6rem)] font-black leading-[1.05] tracking-[-0.04em]">
          <span className="bg-gradient-to-r from-fuchsia-400 via-pink-400 to-purple-400 bg-clip-text text-transparent">
            CYBERGUARD
          </span>
        </h1>

        {/* ===== MASCOT ===== Sized by screen height, so it never pushes the page taller. */}
        <Bones mood="calm" className="max-w-full shrink-0" style={{ width: "min(30dvh, 60vw, 24rem)", height: "min(30dvh, 60vw, 24rem)" }} />

        {/* Speech-bubble style quote under the mascot.
            &quot; = a literal " character (JSX needs this escape) */}
        <p className="max-w-[34rem] px-2 text-base font-medium leading-relaxed text-fuchsia-300/70 sm:text-lg md:text-xl">
          &quot;{t("home.quote")}&quot;
        </p>
        <p className="max-w-[40rem] px-2 text-sm leading-relaxed text-white/80 sm:text-base">{t("home.what")}</p>
        <div className="flex flex-wrap justify-center gap-3">
        <Link href="/shift" className="inline-flex min-h-11 items-center rounded-full bg-gradient-to-r from-fuchsia-700 to-violet-600 px-5 text-sm font-bold text-white shadow-lg shadow-fuchsia-500/30 transition-transform hover:scale-105">
          {t("home.shift")}
        </Link>
        <Link href="/company" className="inline-flex min-h-11 items-center rounded-full border border-fuchsia-400/40 px-5 text-sm font-semibold text-fuchsia-200 hover:bg-fuchsia-500/10">
          {t("home.companies")}
        </Link>
        </div>
      </main>
    </div>
  );
}

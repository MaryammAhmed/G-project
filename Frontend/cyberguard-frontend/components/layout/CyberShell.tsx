import type { CSSProperties, ReactNode } from "react";
import BonesWorld from "@/components/layout/BonesWorld";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";

const ACCENTS = {
  cyan: "#67e8f9",
  emerald: "#4ade80",
  brick: "#fb4b5b",
  amber: "#f6c453",
} as const;

export default function CyberShell({
  children,
  variant = "center",
  accent = "cyan",
  languageSwitcherPosition = "top-right",
}: {
  children: ReactNode;
  variant?: "center" | "app"; // center = Login / Register, app = Home / Dashboard
  accent?: keyof typeof ACCENTS;
  languageSwitcherPosition?: "top-right" | "bottom-right";
}) {
  return (
    <div className={`cg-page ${languageSwitcherPosition === "bottom-right" ? "" : "cg-lang-top"}`} style={{ "--c": ACCENTS[accent] } as CSSProperties}>
      <BonesWorld />
      <div
        className={languageSwitcherPosition === "bottom-right" ? "fixed z-50" : "fixed end-4 top-4 z-50"}
        style={languageSwitcherPosition === "bottom-right" ? {
          right: "max(1rem, env(safe-area-inset-right))",
          bottom: "max(1rem, env(safe-area-inset-bottom))",
        } : undefined}
      >
        <LanguageSwitcher />
      </div>
      <main
        className={
          variant === "center"
            ? "relative z-10 flex h-dvh items-center justify-center overflow-hidden p-3 sm:p-5"
            : "relative z-10 mx-auto max-w-6xl px-5 py-8"
        }
      >
        {children}
      </main>
    </div>
  );
}

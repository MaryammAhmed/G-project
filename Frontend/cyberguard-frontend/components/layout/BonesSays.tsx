import type { ReactNode } from "react";
import { BonesButton } from "@/components/layout/BonesBuddy";
import type { Hide } from "@/components/mission/CompanionSkeleton";
import type { Mood } from "@/lib/mission/types";

/** Bones with a speech bubble beside him. Used inside the sign-in cards, where he reacts to what you do. */
export default function BonesSays({ mood, hide, children, className = "" }: { mood: Mood; hide?: Hide; children: ReactNode; className?: string }) {
  return (
    <div className={`bones-says ${className}`}>
      <BonesButton mood={mood} hide={hide} />
      <p className="cg-say">{children}</p>
    </div>
  );
}

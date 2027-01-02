import type { ReactNode } from "react";
import { Bones, type Hide } from "@/components/mission/CompanionSkeleton";
import type { Mood } from "@/lib/mission/types";

/** Bones with a speech bubble beside him. Used inside the sign-in cards, where he reacts to what you do. */
export default function BonesSays({ mood, hide, children, className = "" }: { mood: Mood; hide?: Hide; children: ReactNode; className?: string }) {
  return (
    <div className={`bones-says ${className}`}>
      <Bones mood={mood} hide={hide} />
      <p className="cg-say">{children}</p>
    </div>
  );
}

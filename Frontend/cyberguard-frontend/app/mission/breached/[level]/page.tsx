import LevelPlay from "@/components/mission/LevelPlay";
import { breached } from "@/lib/mission/Breached";
import { missionFontClass } from "@/lib/mission/fonts";

export default async function BreachedLevelPage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  return <LevelPlay mission={breached} level={Number(level)} hubHref="/mission/breached" fontClass={missionFontClass} />;
}

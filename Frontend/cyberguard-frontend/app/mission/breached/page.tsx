import LevelPath from "@/components/mission/LevelPath";
import { breached } from "@/lib/mission/Breached";

export const metadata = { title: "Breached | CyberGuard" };

export default function BreachedPathPage() {
  return (
    <LevelPath
      mission={breached}
      hrefBase="/mission/breached"
      blurb="Five short levels inside a company: fake emails, a forged invoice, a fake boss, ransomware and a data leak."
    />
  );
}

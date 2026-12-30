/* Module 6 mission shell: the workplace realm. The five levels live in levels/breachedLevels.ts. */
import type { Mission } from "./types";
import { breachedLevels } from "./levels/breachedLevels";

export const breached: Mission = {
  id: "breached",  // must match MODULE_SCENARIOS in main.py
  module: 6,       // 5 is the finale
  title: "Breached",
  place: "CYBERGUARD // CASE FILE 005",
  badge: "HUMAN FIREWALL",
  accent: "#FB923C",
  flashGood: "GOOD CALL",
  flashBad: "SHIELD LOST",
  incident: breachedLevels[0].incident,
  beats: breachedLevels[0].beats,
  levels: breachedLevels,
};

import { API_BASE_URL } from "@/lib/api";

/*
  lib/progress.ts
  Talks to the backend progress endpoints. Every call takes the login token.
  With no token, nothing is saved on the server and this browser's local list
  remembers finished levels. Nothing is locked: people play any realm or level in any order.
*/

const API = API_BASE_URL;  // backend address (see lib/api.ts)
const LOCAL_KEY = "cg-level-done";  // localStorage key that remembers finished levels when nobody is signed in, e.g. ["1-1","1-2"]

// THE DATA SHAPES BELOW mirror what the backend sends from GET /api/progress (progress_snapshot() in main.py).
// If you change a field on one side, change it on the other.
//
// ModuleProgress = one realm (Vault, Mirage, Whisper, Oracle).
export interface ModuleProgress {
  module: number;
  scenario: string;
  completed: boolean;
  best_score: number;
  attempts: number;
  levels_done?: number;
}

// LevelProgress = one level inside a realm (5 per realm). badge / badge_title / badge_icon come from the server's BADGE_CATALOG.
export interface LevelProgress {
  module: number;
  level: number;
  completed: boolean;
  best_score: number;
  attempts: number;
  badge: string | null;
  badge_title: string;
  badge_icon: string;
}

// EarnedBadge = a badge the player has earned (shown on the profile shelf).
export interface EarnedBadge {
  id: string;
  title: string;
  icon: string;
  module: number;
  level: number;
}

// ProgressSnapshot = the whole answer: all realms, all levels, earned badges, total score, finale status and is_admin.
export interface ProgressSnapshot {
  modules: ModuleProgress[];
  levels: LevelProgress[];
  badges: EarnedBadge[];
  total_score: number;
  finale?: { completed: boolean };
  is_admin?: boolean;
}

export type Status = "completed" | "available";

/** Has The Takeover been beaten? */
export function finaleStatus(snap: ProgressSnapshot | null): Status {
  const won = snap ? !!snap.finale?.completed : localDone().includes("5-1");
  return won ? "completed" : "available";
}

// Headers for every signed-in call: JSON body + the login token as "Authorization: Bearer <token>" (read by get_current_user in main.py).
function headers(token: string) {
  return { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
}

// Reads the browser's list of finished levels (for signed-out play). Always returns an array, never crashes.
function localDone(): string[] {
  // localStorage only exists in the browser. Next.js also runs this code on the server first, where there is no window.
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    // Convert the saved text back into a list. Keep only text items, so damaged data cannot break the game.
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  // Broken JSON or blocked storage: behave as if nothing is saved.
  } catch {
    return [];
  }
}

/** Remember a finished level on this browser. Used when nobody is signed in. */
export function markLocalLevel(module: number, level: number) {
  if (typeof window === "undefined") return;
  // Called by saveCompletion() every time, signed in or not.
  const key = `${module}-${level}`;  // e.g. "2-3" = module 2, level 3
  const done = new Set(localDone());  // a Set cannot hold duplicates
  done.add(key);
  window.localStorage.setItem(LOCAL_KEY, JSON.stringify([...done]));
}

/** A realm is completed when all five of its levels are. */
export function moduleStatus(module: number, snap: ProgressSnapshot | null): Status {
  const finished = snap
    ? !!snap.modules.find((row) => row.module === module)?.completed
    : [1, 2, 3, 4, 5].every((level) => localDone().includes(`${module}-${level}`));
  return finished ? "completed" : "available";
}

export function levelDone(module: number, level: number, snap: ProgressSnapshot | null): boolean {
  // Signed in: ask the server's snapshot whether this level is completed.
  if (snap) {
    return !!snap.levels.find((row) => row.module === module && row.level === level)?.completed;
  }
  return localDone().includes(`${module}-${level}`);
}

// GET /api/progress: the whole progress snapshot. Returns null when signed out or when anything fails (null = "use local mode").
export async function fetchProgress(token: string | null): Promise<ProgressSnapshot | null> {
  if (!token) return null;
  try {
    // The login token is sent in the headers; the server finds the user from it.
    const res = await fetch(`${API}/api/progress`, { headers: headers(token) });
    return res.ok ? ((await res.json()) as ProgressSnapshot) : null;
  // Network problem or sleeping backend: return null so the game still works.
  } catch {
    return null;
  }
}

// POST /api/progress/start: tells the server a level was opened (adds +1 attempt). Never blocks the player.
export async function startAttempt(
  token: string | null,
  module: number,
  scenario: string,
  level = 1,
): Promise<void> {
  if (!token) return;
  try {
    await fetch(`${API}/api/progress/start`, {
      method: "POST",
      headers: headers(token),
      body: JSON.stringify({ module, scenario, level }),
    });
  } catch {
    /* counting an attempt must never block the game */
  }
}

// POST /api/progress/complete: called when the final beat of a level is reached. Saves score and badge on the server.
export async function saveCompletion(
  token: string | null,
  module: number,
  scenario: string,
  score: number,
  level = 1,
): Promise<void> {
  // Always remember it locally first, even if the server call fails or nobody is signed in.
  markLocalLevel(module, level);
  // Signed out: stop here (the local copy above is all that is saved).
  if (!token) return;
  try {
    await fetch(`${API}/api/progress/complete`, {
      method: "POST",
      headers: headers(token),
      // The score is rounded to a whole number and never below 0. The server also caps it at 5000 and chooses the badge itself.
      body: JSON.stringify({ module, scenario, level, score: Math.max(0, Math.round(score)) }),
    });
  } catch {
    /* progress saving must never break the game */
  }
}

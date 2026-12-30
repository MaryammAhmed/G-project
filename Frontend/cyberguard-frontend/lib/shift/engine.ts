/*
  THE SHIFT: the rules, with no screen code, so they can be tested alone.
  A shift is a list of things that arrive at your desk. Each has options, and every option has an outcome.
  An outcome can set a flag; a flag can bring a consequence later in the shift.
*/

export type Pair = [en: string, ar: string];
export type Channel = "mail" | "chat" | "phone";
export type Trick = "link" | "invoice" | "boss" | "code" | "data";
/** good = right move. weak = no harm, but not the best. bad = the attacker (or the damage) wins. */
export type Grade = "good" | "weak" | "bad";
export type Flag = "stolen" | "paid" | "gift" | "leaked" | "warned";

export interface Option {
  id: string;
  label: Pair;
  grade: Grade;
  /** What happens on the desk. */
  done: Pair;
  /** Shown right after the choice and in the replay. */
  why: Pair;
  flag?: Flag;
  loss?: number;
  /** Only possible from the page behind the link. */
  onPage?: boolean;
}

export interface ShiftEvent {
  id: string;
  channel: Channel;
  from: Pair;
  /** The real address or number. The player has to ask to see it. */
  address: string;
  subject: Pair;
  body: Pair;
  trick?: Trick;
  link?: { label: Pair; url: string; page: Pair };
  invoice?: { supplier: string; amount: number; account: string };
  /** What this contact says if the player calls them from the company directory. */
  check?: { contact: string; says: Pair };
  clue: Pair;
  source?: string;
  options: Option[];
  /** A consequence: arrives after this flag is set. */
  after?: Flag;
  /** The breach look stays on until this is handled. */
  alarm?: boolean;
}

export interface Desk {
  minute: number;                                  // minutes since 9:00
  waiting: { at: number; event: ShiftEvent }[];    // not here yet
  open: { at: number; event: ShiftEvent }[];       // on your desk
  log: { at: number; event: ShiftEvent; option: Option; checked: boolean }[];
  checked: string[];                               // event ids the player verified by phone
  flags: Flag[];
  consequences: ShiftEvent[];
}

export type Move =
  | { type: "tick" }
  | { type: "choose"; event: string; option: string }
  | { type: "call"; contact: string };

const DELAY = 12;   // minutes between a choice and what it causes

/** Bring in everything whose time has come. With an empty desk the clock jumps to the next arrival: nobody waits. */
function deliver(desk: Desk): Desk {
  let { minute } = desk;
  if (!desk.open.length && desk.waiting.length) minute = Math.max(minute, Math.min(...desk.waiting.map((w) => w.at)));
  const here = desk.waiting.filter((w) => w.at <= minute);
  if (!here.length) return { ...desk, minute };
  return { ...desk, minute, waiting: desk.waiting.filter((w) => w.at > minute), open: [...desk.open, ...here.map((w) => ({ ...w, at: minute }))] };
}

export function step(desk: Desk, move: Move): Desk {
  if (move.type === "tick") return isOver(desk) ? desk : deliver({ ...desk, minute: desk.minute + 1 });

  if (move.type === "call") {
    const ids = desk.open.filter((o) => o.event.check?.contact === move.contact).map((o) => o.event.id);
    return { ...desk, minute: desk.minute + 2, checked: [...new Set([...desk.checked, ...ids])] };
  }

  const item = desk.open.find((o) => o.event.id === move.event);
  const option = item?.event.options.find((o) => o.id === move.option);
  if (!item || !option) return desk;
  const next: Desk = {
    ...desk,
    open: desk.open.filter((o) => o !== item),
    log: [...desk.log, { at: desk.minute, event: item.event, option, checked: desk.checked.includes(item.event.id) }],
  };
  if (option.flag && !desk.flags.includes(option.flag)) {
    next.flags = [...desk.flags, option.flag];
    const caused = desk.consequences.filter((e) => e.after === option.flag);
    next.waiting = [...desk.waiting, ...caused.map((event) => ({ at: desk.minute + DELAY, event }))];
  }
  return deliver(next);
}

export const isOver = (desk: Desk) => !desk.waiting.length && !desk.open.length;

export interface Content { attacks: Record<Trick, [easy: ShiftEvent, hard: ShiftEvent]>; normal: ShiftEvent[]; invoices: ShiftEvent[]; consequences: ShiftEvent[] }
export interface Memory { runs: number; missed: Trick[]; hard: boolean; last?: { stopped: number; attacks: number }; best?: number }
export const FRESH: Memory = { runs: 0, missed: [], hard: false };

function shuffled<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Four attacks (the ones missed last time first) hidden among five ordinary jobs. */
export function buildShift(content: Content, memory: Memory, random: () => number = Math.random): Desk {
  const tricks = Object.keys(content.attacks) as Trick[];
  const order = [...memory.missed, ...shuffled(tricks.filter((t) => !memory.missed.includes(t)), random)].slice(0, 4);
  // The first shift uses the clearer version of each trick. Later shifts mix; a clean shift brings the subtle ones.
  const attacks = order.map((t) => content.attacks[t][memory.hard ? 1 : memory.runs === 0 ? 0 : Math.floor(random() * 2)]);
  const normal = [...shuffled(content.invoices, random).slice(0, 1), ...shuffled(content.normal, random).slice(0, 4)];
  // Something ordinary always comes first, so the shift does not open with an attack.
  const [first, ...rest] = shuffled(normal, random);
  let at = 0;
  const waiting = [first, ...shuffled([...rest, ...attacks], random)].map((event) => {
    at += 5 + Math.floor(random() * 5);
    const options = event.channel === "phone" ? shuffled(event.options, random) : event.options;
    return { at, event: { ...event, options } };
  });
  return deliver({ minute: 0, waiting, open: [], log: [], checked: [], flags: [], consequences: content.consequences });
}

export function summary(desk: Desk) {
  const attacks = desk.log.filter((l) => l.event.trick);
  const work = desk.log.filter((l) => !l.event.trick && !l.event.after);
  const recovered = desk.log.filter((l) => l.event.alarm && l.option.grade === "good").map((l) => l.event.after);
  return {
    attacks: attacks.length,
    stopped: attacks.filter((l) => l.option.grade !== "bad").length,
    reported: attacks.filter((l) => l.option.id === "report").length,
    missed: attacks.filter((l) => l.option.grade === "bad").map((l) => l.event.trick!),
    work: work.length,
    workDone: work.filter((l) => l.option.grade === "good").length,
    /** Money sent to a criminal. A fast recall request gives a chance, not a promise, so it still counts as at risk. */
    atRisk: desk.log.reduce((sum, l) => sum + (l.option.loss ?? 0), 0),
    contained: recovered.length,
  };
}

export const SHIELDS = 3;

/** Points, the run of good calls and the shields left, worked out from the choices so far. */
export function score(log: Desk["log"]) {
  let points = 0, streak = 0, shields = SHIELDS, gained = 0;
  for (const { event, option, checked } of log) {
    streak = option.grade === "good" ? streak + 1 : 0;
    gained = option.grade === "good" ? 100 * Math.min(streak, 3) : option.grade === "weak" ? 30 : 0;
    if (checked && option.grade !== "bad") gained += 50;   // checking first is the habit worth paying for
    if (event.trick && option.grade === "bad") shields = Math.max(0, shields - 1);
    if (event.alarm && option.grade === "good") shields = Math.min(SHIELDS, shields + 1);
    points += gained;
  }
  return { points, streak, shields, gained };
}

export function remember(memory: Memory, desk: Desk): Memory {
  const s = summary(desk);
  return { runs: memory.runs + 1, missed: s.missed, hard: s.missed.length === 0, last: { stopped: s.stopped, attacks: s.attacks }, best: Math.max(memory.best ?? 0, score(desk.log).points) };
}

export const clock = (minute: number) => `${9 + Math.floor(minute / 60)}:${String(minute % 60).padStart(2, "0")}`;

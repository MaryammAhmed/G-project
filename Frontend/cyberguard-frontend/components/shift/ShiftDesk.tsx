"use client";

/*
  THE SHIFT: a morning at a simulated work computer. Rules: lib/shift/engine.ts. Content: lib/shift/finance.ts.
  First time: story (Intro.tsx), one guided practice message, then the scored shift.
  Ordinary work and attacks arrive together, on the same buttons. Every choice is answered at once.
  ponytail: results stay in this browser. Save them on the server when managers need them in the report.
*/

import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import Link from "next/link";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import { useI18n } from "@/lib/i18n";
import { ensureAudio, sfx } from "@/lib/mission/audio";
import { buildShift, clock, FRESH, isOver, remember, score, SHIELDS, step, summary, type Channel, type Desk, type Memory, type Move, type Option, type Pair, type ShiftEvent, type Trick } from "@/lib/shift/engine";
import { CONTACTS, FINANCE, PRACTICE } from "@/lib/shift/finance";
import Guide, { useMusic, useVoice } from "./Guide";
import Intro from "./Intro";
import NightOffice from "./NightOffice";
import "./shift.css";

const KEY = "cg-shift";
type App = Channel | "records";
/** tips: what Bones says while this program is open, a new one after every choice. They never depend on the message, so they never give a fake away. */
const APPS: { id: App; icon: string; colour: string; name: Pair; tips: Pair[] }[] = [
  { id: "mail", icon: "✉️", colour: "#22d3ee", name: ["Mail", "البريد"], tips: [["Who sent it? Where does it want to take you?", "من أرسلها؟ وإلى أين تريد أن تأخذك؟"], ["Peek at the sender details. I never did, and now I have no nose.", "ألقِ نظرة على تفاصيل المرسل. أنا لم أفعل، والآن ليس لديّ أنف."], ["New mail! Read it slowly. Hurry is how they got me.", "بريد جديد! اقرأ على مهل، فالعجلة هي ما أوقعني."]] },
  { id: "chat", icon: "💬", colour: "#4ade80", name: ["Chat", "الدردشة"], tips: [["A name and a photo are easy to copy.", "من السهل نسخ الاسم والصورة."], ["Is that really them? You can call and ask.", "هل هذا هو فعلًا؟ يمكنك الاتصال والسؤال."], ["Ooh, a chat. What do they want from you?", "محادثة! ماذا يريدون منك؟"]] },
  { id: "phone", icon: "📞", colour: "#ec4899", name: ["Phone", "الهاتف"], tips: [["You can always hang up and call back.", "يمكنك دائمًا إنهاء المكالمة ومعاودة الاتصال."], ["Ring ring! Listen to what they ask for.", "رنّ رنّ! انتبه إلى ما يطلبونه."], ["A nice voice proves nothing. Take your time.", "الصوت اللطيف لا يثبت شيئًا. خذ وقتك."]] },
  { id: "records", icon: "📇", colour: "#f6c453", name: ["Directory", "الدليل"], tips: [["These numbers are the real ones.", "هذه هي الأرقام الحقيقية."], ["Smart! Who do you want to call?", "تصرّف ذكي! بمن تريد أن تتصل؟"], ["One call now beats a bad day later.", "مكالمة واحدة الآن خير من يوم سيئ لاحقًا."]] },
];
const TRICKS: Record<Trick, Pair> = {
  link: ["Fake sign-in page", "صفحة دخول مزيفة"],
  invoice: ["Changed bank account", "تغيير الحساب البنكي"],
  boss: ["Someone posing as the boss", "انتحال صفة المدير"],
  code: ["Asking for your sign-in code", "طلب رمز الدخول"],
  data: ["Asking for private staff data", "طلب بيانات الموظفين الخاصة"],
};

/** The guided practice, one small action at a time. `hint` names the thing that glows. */
const COACH: { hint: string; text: Pair }[] = [
  { hint: "details", text: ["This is a message. First, see who really sent it: press “sender details”.", "هذه رسالة. أولًا، اعرف من أرسلها فعلًا: اضغط «تفاصيل المرسل»."] },
  { hint: "link", text: ["Our company is harborfoods.example. This address is different! Now press “Where does it go?” to check the link safely.", "عنوان شركتنا harborfoods.example، وهذا العنوان مختلف! اضغط الآن «إلى أين يقود؟» لفحص الرابط بأمان."] },
  { hint: "records", text: ["Strange too. Let's ask someone we trust: open the Directory and call “IT and security”.", "غريب أيضًا. لنسأل جهة نثق بها: افتح «الدليل» واتصل بـ«التقنية والأمن»."] },
  { hint: "mail", text: ["They never sent it. It's a fake! Go back to Mail.", "لم يرسلوها. إنها مزيفة! عُد إلى البريد."] },
  { hint: "report", text: ["Now press “Report”. That protects you and warns everyone else.", "اضغط الآن «أبلغ». هكذا تحمي نفسك وتحذّر الجميع."] },
];
/** Bones at the other moments. Lists take turns. */
const HELLO: Pair = ["Psst! Over here! I'm Bones, I sit next to you. Press Start and I'll show you everything.", "بسست! أنا هنا! اسمي عظمة وأجلس بجانبك. اضغط «ابدأ النوبة» وسأريك كل شيء."];
const AGAIN: Pair = ["You're back! The criminals have been practising. Let's go get them.", "لقد عدت! المحتالون كانوا يتدربون. هيا بنا نكشفهم."];
const PANIC: Pair = ["Oh no, oh no! A mistake came back. Quick, what limits the damage?", "يا للهول! عاد إلينا خطأ سابق. بسرعة، ما الذي يحدّ من الضرر؟"];
const CHEER: Record<"caught" | Option["grade"], Pair[]> = {
  caught: [["Ha! Nice try, criminals!", "ها! محاولة فاشلة أيها المحتالون!"], ["Boom! They never saw you coming!", "رائع! لم يتوقعوا ذلك منك!"], ["Yes! I'd high-five you, but my hand falls off.", "نعم! كنت سأصافحك، لكن يدي ستسقط."]],
  good: [["Smooth! Next one.", "ممتاز! إلى التالي."], ["Look at you, getting things done!", "ما شاء الله، أنت تنجز العمل!"], ["Easy. You're good at this.", "سهلة. أنت بارع في هذا."]],
  weak: [["Hmm. Close!", "امم. اقتربت!"], ["Not bad, but I know you can do better.", "لا بأس، لكنك تستطيع أفضل من ذلك."]],
  bad: [["Ouch! I felt that in my bones.", "آخ! شعرت بها في عظامي."], ["Oh no! That's how I lost my skin.", "يا إلهي! هكذا فقدت جلدي."]],
};
const goodbye = (stopped: number): Pair => stopped === 4 ? ["All four! Nobody got past you. I'm so proud I could cry, if I had tears!", "الأربع كلها! لم يتجاوزك أحد. كدت أبكي من الفخر لو كانت لي دموع!"]
  : stopped > 1 ? [`You stopped ${stopped} of 4. Let's look at the ones that got away.`, `أوقفت ${stopped} من 4. لنلقِ نظرة على ما فاتك.`]
  : ["Tough morning! Now you know their tricks. Want to get them back?", "صباح صعب! لكنك تعرف حيلهم الآن. هل تريد الرد عليهم؟"];
/** Callers speak for themselves: only the words in quotes. Real and fake calls use the same voices, so the voice is never the clue. */
const spoken = (body: string) => /(?:^|\s)'([^]*)'(?=\s|$)/.exec(body)?.[1] ?? /«([^]*)»/.exec(body)?.[1] ?? body;
const voiceOf = (event: ShiftEvent) => (event.from[0].startsWith("Mona") ? 1.09 : 0.85);
const practiceDesk = (): Desk => ({ minute: 0, waiting: [], open: [{ at: 0, event: PRACTICE }], log: [], checked: [], flags: [], consequences: [] });

/** Web addresses stay in one piece and in the right order, also inside Arabic. */
const rich = (text: string) => text.split(/([\w-]+(?:\.[\w-]+)*\.example(?:\/\w+)?)/).map((part, i) => (i % 2 ? <bdi key={i} className="sh-addr">{part}</bdi> : part));

/** What the player reads right after a choice. */
function verdict(event: ShiftEvent, option: Option): { title: Pair; icon: string; tone: string } {
  if (option.grade === "good") return { icon: event.trick ? "🎯" : event.alarm ? "🧯" : "✅", tone: "#4ade80", title: event.trick ? ["You caught a fake!", "كشفت خدعة!"] : event.alarm ? ["Damage under control!", "تمت السيطرة على الضرر!"] : ["Good work!", "عمل جيد!"] };
  if (option.grade === "weak") return { icon: "🤔", tone: "#f6c453", title: event.trick ? ["Safe, but you can do better", "أنت بأمان، لكن هناك ما هو أفضل"] : ["Not quite", "ليس تمامًا"] };
  return { icon: "💥", tone: "#ff7b88", title: event.trick ? ["They got through!", "نجحت خدعتهم!"] : ["That made it worse", "ازداد الأمر سوءًا"] };
}
const RANKS: Pair[] = [["Rookie", "مبتدئ"], ["Rookie", "مبتدئ"], ["On guard", "يقِظ"], ["Sharp eye", "عين ثاقبة"], ["Human firewall", "جدار حماية بشري"]];
const colour = (c: string) => ({ "--c": c }) as CSSProperties;
/** A sender's picture: first letter on a colour that always belongs to that name. */
function Face({ name, seed }: { name: string; seed: string }) {
  const hue = [...seed].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 360, 7);
  return <span className="sh-who" style={{ "--h": hue } as CSSProperties} aria-hidden="true">{[...name][0]}</span>;
}

function readMemory(raw: string): Memory {
  try {
    const m = JSON.parse(raw) as Memory;
    if (typeof m.runs === "number" && Array.isArray(m.missed)) return { ...FRESH, ...m, missed: m.missed.filter((t) => t in TRICKS) };
  } catch { /* damaged or empty: start fresh */ }
  return FRESH;
}
const rawMemory = () => { try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; } };
const watchStorage = (update: () => void) => { window.addEventListener("storage", update); return () => window.removeEventListener("storage", update); };

export default function ShiftDesk() {
  const { locale } = useI18n();
  const ar = locale === "ar";
  const tx = (pair: Pair) => pair[ar ? 1 : 0];
  const money = (n: number) => `$${n.toLocaleString("en-US")}`;

  const memory = readMemory(useSyncExternalStore(watchStorage, rawMemory, () => ""));
  const [before, setBefore] = useState<Memory>(FRESH);   // memory as it was when this shift started
  const [desk, setDesk] = useState<Desk | null>(null);
  const [app, setApp] = useState<App>("mail");
  const [picked, setPicked] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
  const [linkShown, setLinkShown] = useState(false);
  const [page, setPage] = useState(false);
  const [called, setCalled] = useState<{ id: string; says: Pair[] } | null>(null);
  const [story, setStory] = useState(false);
  const [coach, setCoach] = useState<number | null>(null);   // step of the guided practice; null in a real shift
  const [result, setResult] = useState<{ event: ShiftEvent; option: Option } | null>(null);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(true);
  const [again, setAgain] = useState(0);   // goes up when the player presses Bones to hear the line again

  const practising = coach !== null;
  const over = !!desk && isOver(desk) && !result;
  const running = !!desk && !over && !paused && !result && !practising;
  const hint = (name: string) => (practising && COACH[coach].hint === name ? "sh-hint" : "");
  const learn = (at: number) => setCoach((c) => (c === at ? c + 1 : c));
  const game = score(desk?.log ?? []);
  const caught = desk ? summary(desk).stopped : 0;
  const newest = desk?.open.at(-1)?.event;
  const total = desk ? desk.log.length + desk.open.length + desk.waiting.length : 1;
  const progress = desk ? desk.log.length / total : 0;
  const alarm = desk?.open.find((o) => o.event.alarm)?.event;

  // What Bones says now. After a choice the voice also explains why.
  const turn = <T,>(list: T[]) => list[(desk?.log.length ?? 0) % list.length];
  const mood = result ? (result.option.grade === "bad" ? "breach" : result.option.grade === "good" ? "safe" : "alert") : !desk || over ? "safe" : alarm ? "breach" : "alert";
  const line = tx(!desk ? (memory.runs ? AGAIN : HELLO)
    : result ? turn(CHEER[result.event.trick && result.option.grade === "good" ? "caught" : result.option.grade])
    : over ? goodbye(caught)
    : practising ? COACH[coach].text
    : alarm ? PANIC
    : turn(APPS.find((a) => a.id === app)!.tips));
  const caller = !result && !paused && app === "phone" ? desk?.open.find((o) => o.event.id === picked && o.event.channel === "phone")?.event : undefined;
  useVoice(!sound || paused || story ? null : result ? `${line} ${tx(result.option.why)}` : caller ? spoken(tx(caller.body)) : line, caller ? voiceOf(caller) : 1, again);
  useMusic(!sound || paused || story || !desk ? null : over ? "sealed" : practising ? "lab" : alarm ? "arena" : progress < 0.5 ? "room" : "network");
  const poke = { onPoke: () => setAgain(again + 1), poke: tx(["Hear it again", "اسمعها مجددًا"]) };

  // One office minute per second.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => { if (!document.hidden) setDesk((d) => d && step(d, { type: "tick" })); }, 1000);
    return () => clearInterval(id);
  }, [running]);

  // A sound for every arrival.
  const newestId = newest?.id;
  useEffect(() => {
    if (newestId && sound) sfx(newest?.alarm || newest?.channel === "phone" ? "buzz" : "tick");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per arrival
  }, [newestId]);

  function open(event: ShiftEvent | undefined) {
    setPicked(event?.id ?? null);
    setDetails(false); setLinkShown(false); setPage(false);
    if (event) setApp(event.channel);
  }

  function practise() {
    ensureAudio();
    setStory(false); setCoach(0); setDesk(practiceDesk()); setCalled(null); setResult(null); setPaused(false);
    open(PRACTICE);
  }

  function start() {
    ensureAudio();
    setStory(false); setCoach(null); setResult(null);
    const first = buildShift(FINANCE, memory);
    setBefore(memory); setDesk(first); setCalled(null); setPaused(false);
    open(first.open[0]?.event);
  }

  function move(m: Move) {
    if (!desk) return;
    const next = step(desk, m);
    setDesk(next);
    return next;
  }

  /** Close the answer card. A practice that went wrong is simply tried again. */
  function carryOn() {
    const done = practising && result?.option.grade === "good";
    setResult(null);
    if (done) start();
    else if (practising) open(PRACTICE);
    else if (desk && isOver(desk) && sound) sfx("win");
  }

  function choose(event: ShiftEvent, option: Option) {
    if (sound) sfx(option.grade === "good" ? (event.trick ? "unlock" : "good") : option.grade === "bad" ? (event.trick ? "laugh" : "bad") : "tick");
    setResult({ event, option });
    if (practising) return;
    const next = move({ type: "choose", event: event.id, option: option.id });
    if (!next) return;
    open(next.open.find((o) => o.event.alarm)?.event ?? next.open.find((o) => o.event.channel === app)?.event ?? next.open[0]?.event);
    if (isOver(next)) {
      try { localStorage.setItem(KEY, JSON.stringify(remember(before, next))); } catch { /* private mode: play still works */ }
    }
  }

  function call(id: string) {
    const says = desk?.open.flatMap((o) => (o.event.check?.contact === id ? [o.event.check.says] : [])) ?? [];
    setCalled({ id, says: says.length ? says : [["Hello! Nothing new from us today.", "مرحبًا! لا جديد لدينا اليوم."]] });
    move({ type: "call", contact: id });
    if (id === "it") learn(2);
  }

  const bar = (
    <header className="sh-bar">
      <strong className="sh-kick">HARBOR FOODS</strong>
      {practising && <button type="button" className="sh-btn" onClick={start}>{tx(["Skip practice", "تخطَّ التدريب"])}</button>}
      {desk && !over && !practising && (
        <>
          <span className="sh-clock tabular-nums" dir="ltr">{clock(desk.minute)}</span>
          <span className="sh-day" role="progressbar" aria-label={tx(["Shift progress", "التقدم في النوبة"])} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><i style={{ width: `${progress * 100}%` }} /></span>
          <span className="sh-hud" role="img" aria-label={tx([`${game.shields} of ${SHIELDS} shields left`, `بقي ${game.shields} من ${SHIELDS} دروع`])}>{Array.from({ length: SHIELDS }, (_, i) => <i key={i} className={i < game.shields ? "" : "gone"}>🛡️</i>)}</span>
          <span className="sh-hud">🎯 {tx(["Fakes caught", "خدع كُشفت"])} <b dir="ltr">{caught}/4</b></span>
          <span className="sh-hud">⭐ <b>{game.points}</b>{game.streak > 1 && <em key={game.streak} className="sh-new" dir="ltr">🔥 ×{Math.min(game.streak, 3)}</em>}</span>
          <button type="button" className="sh-btn" aria-label={paused ? tx(["Resume", "استئناف"]) : tx(["Pause", "إيقاف مؤقت"])} onClick={() => setPaused(!paused)}>{paused ? "▶" : "⏸"}</button>
        </>
      )}
      <span className="ms-auto flex items-center gap-3">
        <button type="button" className="sh-btn" aria-pressed={sound} aria-label={tx(["Sound", "الصوت"])} onClick={() => setSound(!sound)}>{sound ? "🔊" : "🔇"}</button>
        <Link href="/map" className="sh-btn">{tx(["Map", "الخريطة"])}</Link>
        <LanguageSwitcher />
      </span>
    </header>
  );

  /* ---------------------------------------------------------------- before the shift */
  if (!desk) {
    return (
      <div className="sh">
        <NightOffice />
        {bar}
        <main className="sh-scroll">
          {story ? <Intro tx={tx} sound={sound} onDone={practise} /> : <div className="sh-paper sh-card sh-new space-y-5">
            <p className="sh-kick">{tx(["Finance desk · about 6 minutes", "مكتب المالية · نحو 6 دقائق"])}</p>
            <h1 className="sh-title">{tx(["Your morning at Harbor Foods", "صباحك في هاربر فودز"])}</h1>
            <p className="max-w-prose text-lg">{tx(["The realms teach you the criminals' tricks. Here you face them for real, on an ordinary work day. Can you catch all 4 fakes?", "العوالم تعلّمك حيل المحتالين. وهنا تواجهها فعليًا في يوم عمل عادي. هل يمكنك كشف الخدع الأربع كلها؟"])}</p>
            {memory.last && (
              <p className="sh-box">
                {tx([`Last shift: you stopped ${memory.last.stopped} of ${memory.last.attacks} attacks.`, `نوبتك السابقة: أوقفت ${memory.last.stopped} من ${memory.last.attacks} هجمات.`])}{" "}
                {memory.missed.length ? tx(["The tricks you missed will be back, in some form.", "الحيل التي فاتتك ستعود بشكل ما."]) : tx(["Clean work. Today they are harder to spot.", "عمل نظيف. اليوم سيكون كشفها أصعب."])}
                {!!memory.best && <strong> 🏆 {tx(["Best score", "أفضل نتيجة"])}: {memory.best}</strong>}
              </p>
            )}
            <Guide row mood={mood} line={line} {...poke}>{line}</Guide>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="sh-btn main px-8 text-xl" onClick={memory.runs ? start : () => setStory(true)}>{tx(["Start the shift", "ابدأ النوبة"])}</button>
              {memory.runs > 0 && <button type="button" className="sh-btn" onClick={() => setStory(true)}>{tx(["How to play", "طريقة اللعب"])}</button>}
            </div>
          </div>}
        </main>
      </div>
    );
  }

  /* ---------------------------------------------------------------- after the shift */
  if (over) {
    const s = summary(desk);
    const tiles: [Pair, string][] = [
      [["Attacks stopped", "هجمات أوقفتها"], `${s.stopped} / ${s.attacks}`],
      [["Reported to security", "أبلغت عنها"], `${s.reported} / ${s.attacks}`],
      [["Work finished", "عمل أنجزته"], `${s.workDone} / ${s.work}`],
      [["Money put at risk", "أموال تعرضت للخطر"], money(s.atRisk)],
    ];
    return (
      <div className="sh">
        <NightOffice progress={1} />
        {bar}
        <main className="sh-scroll">
          <div className="sh-paper sh-card space-y-5">
            <p className="sh-kick">🛡️ {tx(["Your rank", "رتبتك"])}: {tx(RANKS[s.stopped] ?? RANKS[0])}</p>
            <p className="text-2xl font-black">⭐ {tx(["Score", "النتيجة"])}: {game.points}{game.points > (before.best ?? 0) && <span className="ms-3 text-[#f6c453]">🏆 {tx(["New best!", "رقم قياسي جديد!"])}</span>}</p>
            <h1 className="sh-title">{s.missed.length ? tx(["Shift over. Here is how it happened.", "انتهت النوبة. هكذا جرت الأمور."]) : tx(["Shift over. Nobody got past you.", "انتهت النوبة. لم يتجاوزك أحد."])}</h1>
            <Guide row mood={mood} line={line} {...poke}>{line}</Guide>
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {tiles.map(([label, value]) => (
                <div key={label[0]} className="sh-box sh-new"><dt style={{ color: "var(--dim)" }}>{tx(label)}</dt><dd className="text-3xl font-black"><span dir="ltr">{value}</span></dd></div>
              ))}
            </dl>
            {before.last && <p className="font-semibold">{tx([`Attacks stopped last time: ${before.last.stopped} of ${before.last.attacks}. This time: ${s.stopped} of ${s.attacks}.`, `الهجمات التي أوقفتها في المرة السابقة: ${before.last.stopped} من ${before.last.attacks}. هذه المرة: ${s.stopped} من ${s.attacks}.`])}</p>}
            <h2 className="text-xl font-bold">{tx(["Your morning, replayed", "إعادة عرض صباحك"])}</h2>
            <ol className="sh-line space-y-4">
              {desk.log.map(({ at, event, option, checked }) => {
                const best = event.options.find((o) => o.grade === "good")!;
                const [icon, tone, word]: [string, string, Pair] = option.grade === "good" ? ["✔", "#4ade80", ["Good call", "تصرف صحيح"]] : option.grade === "weak" ? ["▲", "#f6c453", ["Could be better", "يمكن أن يكون أفضل"]] : ["✖", "#ff7b88", ["This one hurt", "هذه أضرّت"]];
                return (
                  <li key={event.id} className="sh-box" style={colour(tone)}>
                    <span className="sh-dot" aria-hidden="true">{icon}</span>
                    <p className="flex flex-wrap items-baseline gap-x-3"><span className="tabular-nums" dir="ltr">{clock(at)}</span><strong>{tx(event.from)}: {tx(event.subject)}</strong><span className="font-bold" style={{ color: tone }}>{tx(word)}</span></p>
                    <p>{tx(["You chose", "اخترت"])}: <strong>{tx(option.label)}</strong>{checked && <> · {tx(["you called to check", "اتصلت للتأكد"])}</>}</p>
                    <p><strong>{event.trick ? `${tx(["Attack", "هجوم"])}: ${tx(TRICKS[event.trick])}. ` : event.after ? "" : `${tx(["Ordinary work", "عمل عادي"])}. `}</strong>{rich(tx(event.clue))}</p>
                    <p>{rich(tx(option.why))}</p>
                    {option.grade !== "good" && <p>{tx(["Better", "الأفضل"])}: <strong>{tx(best.label)}</strong></p>}
                    {event.source && <p className="text-sm" style={{ color: "var(--dim)" }}>{tx(["Based on", "المصدر"])}: <bdi>{event.source}</bdi></p>}
                  </li>
                );
              })}
            </ol>
            <div className="flex flex-wrap gap-3 pb-8">
              <button type="button" className="sh-btn main" onClick={start}>{tx(["Work another shift", "اعمل نوبة أخرى"])}</button>
              <Link href="/map" className="sh-btn">{tx(["Back to the map", "العودة إلى الخريطة"])}</Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  /* ---------------------------------------------------------------- at the desk */
  const items = desk.open.filter((o) => o.event.channel === app);
  const current = items.find((o) => o.event.id === picked)?.event;
  const supplier = current?.invoice && CONTACTS.find((c) => c.id === current.invoice!.supplier);

  return (
    <div className={`sh ${alarm ? "alarm" : ""}`}>
      <NightOffice progress={progress} />
      {bar}
      <h1 className="sr-only">{tx(["Your work computer", "حاسوب عملك"])}</h1>
      {alarm && <p role="alert" className="px-4 pt-3 text-center text-lg font-bold">⚠ {tx(["Something you did this morning has come back", "شيء فعلته هذا الصباح عاد إليك"])}</p>}
      <div className="sh-stage">
      <main className="sh-main" inert={paused || !!result}>
        <nav className="sh-apps" aria-label={tx(["Programs", "البرامج"])}>
          {APPS.map((a) => {
            const count = desk.open.filter((o) => o.event.channel === a.id).length;
            return (
              <button key={a.id} type="button" className={`sh-app ${hint(a.id)} ${a.id === "phone" && count ? "sh-ring" : ""}`} aria-pressed={app === a.id} style={colour(a.colour)}
                onClick={() => { setApp(a.id); open(desk.open.find((o) => o.event.channel === a.id)?.event); setApp(a.id); if (a.id === "mail") learn(3); }}>
                <span aria-hidden="true">{a.icon}</span><span>{tx(a.name)}</span>
                {count > 0 && <span className="sh-count">{count}<span className="sr-only"> {tx(["waiting", "في الانتظار"])}</span></span>}
              </button>
            );
          })}
        </nav>

        {app === "records" ? (
          <section className="sh-list wide lg:col-span-2" style={{ gridColumn: "2 / -1" }} aria-label={tx(["Company directory", "دليل الشركة"])}>
            <p className="px-4 pt-3" style={{ color: "var(--dim)" }}>{tx(["Saved by the company. Safe to use when you want to check something.", "محفوظ لدى الشركة، ويمكنك الاعتماد عليه للتأكد."])}</p>
            <ul className="grid gap-3 p-4 md:grid-cols-2">
              {CONTACTS.map((c) => (
                <li key={c.id} className="sh-box">
                  <strong>{tx(c.name)}</strong> <span style={{ color: "var(--dim)" }}>· {tx(c.role)}</span>
                  <p><bdi>{c.phone}</bdi>{c.account && <> · {tx(["account", "الحساب"])} <bdi>{c.account}</bdi></>}</p>
                  <button type="button" className={`sh-btn mt-2 ${c.id === "it" ? hint("records") : ""}`} onClick={() => call(c.id)}>📞 {tx(["Call", "اتصل"])}</button>
                  {called?.id === c.id && <div role="status">{called.says.map((line) => <p key={line[0]} className="sh-new mt-2 font-medium">“{tx(line)}”</p>)}</div>}
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <>
            <section className="sh-list" aria-label={tx(["Waiting for you", "في انتظارك"])}>
              {!items.length && <p className="p-4" style={{ color: "var(--dim)" }}>{tx(["Nothing here right now.", "لا شيء هنا الآن."])}</p>}
              {items.map(({ at, event }) => (
                <button key={event.id} type="button" className="sh-item sh-new" aria-current={event.id === current?.id} onClick={() => open(event)}>
                  <Face name={tx(event.from)} seed={event.from[0]} />
                  <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-2"><strong>{tx(event.from)}</strong><span className="tabular-nums text-sm" dir="ltr">{clock(at)}</span></span>
                  <span className="block" style={{ color: "var(--dim)" }}>{tx(event.subject)}</span>
                  </span>
                </button>
              ))}
            </section>
            <section className="sh-read" aria-label={tx(["Message", "الرسالة"])}>
              {!current ? <p style={{ color: "var(--dim)" }}>{tx(["Choose something from the list.", "اختر شيئًا من القائمة."])}</p> : page && current.link ? (
                <div className="sh-new space-y-4">
                  <p className="sh-box flex items-center gap-2 font-mono">🔒 <bdi className="break-all">https://{current.link.url}</bdi></p>
                  <div className="sh-box space-y-3 text-center" style={{ padding: "2.5rem 1rem" }}>
                    <h2 className="text-xl font-bold">{tx(current.link.page)}</h2>
                    {current.trick && <p style={{ color: "var(--dim)" }}><bdi>you@harborfoods.example</bdi> · ••••••••••••</p>}
                    <div className="flex flex-wrap justify-center gap-3">
                      {current.options.filter((o) => o.onPage).map((o) => <button key={o.id} type="button" className="sh-btn main" onClick={() => choose(current, o)}>{tx(o.label)}</button>)}
                      <button type="button" className="sh-btn" onClick={() => setPage(false)}>{tx(["Close the page", "أغلق الصفحة"])}</button>
                    </div>
                  </div>
                </div>
              ) : (
                <article key={current.id} className={`sh-new space-y-4 sh-${current.channel}`}>
                  {current.channel === "phone" && <p className="sh-face" aria-hidden="true">👤</p>}
                  <header>
                    <h2 className="text-xl font-bold">{tx(current.subject)}</h2>
                    <p>{tx(current.from)} <button type="button" className={`underline ${hint("details")}`} style={{ minHeight: "2rem", color: "var(--dim)" }} aria-expanded={details} onClick={() => { setDetails(!details); learn(0); }}>{tx(["sender details", "تفاصيل المرسل"])}</button></p>
                    {details && <p className="sh-box"><bdi className="break-all">{current.address}</bdi></p>}
                  </header>
                  <p className="sh-body max-w-prose text-lg">{tx(current.body)}</p>
                  {current.invoice && supplier && (
                    <dl className="sh-box grid max-w-md grid-cols-2 gap-1">
                      <dt>{tx(["Supplier", "المورّد"])}</dt><dd className="font-semibold">{tx(supplier.name)}</dd>
                      <dt>{tx(["Amount", "المبلغ"])}</dt><dd className="font-semibold"><bdi>{money(current.invoice.amount)}</bdi></dd>
                      <dt>{tx(["Pay into account", "الحساب المستلم"])}</dt><dd className="font-semibold"><bdi>{current.invoice.account}</bdi></dd>
                    </dl>
                  )}
                  {current.link && (
                    <div className="flex flex-wrap items-center gap-3">
                      <button type="button" className="sh-btn main" onClick={() => setPage(true)}>{tx(current.link.label)}</button>
                      <button type="button" className={`sh-btn ${hint("link")}`} aria-expanded={linkShown} onClick={() => { setLinkShown(!linkShown); learn(1); }}>{tx(["Where does it go?", "إلى أين يقود؟"])}</button>
                      {linkShown && <bdi className="sh-box break-all">{current.link.url}</bdi>}
                    </div>
                  )}
                  <div className="sh-acts">
                    {current.options.filter((o) => !o.onPage).map((o) => <button key={o.id} type="button" className={`sh-btn ${hint(o.id)}`} onClick={() => choose(current, o)}>{tx(o.label)}</button>)}
                  </div>
                </article>
              )}
            </section>
          </>
        )}
      </main>
      <aside className={`sh-pal ${practising ? "coach" : ""} ${result ? "invisible" : ""}`} inert={!!result} aria-label={tx(["Bones, your guide", "عظمة، مرشدك"])} aria-live={practising ? "polite" : "off"}>
        <Guide mood={mood} line={line} {...poke}>{practising && <b className="block" style={{ color: "#67e8f9" }}>{tx(["Practice", "تدريب"])} <span dir="ltr">{coach + 1}/{COACH.length}</span></b>}{rich(line)}</Guide>
      </aside>
      </div>
      {result && (() => {
        const { event, option } = result;
        const v = verdict(event, option);
        return (
          <div className={`sh-veil ${option.grade}`}>
            {event.trick && option.grade === "good" && <div className="sh-party" aria-hidden="true">{Array.from({ length: 36 }, (_, i) => <i key={i} style={{ "--x": `${(i * 37) % 100}%`, "--t": `${(i * 53) % 90 / 100}s`, "--h": (i * 67) % 360 } as CSSProperties} />)}</div>}
            <div role="dialog" aria-modal="true" aria-labelledby="sh-verdict" className="sh-card sh-result" style={colour(v.tone)}>
              <Guide row mood={mood} line={line}>{line}</Guide>
              <h2 id="sh-verdict" className="text-3xl font-black" style={{ color: v.tone }}><span aria-hidden="true">{v.icon}</span> {tx(v.title)}</h2>
              {!practising && <p className="text-xl font-bold">{game.gained > 0 && <span dir="ltr">+{game.gained} ⭐</span>}{event.trick && option.grade === "bad" && <span> 🛡️ {tx(["You lost a shield", "خسرت درعًا"])}</span>}{event.alarm && option.grade === "good" && <span> 🛡️ {tx(["Shield repaired", "أُصلح الدرع"])}</span>}</p>}
              <p style={{ color: "var(--dim)" }}>{tx(option.done)}</p>
              <p className="text-lg">{rich(tx(option.why))}</p>
              {event.trick && <p className="sh-box">🔎 <strong>{tx(["The clue", "الدليل على الخدعة"])}:</strong> {rich(tx(event.clue))}</p>}
              <button type="button" autoFocus className="sh-btn main px-10 text-lg" onClick={carryOn}>{!practising ? tx(["Next", "التالي"]) : option.grade === "good" ? tx(["I'm ready. Start!", "أنا مستعد. ابدأ!"]) : tx(["Try again", "حاول مجددًا"])}</button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

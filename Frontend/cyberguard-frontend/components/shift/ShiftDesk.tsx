"use client";

/*
  THE SHIFT: a morning at a simulated work computer. Rules: lib/shift/engine.ts. Content: lib/shift/finance.ts.
  Nothing says "this is a test": ordinary work and attacks arrive together, on the same buttons.
  ponytail: results stay in this browser. Save them on the server when managers need them in the report.
*/

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import { useI18n } from "@/lib/i18n";
import { ensureAudio, sfx } from "@/lib/mission/audio";
import { buildShift, clock, FRESH, isOver, remember, step, summary, type Channel, type Desk, type Memory, type Move, type Option, type Pair, type ShiftEvent, type Trick } from "@/lib/shift/engine";
import { CONTACTS, FINANCE } from "@/lib/shift/finance";
import "./shift.css";

const KEY = "cg-shift";
type App = Channel | "records";
const APPS: { id: App; icon: string; name: Pair }[] = [
  { id: "mail", icon: "✉️", name: ["Mail", "البريد"] },
  { id: "chat", icon: "💬", name: ["Chat", "الدردشة"] },
  { id: "phone", icon: "📞", name: ["Phone", "الهاتف"] },
  { id: "records", icon: "📇", name: ["Directory", "الدليل"] },
];
const TRICKS: Record<Trick, Pair> = {
  link: ["Fake sign-in page", "صفحة دخول مزيفة"],
  invoice: ["Changed bank account", "تغيير الحساب البنكي"],
  boss: ["Someone posing as the boss", "انتحال صفة المدير"],
  code: ["Asking for your sign-in code", "طلب رمز الدخول"],
  data: ["Asking for private staff data", "طلب بيانات الموظفين الخاصة"],
};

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
  const [toast, setToast] = useState<Pair | null>(null);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(true);

  const over = !!desk && isOver(desk);
  const running = !!desk && !over && !paused;
  const newest = desk?.open.at(-1)?.event;
  const alarm = desk?.open.find((o) => o.event.alarm)?.event;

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

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(id);
  }, [toast]);

  function open(event: ShiftEvent | undefined) {
    setPicked(event?.id ?? null);
    setDetails(false); setLinkShown(false); setPage(false);
    if (event) setApp(event.channel);
  }

  function start() {
    ensureAudio();
    const first = buildShift(FINANCE, memory);
    setBefore(memory); setDesk(first); setCalled(null); setToast(null); setPaused(false);
    open(first.open[0]?.event);
  }

  function move(m: Move) {
    if (!desk) return;
    const next = step(desk, m);
    setDesk(next);
    return next;
  }

  function choose(event: ShiftEvent, option: Option) {
    const next = move({ type: "choose", event: event.id, option: option.id });
    if (!next) return;
    setToast(option.done);
    open(next.open.find((o) => o.event.alarm)?.event ?? next.open.find((o) => o.event.channel === app)?.event ?? next.open[0]?.event);
    if (isOver(next)) {
      try { localStorage.setItem(KEY, JSON.stringify(remember(before, next))); } catch { /* private mode: play still works */ }
      if (sound) sfx("win");
    }
  }

  function call(id: string) {
    const says = desk?.open.flatMap((o) => (o.event.check?.contact === id ? [o.event.check.says] : [])) ?? [];
    setCalled({ id, says: says.length ? says : [["Hello! Nothing new from us today.", "مرحبًا! لا جديد لدينا اليوم."]] });
    move({ type: "call", contact: id });
  }

  const bar = (
    <header className="sh-bar">
      <strong>Harbor Foods</strong>
      {desk && !over && (
        <>
          <span className="tabular-nums" dir="ltr">🕘 {clock(desk.minute)}</span>
          <button type="button" className="sh-btn" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? tx(["▶ Resume", "▶ استئناف"]) : tx(["⏸ Pause", "⏸ إيقاف مؤقت"])}</button>
          <button type="button" className="sh-btn" aria-pressed={sound} onClick={() => setSound(!sound)}>{sound ? tx(["🔊 Sound on", "🔊 الصوت مفعّل"]) : tx(["🔇 Sound off", "🔇 الصوت متوقف"])}</button>
        </>
      )}
      <span className="ms-auto flex items-center gap-3">
        <Link href="/map" className="sh-btn">{tx(["Map", "الخريطة"])}</Link>
        <LanguageSwitcher />
      </span>
    </header>
  );

  /* ---------------------------------------------------------------- before the shift */
  if (!desk) {
    return (
      <div className="sh">
        {bar}
        <main className="sh-scroll">
          <div className="sh-paper sh-box space-y-4" style={{ background: "var(--win)", padding: "clamp(1.25rem, 4vw, 2.5rem)" }}>
            <p className="font-semibold" style={{ color: "var(--dim)" }}>{tx(["Finance desk · about 6 minutes", "مكتب المالية · نحو 6 دقائق"])}</p>
            <h1 className="text-3xl font-bold">{tx(["Your morning at Harbor Foods", "صباحك في هاربر فودز"])}</h1>
            <p>{tx(["You pay invoices and answer colleagues. Messages and calls come in while you work. Most are ordinary. A few are from criminals, and nobody will tell you which.", "مهمتك دفع الفواتير والرد على الزملاء. تصلك رسائل ومكالمات أثناء العمل. معظمها عادي، وبعضها من محتالين، ولن يخبرك أحد أيها."])}</p>
            <ul className="list-disc space-y-1 ps-6">
              <li>{tx(["Deal with everything that lands on your desk.", "تعامل مع كل ما يصل إلى مكتبك."])}</li>
              <li>{tx(["Not sure? Look at the sender, check the link, or call someone from the directory.", "لست متأكدًا؟ انظر إلى المرسل، أو افحص الرابط، أو اتصل بشخص من الدليل."])}</li>
              <li>{tx(["What you do now can come back later in the morning.", "ما تفعله الآن قد يعود إليك لاحقًا هذا الصباح."])}</li>
            </ul>
            {memory.last && (
              <p className="sh-box">
                {tx([`Last shift: you stopped ${memory.last.stopped} of ${memory.last.attacks} attacks.`, `نوبتك السابقة: أوقفت ${memory.last.stopped} من ${memory.last.attacks} هجمات.`])}{" "}
                {memory.missed.length ? tx(["The tricks you missed will be back, in some form.", "الحيل التي فاتتك ستعود بشكل ما."]) : tx(["Clean work. Today they are harder to spot.", "عمل نظيف. اليوم سيكون كشفها أصعب."])}
              </p>
            )}
            <button type="button" className="sh-btn main text-lg" onClick={start}>{tx(["Start the shift", "ابدأ النوبة"])}</button>
          </div>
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
        {bar}
        <main className="sh-scroll">
          <div className="sh-paper space-y-5">
            <h1 className="text-3xl font-bold">{s.missed.length ? tx(["Shift over. Here is how it happened.", "انتهت النوبة. هكذا جرت الأمور."]) : tx(["Shift over. Nobody got past you.", "انتهت النوبة. لم يتجاوزك أحد."])}</h1>
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {tiles.map(([label, value]) => (
                <div key={label[0]} className="sh-box" style={{ background: "var(--win)" }}><dt style={{ color: "var(--dim)" }}>{tx(label)}</dt><dd className="text-2xl font-bold"><span dir="ltr">{value}</span></dd></div>
              ))}
            </dl>
            {before.last && <p className="font-semibold">{tx([`Attacks stopped last time: ${before.last.stopped} of ${before.last.attacks}. This time: ${s.stopped} of ${s.attacks}.`, `الهجمات التي أوقفتها في المرة السابقة: ${before.last.stopped} من ${before.last.attacks}. هذه المرة: ${s.stopped} من ${s.attacks}.`])}</p>}
            <h2 className="text-xl font-bold">{tx(["Your morning, replayed", "إعادة عرض صباحك"])}</h2>
            <ol className="space-y-3">
              {desk.log.map(({ at, event, option, checked }) => {
                const best = event.options.find((o) => o.grade === "good")!;
                const [icon, colour, word]: [string, string, Pair] = option.grade === "good" ? ["✔", "#15803d", ["Good call", "تصرف صحيح"]] : option.grade === "weak" ? ["▲", "#a14a00", ["Could be better", "يمكن أن يكون أفضل"]] : ["✖", "#b91c36", ["This one hurt", "هذه أضرّت"]];
                return (
                  <li key={event.id} className="sh-box" style={{ background: "var(--win)", borderInlineStart: `5px solid ${colour}` }}>
                    <p className="flex flex-wrap items-baseline gap-x-3"><span className="tabular-nums" dir="ltr">{clock(at)}</span><strong>{tx(event.from)}: {tx(event.subject)}</strong><span className="font-bold" style={{ color: colour }}>{icon} {tx(word)}</span></p>
                    <p>{tx(["You chose", "اخترت"])}: <strong>{tx(option.label)}</strong>{checked && <> · {tx(["you called to check", "اتصلت للتأكد"])}</>}</p>
                    <p><strong>{event.trick ? `${tx(["Attack", "هجوم"])}: ${tx(TRICKS[event.trick])}. ` : event.after ? "" : `${tx(["Ordinary work", "عمل عادي"])}. `}</strong>{tx(event.clue)}</p>
                    <p>{tx(option.why)}</p>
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
      {bar}
      <h1 className="sr-only">{tx(["Your work computer", "حاسوب عملك"])}</h1>
      {alarm && <p role="alert" className="px-4 pt-3 text-center text-lg font-bold">⚠ {tx(["Something you did this morning has come back", "شيء فعلته هذا الصباح عاد إليك"])}</p>}
      <main className="sh-main" inert={paused}>
        <nav className="sh-apps" aria-label={tx(["Programs", "البرامج"])}>
          {APPS.map((a) => {
            const count = desk.open.filter((o) => o.event.channel === a.id).length;
            return (
              <button key={a.id} type="button" className={`sh-app ${a.id === "phone" && count ? "sh-ring" : ""}`} aria-pressed={app === a.id}
                onClick={() => { setApp(a.id); open(desk.open.find((o) => o.event.channel === a.id)?.event); setApp(a.id); }}>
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
                  <button type="button" className="sh-btn mt-2" onClick={() => call(c.id)}>📞 {tx(["Call", "اتصل"])}</button>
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
                  <span className="flex justify-between gap-2"><strong>{tx(event.from)}</strong><span className="tabular-nums text-sm" dir="ltr">{clock(at)}</span></span>
                  <span className="block" style={{ color: "var(--dim)" }}>{tx(event.subject)}</span>
                </button>
              ))}
            </section>
            <section className="sh-read" aria-label={tx(["Message", "الرسالة"])}>
              {!current ? <p style={{ color: "var(--dim)" }}>{tx(["Choose something from the list.", "اختر شيئًا من القائمة."])}</p> : page && current.link ? (
                <div className="sh-new space-y-4">
                  <p className="sh-box flex items-center gap-2">🔒 <bdi className="break-all">https://{current.link.url}</bdi></p>
                  <div className="sh-box space-y-3 text-center" style={{ background: "var(--win)", padding: "2rem 1rem" }}>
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
                    <p>{tx(current.from)} <button type="button" className="underline" style={{ minHeight: "2rem", color: "var(--dim)" }} aria-expanded={details} onClick={() => setDetails(!details)}>{tx(["sender details", "تفاصيل المرسل"])}</button></p>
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
                      <button type="button" className="sh-btn" aria-expanded={linkShown} onClick={() => setLinkShown(!linkShown)}>{tx(["Where does it go?", "إلى أين يقود؟"])}</button>
                      {linkShown && <bdi className="sh-box break-all">{current.link.url}</bdi>}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-3 border-t pt-4" style={{ borderColor: "var(--line)" }}>
                    {current.options.filter((o) => !o.onPage).map((o) => <button key={o.id} type="button" className="sh-btn" onClick={() => choose(current, o)}>{tx(o.label)}</button>)}
                  </div>
                </article>
              )}
            </section>
          </>
        )}
      </main>
      <div role="status">{toast && <p className="sh-toast">{tx(toast)}</p>}</div>
    </div>
  );
}

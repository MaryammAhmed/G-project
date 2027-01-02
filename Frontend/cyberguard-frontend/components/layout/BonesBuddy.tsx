"use client";

/*
  BONES, the companion you can talk to. Mounted once in app/layout.tsx, so he is on every page.
    BonesButton = Bones drawn inside a page; press him to open the chat.
    BonesBuddy  = the chat itself, plus Bones in the corner of the pages that do not draw him.
  The quick questions are answered here. Typed questions go to /api/chat, which needs a signed-in player.
*/
import { useEffect, useRef, useState, type FormEvent, type SVGProps } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bones, type Hide } from "@/components/mission/CompanionSkeleton";
import { useAuth } from "@/context/AuthContext";
import { API_BASE_URL } from "@/lib/api";
import { chatModule, guideFor, nextStep, STUCK, TIPS, type Pair } from "@/lib/bonesGuide";
import { useI18n } from "@/lib/i18n";
import type { Mood } from "@/lib/mission/types";
import { fetchProgress } from "@/lib/progress";
import { speak, stopSpeaking } from "@/lib/speech";

const OPEN = "bones:open";
const CORNER = /^\/(chat|profile|certificate|company|admin|privacy)/;   // pages where he stands in the corner
const pick = (list: Pair[]) => list[Math.floor(Math.random() * list.length)];
const useTx = () => { const { locale } = useI18n(); return (pair: Pair) => pair[locale === "ar" ? 1 : 0]; };

export function BonesButton({ mood, hide, className = "", ...svg }: { mood: Mood; hide?: Hide } & SVGProps<SVGSVGElement>) {
  const tx = useTx();
  return (
    <button type="button" className={`bones-btn ${className}`} aria-label={tx(["Talk to Bones", "تحدّث مع عظام"])} onClick={() => window.dispatchEvent(new Event(OPEN))}>
      <Bones mood={mood} hide={hide} {...svg} />
      <span className="bones-ask" aria-hidden="true">{tx(["Ask me!", "اسألني!"])}</span>
    </button>
  );
}

type Quiz = { id: string; choices: string[]; done?: boolean };
type Line = { me?: boolean; text: string; link?: { href: string; label: string }; quiz?: Quiz };

export default function BonesBuddy() {
  const path = usePathname();
  const { token } = useAuth();
  const { locale } = useI18n();
  const tx = useTx();
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [mood, setMood] = useState<Mood>("calm");
  const [busy, setBusy] = useState(false);
  const [sound, setSound] = useState(true);
  const [text, setText] = useState("");
  const [seen, setSeen] = useState<string[]>([]);   // quiz questions already asked
  const greeted = useRef("");               // the page he last explained
  const panel = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  function say(line: Line, next: Mood = "calm") {
    setLines((all) => [...all, line]);
    setMood(next);
    if (!sound) return;
    stopSpeaking();
    speak(line.text.slice(0, 500), locale);
  }
  function close() {
    setOpen(false);
    stopSpeaking();
    if (opener.current instanceof HTMLElement) opener.current.focus();
  }
  function show() {
    if (open) return;
    opener.current = document.activeElement;
    setOpen(true);
    if (greeted.current === path + locale) return;
    greeted.current = path + locale;
    say({ text: tx(guideFor(path)) });
  }

  // The newest version of show() answers the press, without re-adding the listener on every render.
  const showRef = useRef(show);
  useEffect(() => { showRef.current = show; });
  useEffect(() => {
    const onOpen = () => showRef.current();
    window.addEventListener(OPEN, onOpen);
    return () => window.removeEventListener(OPEN, onOpen);
  }, []);
  useEffect(() => { if (open) panel.current?.focus(); }, [open]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [lines, busy, open]);

  async function post(url: string, body: object) {
    const res = await fetch(API_BASE_URL + url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ...body, language: locale }),
    });
    if (!res.ok) throw new Error(String(res.status));
    return res.json();
  }
  const signIn = () => say({
    text: tx(["Sign in and I can answer anything you type, and quiz you too. The quick questions below work right now.", "سجّل الدخول لأجيب عن أي سؤال تكتبه وأختبرك أيضًا. أما الأسئلة السريعة في الأسفل فتعمل الآن."]),
    link: { href: "/login", label: tx(["Sign in", "تسجيل الدخول"]) },
  }, "alert");
  const failed = (error: unknown) => (error instanceof Error && error.message === "401" ? signIn()
    : say({ text: tx(["I can't reach my brain right now. Try again in a minute. The quick questions still work!", "لا أستطيع الوصول إلى عقلي الآن. حاول بعد دقيقة. الأسئلة السريعة ما زالت تعمل!"]) }, "breach"));

  async function ask(question: string) {
    if (busy || !question.trim()) return;
    setLines((all) => [...all, { me: true, text: question }]);
    setText("");
    if (!token) return signIn();
    setBusy(true); setMood("alert");
    try {
      const data = await post("/api/chat", {
        message: question, persona: "bones", module: chatModule(path), quiz_seen: seen,
        history: lines.slice(-6).map((l) => ({ role: l.me ? "user" : "assistant", content: l.text })),
      });
      // No source and a reason = the AI did not answer and no lesson matched the question.
      const lost = data.fallback_reason && data.fallback_reason !== "busy" && !data.source;
      if (data.quiz) setSeen([...seen, data.quiz.id]);
      say(lost ? { text: tx(["Hmm, I have no answer for that one right now. Ask me about passwords, fake messages, pressure tricks or safe AI.", "لا أملك إجابة عن هذا الآن. اسألني عن كلمات المرور أو الرسائل المزيفة أو حيل الضغط أو الذكاء الاصطناعي الآمن."]) }
        : { text: String(data.reply), quiz: data.quiz }, data.quiz ? "alert" : "calm");
    } catch (error) { failed(error); }
    setBusy(false);
  }
  async function answer(quiz: Quiz, choice: string) {
    if (busy) return;
    setBusy(true);
    try {
      const data = await post("/api/chat/quiz", { id: quiz.id, answer: choice });
      setLines((all) => [...all.map((l) => (l.quiz === quiz ? { ...l, quiz: { ...quiz, done: true } } : l)), { me: true, text: choice }]);
      say({ text: `${data.correct ? tx(["Yes! ", "صحيح! "]) : tx(["Not quite. The best answer: ", "ليس تمامًا. الإجابة الأفضل: "]) + data.right_answer + " "}${data.why}` }, data.correct ? "safe" : "breach");
    } catch (error) { failed(error); }
    setBusy(false);
  }

  const inLevel = /^\/mission\/[^/]+\/\d/.test(path);
  const quick: [Pair, () => void][] = [
    inLevel ? [["I'm stuck", "أنا محتار"], () => say({ text: tx(pick(STUCK)) }, "alert")]
      : [["What do I play next?", "ماذا ألعب الآن؟"], async () => {
        const step = nextStep(await fetchProgress(token));
        say({ text: tx(step.text), link: { href: step.href, label: tx(step.button) } }, "safe");
      }],
    [["What is this page?", "ما هذه الصفحة؟"], () => say({ text: tx(guideFor(path)) })],
    [["Give me a tip", "أعطني نصيحة"], () => say({ text: tx(pick(TIPS)) }, "safe")],
    [["Quiz me", "اختبرني"], () => { void ask(tx(["Quiz me", "اختبرني"])); }],
  ];

  if (!open) return CORNER.test(path) ? <div className="bones-corner"><BonesButton mood="calm" /></div> : null;
  return (
    <section ref={panel} tabIndex={-1} role="dialog" aria-label={tx(["Chat with Bones", "محادثة مع عظام"])} className="bones-chat cg-glass" onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
      <header>
        <Bones mood={mood} width={76} height={76} />
        <div className="min-w-0 flex-1">
          <h2>{tx(["Bones", "عظام"])}</h2>
          <p>{busy ? tx(["Thinking…", "أفكّر…"]) : tx(["Your guide", "مرشدك"])}</p>
        </div>
        <button type="button" aria-pressed={sound} aria-label={tx(["Bones's voice", "صوت عظام"])} onClick={() => { if (sound) stopSpeaking(); setSound(!sound); }}>{sound ? "🔊" : "🔇"}</button>
        <button type="button" aria-label={tx(["Close", "إغلاق"])} onClick={close}>✕</button>
      </header>

      <div ref={log} className="bones-log" role="log" aria-live="polite">
        {lines.map((line, i) => (
          <div key={i} className={line.me ? "me" : ""}>
            <p>{line.text}</p>
            {line.link && <Link href={line.link.href} className="cg-btn" onClick={close}>{line.link.label}</Link>}
            {line.quiz && !line.quiz.done && line.quiz.choices.map((choice) => <button key={choice} type="button" disabled={busy} onClick={() => answer(line.quiz!, choice)}>{choice}</button>)}
          </div>
        ))}
      </div>

      <div className="bones-quick">
        {quick.map(([label, run]) => <button key={label[0]} type="button" disabled={busy} onClick={run}>{tx(label)}</button>)}
      </div>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); void ask(text); }}>
        <input className="cg-input" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} aria-label={tx(["Ask Bones", "اسأل عظام"])} placeholder={tx(["Ask me anything…", "اسألني أي شيء…"])} />
        <button type="submit" className="cg-btn" disabled={busy || !text.trim()}>{tx(["Ask", "اسأل"])}</button>
      </form>
    </section>
  );
}

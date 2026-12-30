"use client";

/*
  Hands-on tasks for the workplace realm "Breached" (module 6). No AI: the game marks everything.

    inbox   L1  sort seven work messages: report / check another way / normal
    invoice L2  find the three changes on a supplier invoice, then choose how to check it
    call    L3  a timed video call with a deepfake "boss"
    redgate L4  ransomware: put the first steps in order while it spreads
    redact  L5  black out customer data before it goes to an AI tool

  Facts used here:
    CISA Secure Our World (report, do not click "unsubscribe", look up contact details yourself)
    FBI IC3 PSA I-091124-PSA, Business Email Compromise (second channel for account changes)
    FBI IC3 PSA I-120324-PSA, Generative AI fraud (hang up, look the number up, call back)
    CISA StopRansomware response checklist (isolate first, call by phone, offline backups;
      power down only when the device cannot be disconnected)
    OWASP LLM02:2026 Sensitive Information Disclosure
  Every text is a pair [English, Arabic].
*/

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import type { Mood, WKTaskId } from "@/lib/mission/types";
import { shuffle } from "@/lib/mission/make";
import { Btn, Panel, PW_CSS, Summary, snd } from "@/components/game/PWTasks";

type Pair = [en: string, ar: string];
interface TaskCallbacks {
  onComplete: (xp: number, mistakes: number) => void;
  onMood?: (mood: Mood) => void;
}

export const WK_TASK_MAX_XP: Record<WKTaskId, number> = { inbox: 56, invoice: 60, call: 60, redgate: 60, redact: 60 };

/* Pick the player's language from a pair. */
function useText() {
  const { locale } = useI18n();
  return (pair: Pair) => pair[locale === "ar" ? 1 : 0];
}

/* Feedback line under a task. Colour and an icon carry the result, so it never depends on colour alone. */
function Note({ note }: { note: { good: boolean; text: string } | null }) {
  return (
    <p className="min-h-[44px] text-sm" role="status" style={{ color: note?.good ? "#4ade80" : "#ff8a95" }}>
      {note && <>{note.good ? "✔ " : "✖ "}{note.text}</>}
    </p>
  );
}

const OPTION = "w-full rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-start text-sm text-white transition hover:border-white/50 hover:bg-white/10 active:scale-[.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:opacity-40";

/* ---------------------------------------------------------------- L1 */

type Bin = "report" | "check" | "normal";
const BINS: { id: Bin; icon: string; name: Pair; rule: Pair }[] = [
  { id: "report", icon: "🚩", name: ["Report", "أبلغ"], rule: ["Fake address, or it wants a password or code", "عنوان مزيف، أو يطلب كلمة مرور أو رمزًا"] },
  { id: "check", icon: "📞", name: ["Check first", "تحقّق أولًا"], rule: ["A person you know, but an unusual request", "شخص تعرفه، لكن الطلب غير معتاد"] },
  { id: "normal", icon: "✅", name: ["Normal", "عادية"], rule: ["Expected, and asks for nothing secret", "متوقعة ولا تطلب شيئًا سريًا"] },
];
const INBOX: { from: string; text: Pair; bin: Bin; why: Pair }[] = [
  { from: "Mail Security <alerts@harborfoods-mail.example>", bin: "report",
    text: ["Your mailbox will be deleted in 2 hours. Sign in here to keep it.", "سيُحذف بريدك خلال ساعتين. سجّل الدخول من هنا للاحتفاظ به."],
    why: ["Our company address is harborfoods.example. This one is a copy, and the 2 hours are there to rush you.", "عنوان شركتنا هو harborfoods.example. هذا عنوان مقلّد، ومهلة الساعتين هدفها استعجالك."] },
  { from: "Omar, your team <omar@harborfoods.example>", bin: "normal",
    text: ["Here are the notes from this morning's meeting, as you asked.", "هذه ملاحظات اجتماع الصباح كما طلبت."],
    why: ["You asked for it, the address is right, and it wants nothing from you.", "أنت من طلبها، والعنوان صحيح، ولا تطلب منك شيئًا."] },
  { from: "Delta Paper <billing@deltapaper.example>", bin: "check",
    text: ["We changed banks. Please pay this month's invoice to the new account.", "غيّرنا البنك. يُرجى دفع فاتورة هذا الشهر إلى الحساب الجديد."],
    why: ["The address is right, but a real mailbox can be hacked. Call the number you already have for them.", "العنوان صحيح، لكن البريد الحقيقي قد يُخترق. اتصل بالرقم المسجّل لديك مسبقًا."] },
  { from: "IT Helpdesk (chat, unknown account)", bin: "report",
    text: ["I'm fixing your account. Send me the 6-digit code you just got.", "أصلح حسابك الآن. أرسل لي الرمز المكوّن من 6 أرقام الذي وصلك."],
    why: ["A sign-in code is only for you. Real support does not need it.", "رمز الدخول لك وحدك. الدعم الحقيقي لا يحتاج إليه."] },
  { from: "Mona, your manager (text from a new number)", bin: "check",
    text: ["New phone! Please send me the staff phone list today.", "هذا هاتفي الجديد! أرسل لي قائمة أرقام الموظفين اليوم."],
    why: ["It may be Mona or someone using her name. Ask her in person or on the number you know.", "قد تكون منى أو شخصًا يستخدم اسمها. اسألها وجهًا لوجه أو على الرقم الذي تعرفه."] },
  { from: "Super Deals <win@prize-desk.example>", bin: "report",
    text: ["You won a phone! Not interested? Click unsubscribe.", "ربحت هاتفًا! لست مهتمًا؟ اضغط إلغاء الاشتراك."],
    why: ["Do not click anything in it, not even unsubscribe. Report it, then delete it.", "لا تضغط أي شيء فيها، ولا حتى إلغاء الاشتراك. أبلغ عنها ثم احذفها."] },
  { from: "Office Services <office@harborfoods.example>", bin: "normal",
    text: ["The second-floor kitchen is closed on Thursday for cleaning.", "مطبخ الطابق الثاني مغلق يوم الخميس للتنظيف."],
    why: ["Right address, no link, no request. Reporting everything hides the real alarms.", "عنوان صحيح، بلا رابط أو طلب. الإبلاغ عن كل شيء يخفي الإنذارات الحقيقية."] },
];

function InboxTask({ onComplete, onMood }: TaskCallbacks) {
  const tx = useText();
  const [i, setI] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [note, setNote] = useState<{ good: boolean; text: string } | null>(null);
  const mail = INBOX[i];

  if (!mail) {
    const score = WK_TASK_MAX_XP.inbox - wrong * 8;
    return (
      <Summary title={tx(["Inbox cleared", "صندوق بريد نظيف"])} score={score} max={WK_TASK_MAX_XP.inbox}
        lines={[
          tx([`${INBOX.length - wrong} of ${INBOX.length} sorted correctly.`, `صنّفت ${INBOX.length - wrong} من أصل ${INBOX.length} بشكل صحيح.`]),
          tx(["One report can protect everyone who got the same message.", "بلاغ واحد قد يحمي كل من وصلته الرسالة نفسها."]),
        ]}
        onDone={() => onComplete(score, Math.min(wrong, 2))} />
    );
  }

  function pick(bin: Bin) {
    if (note) return;
    const good = bin === mail.bin;
    snd(good ? "good" : "bad");
    onMood?.(good ? "safe" : "breach");
    if (!good) setWrong((w) => w + 1);
    setNote({ good, text: tx(mail.why) });
  }

  return (
    <Panel title={tx(["WORK INBOX", "بريد العمل"])} right={<span className="text-xs">{i + 1} / {INBOX.length}</span>}>
      <div className="space-y-4 p-5">
        <div key={i} className="pw-in rounded-xl border border-white/15 bg-[#0b0d1e] p-4">
          <p className="break-words text-xs text-[#b8b5c9]" dir="auto">{mail.from}</p>
          <p className="mt-2 text-base text-white">{tx(mail.text)}</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {BINS.map((b) => (
            <button key={b.id} type="button" disabled={!!note} onClick={() => pick(b.id)} className={OPTION}>
              <span className="block font-bold">{b.icon} {tx(b.name)}</span>
              <span className="mt-1 block text-xs text-[#b8b5c9]">{tx(b.rule)}</span>
            </button>
          ))}
        </div>
        <Note note={note} />
        {note && <Btn onClick={() => { setNote(null); setI(i + 1); }}>{tx(["Next", "التالي"])}</Btn>}
      </div>
    </Panel>
  );
}

/* ---------------------------------------------------------------- L2 */

const INVOICE: { label: Pair; before: Pair; now: Pair; flag: boolean; why: Pair }[] = [
  { label: ["Supplier", "المورّد"], before: ["Delta Paper", "Delta Paper"], now: ["Delta Paper", "Delta Paper"], flag: false, why: ["The name is the same. Anyone can copy a name.", "الاسم نفسه، ويستطيع أي شخص نسخ الأسماء."] },
  { label: ["Sent from", "أُرسلت من"], before: ["billing@deltapaper.example", "billing@deltapaper.example"], now: ["billing@delta-paper.example", "billing@delta-paper.example"], flag: true, why: ["One extra dash makes it a different address.", "شرطة واحدة زائدة تجعله عنوانًا مختلفًا."] },
  { label: ["Invoice number", "رقم الفاتورة"], before: ["1041", "1041"], now: ["1042", "1042"], flag: false, why: ["A new invoice gets the next number. That is normal.", "الفاتورة الجديدة تأخذ الرقم التالي. هذا طبيعي."] },
  { label: ["Amount", "المبلغ"], before: ["$4,200", "4,200 دولار"], now: ["$4,200", "4,200 دولار"], flag: false, why: ["Same amount as before. A fake invoice can still use the right amount.", "المبلغ نفسه. قد تستخدم الفاتورة المزيفة المبلغ الصحيح أيضًا."] },
  { label: ["Bank account", "الحساب البنكي"], before: ["ends in 3318", "ينتهي بـ 3318"], now: ["ends in 9072", "ينتهي بـ 9072"], flag: true, why: ["A changed bank account must always be checked before you pay.", "يجب التحقق دائمًا من أي حساب بنكي تغيّر قبل الدفع."] },
  { label: ["Note", "ملاحظة"], before: ["Thank you!", "شكرًا لكم!"], now: ["Pay today. Our phones are down, email only.", "ادفعوا اليوم. هواتفنا معطّلة، البريد فقط."], flag: true, why: ["It rushes you and tries to stop you calling to check.", "تستعجلك وتحاول منعك من الاتصال للتحقق."] },
];
const CHANNELS: { text: Pair; good: boolean; why: Pair }[] = [
  { text: ["Reply to this email and ask if it is real", "أرد على هذا البريد وأسأل إن كان حقيقيًا"], good: false, why: ["The reply goes straight to whoever sent it.", "سيصل الرد مباشرة إلى من أرسله."] },
  { text: ["Call the number printed on the new invoice", "أتصل بالرقم المكتوب على الفاتورة الجديدة"], good: false, why: ["The person who changed the bank account can change the phone number too.", "من غيّر الحساب البنكي يستطيع تغيير رقم الهاتف أيضًا."] },
  { text: ["Call the number saved in our supplier records", "أتصل بالرقم المحفوظ في سجلات المورّدين لدينا"], good: true, why: ["That number came from before this email, so the sender cannot control it.", "هذا الرقم موجود قبل هذا البريد، فلا يتحكم فيه المرسل."] },
];

function InvoiceTask({ onComplete, onMood }: TaskCallbacks) {
  const tx = useText();
  const [opened, setOpened] = useState<number[]>([]);
  const [wrong, setWrong] = useState(0);
  const [note, setNote] = useState<{ good: boolean; text: string } | null>(null);
  const [tried, setTried] = useState<number[]>([]);
  const [paid, setPaid] = useState(false);
  const flags = INVOICE.filter((r) => r.flag).length;
  const found = opened.filter((n) => INVOICE[n].flag).length;

  function mark(good: boolean, why: Pair) {
    snd(good ? "good" : "bad");
    onMood?.(good ? "safe" : "alert");
    if (!good) setWrong((w) => w + 1);
    setNote({ good, text: tx(why) });
  }

  if (paid) {
    const score = Math.max(0, WK_TASK_MAX_XP.invoice - wrong * 10);
    return (
      <Summary title={tx(["Payment stopped", "أوقفت الدفعة"])} score={score} max={WK_TASK_MAX_XP.invoice}
        lines={[
          tx(["Delta Paper answers: \"We never changed banks.\" You just saved $4,200.", "ردّت Delta Paper: «لم نغيّر البنك أبدًا». لقد أنقذت 4,200 دولار."]),
          tx(["New bank details? Check them on a second channel before you pay.", "بيانات بنكية جديدة؟ تحقّق منها عبر قناة أخرى قبل الدفع."]),
        ]}
        onDone={() => onComplete(score, Math.min(wrong, 2))} />
    );
  }

  return (
    <Panel title={tx(["COMPARE THE INVOICES", "قارن بين الفاتورتين"])} right={<span className="text-xs">{found} / {flags} 🚩</span>}>
      <div className="space-y-4 p-5">
        <p className="text-sm text-white">
          {found < flags
            ? tx(["Tap the three lines that are warning signs.", "اضغط على السطور الثلاثة التي تحمل علامات تحذير."])
            : tx(["You found all three. How will you check with the supplier?", "وجدت الثلاثة. كيف ستتحقق من المورّد؟"])}
        </p>
        {found < flags ? (
          <div className="space-y-2">
            {INVOICE.map((r, n) => (
              <button key={r.label[0]} type="button" disabled={opened.includes(n)} className={OPTION}
                style={opened.includes(n) ? { borderColor: r.flag ? "#fb4b5b" : "#4ade80", opacity: 1 } : undefined}
                onClick={() => { setOpened([...opened, n]); mark(r.flag, r.why); }}>
                <span className="block text-xs text-[#b8b5c9]">{tx(r.label)}{opened.includes(n) && (r.flag ? " 🚩" : " ✔")}</span>
                <span className="mt-1 grid gap-1 sm:grid-cols-2">
                  <span className="break-words">{tx(["Last month:", "الشهر الماضي:"])} <bdi>{tx(r.before)}</bdi></span>
                  <span className="break-words font-bold">{tx(["Now:", "الآن:"])} <bdi>{tx(r.now)}</bdi></span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {CHANNELS.map((c, n) => (
              <button key={c.text[0]} type="button" disabled={tried.includes(n)} className={OPTION}
                onClick={() => { setTried([...tried, n]); mark(c.good, c.why); if (c.good) setPaid(true); }}>
                {tx(c.text)}
              </button>
            ))}
          </div>
        )}
        <Note note={note} />
      </div>
    </Panel>
  );
}

/* ---------------------------------------------------------------- L3 */

const TURN_SECONDS = 25;
const CALL: { boss: Pair; options: { text: Pair; good?: boolean; why: Pair }[] }[] = [
  {
    boss: ["I only have a minute. Send $25,000 to a new partner today, and keep it between us.", "لديّ دقيقة واحدة. حوّل 25,000 دولار إلى شريك جديد اليوم، وليبقَ الأمر بيننا."],
    options: [
      { text: ["Sure. Which account?", "حاضر. ما رقم الحساب؟"], why: ["Rush plus secrecy is how this scam works.", "الاستعجال مع السرية هما أساس هذه الخدعة."] },
      { text: ["I'll follow our normal payment steps, with a second approval.", "سأتبع خطوات الدفع المعتادة، مع موافقة شخص ثانٍ."], good: true, why: ["Normal steps protect you, whoever is on the call.", "الخطوات المعتادة تحميك أيًا كان المتصل."] },
      { text: ["I'll do it now and tell finance later.", "سأنفّذ الآن وأخبر المالية لاحقًا."], why: ["Later is too late. Money that is sent is hard to get back.", "لاحقًا يعني بعد فوات الأوان. يصعب استرجاع المال بعد إرساله."] },
    ],
  },
  {
    boss: ["You can see my face! Don't you trust me?", "أنت ترى وجهي! ألا تثق بي؟"],
    options: [
      { text: ["Turn your head. If the video looks fine, I'll pay.", "أدر رأسك. إذا بدا الفيديو سليمًا فسأدفع."], why: ["Odd hands, shadows or lag can give a fake away. A clean picture still proves nothing.", "قد تكشف اليدان أو الظلال أو تأخر الصوت التزييف، لكن الصورة السليمة لا تثبت شيئًا."] },
      { text: ["Sorry, you're right. I'll do it.", "آسف، معك حق. سأنفّذ."], why: ["AI can copy a face and a voice. Feeling rude is part of the trick.", "يستطيع الذكاء الاصطناعي تقليد الوجه والصوت. وشعورك بالحرج جزء من الخدعة."] },
      { text: ["Faces can be faked. I'll hang up and call you back.", "يمكن تزييف الوجوه. سأنهي المكالمة وأعاود الاتصال بك."], good: true, why: ["Calling back yourself is the test a fake cannot pass.", "معاودة الاتصال بنفسك اختبار لا ينجح فيه المزيف."] },
    ],
  },
  {
    boss: ["My phone is broken. Call me on this new number.", "هاتفي معطّل. اتصل بي على هذا الرقم الجديد."],
    options: [
      { text: ["I'll use the number in our staff directory.", "سأستخدم الرقم الموجود في دليل الموظفين."], good: true, why: ["You looked the number up yourself, so the caller does not control it.", "بحثت عن الرقم بنفسك، فلا يتحكم فيه المتصل."] },
      { text: ["OK, I'll call the new number.", "حسنًا، سأتصل بالرقم الجديد."], why: ["That number leads back to the same person.", "سيوصلك هذا الرقم إلى الشخص نفسه."] },
      { text: ["Text me from it, then I'll know it's you.", "أرسل لي رسالة منه لأعرف أنك أنت."], why: ["A text from an unknown number proves nothing.", "رسالة من رقم مجهول لا تثبت شيئًا."] },
    ],
  },
  {
    boss: ["Fine! Just read me the code on your screen and I'll do it myself.", "حسنًا! اقرأ لي الرمز على شاشتك وسأنفّذ بنفسي."],
    options: [
      { text: ["It's 48 20 …", "إنه 48 20 …"], why: ["That code opens your account. Never read it out.", "هذا الرمز يفتح حسابك. لا تقرأه لأحد أبدًا."] },
      { text: ["Only half of the code, to be safe.", "نصف الرمز فقط، للاحتياط."], why: ["Any part of the code helps them. Share none of it.", "أي جزء من الرمز يساعدهم. لا تشارك شيئًا منه."] },
      { text: ["No. I'm ending this call and reporting it.", "لا. سأنهي المكالمة وأبلغ عنها."], good: true, why: ["Exactly. Reporting warns the next person they call.", "بالضبط. بلاغك يحذّر الشخص التالي الذي سيتصلون به."] },
    ],
  },
];

function CallTask({ onComplete, onMood }: TaskCallbacks) {
  const tx = useText();
  const [turn, setTurn] = useState(0);
  const [left, setLeft] = useState(TURN_SECONDS);
  const [wrong, setWrong] = useState(0);
  const [note, setNote] = useState<{ good: boolean; text: string } | null>(null);
  const step = CALL[turn];
  const ticking = !!step && !note;

  function answer(good: boolean, why: Pair) {
    snd(good ? "good" : "bad");
    onMood?.(good ? "safe" : "breach");
    if (!good) setWrong((w) => w + 1);
    setNote({ good, text: tx(why) });
  }

  useEffect(() => {
    if (!ticking) return;
    const id = window.setTimeout(() => {
      if (left > 1) setLeft(left - 1);
      else answer(false, ["Silence feels like a yes to them. You can always say: I'll call you back.", "صمتك يبدو لهم موافقة. يمكنك دائمًا أن تقول: سأعاود الاتصال بك."]);
    }, 1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- answer() only needs the current turn
  }, [ticking, left]);

  if (!step) {
    const score = WK_TASK_MAX_XP.call - wrong * 15;
    return (
      <Summary title={tx(["Call ended", "انتهت المكالمة"])} score={score} max={WK_TASK_MAX_XP.call}
        lines={[
          tx(["You reach the real boss on the directory number: \"I never called you.\"", "وصلت إلى المدير الحقيقي عبر الدليل: «لم أتصل بك»."]),
          tx(["A face or a voice is not proof. Hang up, look the number up, call back.", "الوجه أو الصوت ليسا دليلًا. أنهِ المكالمة، وابحث عن الرقم بنفسك، ثم عاود الاتصال."]),
        ]}
        onDone={() => onComplete(score, Math.min(wrong, 2))} />
    );
  }

  return (
    <Panel title={tx(["LIVE VIDEO CALL", "مكالمة فيديو مباشرة"])} right={<span className="text-xs" aria-label={tx(["Seconds left", "الثواني المتبقية"])}>⏱ {left}</span>}>
      <div className="space-y-4 p-5">
        <div className={`rounded-xl border border-white/15 bg-[#0b0d1e] p-4 text-center ${left < 8 && ticking ? "pw-pulse" : ""}`}>
          <p className="text-5xl" aria-hidden="true">👔</p>
          <p className="mt-1 text-xs text-[#b8b5c9]">{tx(["\"Your boss\"", "«مديرك»"])} · {turn + 1} / {CALL.length}</p>
          <p className="mt-3 text-base text-white">{tx(step.boss)}</p>
        </div>
        <div className="space-y-2">
          {step.options.map((o) => (
            <button key={o.text[0]} type="button" disabled={!!note} className={OPTION} onClick={() => answer(!!o.good, o.why)}>{tx(o.text)}</button>
          ))}
        </div>
        <Note note={note} />
        {note && <Btn onClick={() => { setNote(null); setLeft(TURN_SECONDS); setTurn(turn + 1); }}>{tx(["Keep going", "تابع"])}</Btn>}
      </div>
    </Panel>
  );
}

/* ---------------------------------------------------------------- L4 */

const SPREAD_SECONDS = 20;   // one more computer is lost every 20 seconds
const COMPUTERS = 6;
const STEPS: { id: string; order: number; text: Pair; why: Pair }[] = [
  { id: "cable", order: 1, text: ["Unplug the network cable and turn Wi-Fi off", "افصل كابل الشبكة وأوقف الواي فاي"], why: ["The infected computer can no longer reach the others.", "لم يعد الجهاز المصاب قادرًا على الوصول إلى الأجهزة الأخرى."] },
  { id: "phone", order: 2, text: ["Phone the IT or security team", "اتصل هاتفيًا بفريق تقنية المعلومات أو الأمن"], why: ["Use the phone: attackers may be reading company email and chat.", "استخدم الهاتف، فقد يقرأ المهاجمون بريد الشركة ومحادثاتها."] },
  { id: "tell", order: 3, text: ["Tell them what you saw, what you clicked and when", "أخبرهم بما رأيته وما ضغطت عليه ومتى"], why: ["Honest details help them find every infected computer. Nobody should be blamed for reporting.", "التفاصيل الصادقة تساعدهم على إيجاد كل جهاز مصاب، ولا يُلام أحد على الإبلاغ."] },
  { id: "wait", order: 4, text: ["Leave the computer alone and wait for their instructions", "اترك الجهاز كما هو وانتظر تعليماتهم"], why: ["They will save evidence and restore clean files from offline backups.", "سيحفظون الأدلة ويستعيدون الملفات السليمة من نسخ احتياطية غير متصلة."] },
  { id: "pay", order: 0, text: ["Pay the ransom quickly", "ادفع الفدية بسرعة"], why: ["Paying is never your decision to make alone, and it does not prove the files will come back.", "الدفع ليس قرارك وحدك، ولا يضمن عودة الملفات."] },
  { id: "backup", order: 0, text: ["Plug in the backup drive to save the files", "وصّل قرص النسخ الاحتياطي لإنقاذ الملفات"], why: ["The ransomware can lock the backup too. Backups must stay offline.", "قد يقفل برنامج الفدية النسخة الاحتياطية أيضًا. يجب أن تبقى النسخ غير متصلة."] },
  { id: "email", order: 0, text: ["Email everyone from this computer", "أرسل بريدًا إلى الجميع من هذا الجهاز"], why: ["This computer must be off the network, and attackers may read that email.", "يجب فصل هذا الجهاز عن الشبكة، وقد يقرأ المهاجمون ذلك البريد."] },
  { id: "off", order: 0, text: ["Switch the computer off straight away", "أطفئ الجهاز فورًا"], why: ["Disconnect it instead. Switch off only if you cannot disconnect it, because evidence in memory is lost.", "افصله عن الشبكة بدلًا من ذلك. أطفئه فقط إذا تعذّر فصله، لأن الأدلة في الذاكرة تضيع."] },
];

function RedgateTask({ onComplete, onMood }: TaskCallbacks) {
  const tx = useText();
  const [steps] = useState(() => shuffle(STEPS));
  const [done, setDone] = useState(0);          // steps completed in order
  const [used, setUsed] = useState<string[]>([]);
  const [wrong, setWrong] = useState(0);
  const [lost, setLost] = useState(1);          // your own computer is already locked
  const [seconds, setSeconds] = useState(SPREAD_SECONDS);
  const [note, setNote] = useState<{ good: boolean; text: string } | null>(null);
  const [finished, setFinished] = useState(false);
  const spreading = done === 0;                 // unplugging the cable stops the spread

  useEffect(() => {
    if (!spreading || lost >= COMPUTERS) return;
    const id = window.setTimeout(() => {
      if (seconds > 1) setSeconds(seconds - 1);
      else { snd("bad"); setLost(lost + 1); setSeconds(SPREAD_SECONDS); }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [spreading, lost, seconds]);

  function tap(s: (typeof STEPS)[number]) {
    const good = s.order === done + 1;
    snd(good ? "good" : "bad");
    onMood?.(good ? "safe" : "breach");
    if (good) {
      setDone(s.order);
      setUsed([...used, s.id]);
      setNote({ good, text: tx(s.why) });
      return;
    }
    setWrong((w) => w + 1);
    if (spreading) setLost((n) => Math.min(COMPUTERS, n + 1));
    if (s.order === 0) setUsed([...used, s.id]);
    setNote({ good, text: tx(s.order === 0 ? s.why : ["Good step, but something else must come first.", "خطوة جيدة، لكن هناك ما يجب فعله قبلها."]) });
  }

  if (finished) {
    const score = Math.max(0, WK_TASK_MAX_XP.redgate - (lost - 1) * 6 - wrong * 6);
    return (
      <Summary title={tx(["Attack contained", "تم احتواء الهجوم"])} score={score} max={WK_TASK_MAX_XP.redgate}
        lines={[
          tx([`${COMPUTERS - lost} of ${COMPUTERS} computers saved.`, `أنقذت ${COMPUTERS - lost} من أصل ${COMPUTERS} أجهزة.`]),
          tx(["Disconnect, phone, tell, wait. If your company has its own plan, follow that plan.", "افصل، اتصل، أخبر، انتظر. وإذا كانت لشركتك خطة خاصة فاتبعها."]),
        ]}
        onDone={() => onComplete(score, Math.min(wrong, 2))} />
    );
  }

  return (
    <Panel title={tx(["RED SCREEN", "الشاشة الحمراء"])} right={<span className="text-xs">{spreading && lost < COMPUTERS ? `⏱ ${seconds}` : "🔌"}</span>}>
      <div className="space-y-4 p-5">
        <div className={`rounded-xl border-2 border-[#fb4b5b] bg-[#2a0710] p-4 text-center ${spreading ? "pw-pulse" : ""}`}>
          <p className="font-bold text-[#ff8a95]">{tx(["YOUR FILES ARE LOCKED", "ملفاتك مقفلة"])}</p>
          <p className="mt-2 text-2xl tracking-widest" role="img" aria-label={tx([`${lost} of ${COMPUTERS} computers infected`, `${lost} من أصل ${COMPUTERS} أجهزة مصابة`])}>
            {"🟥".repeat(lost)}{"🖥️".repeat(COMPUTERS - lost)}
          </p>
        </div>
        <p className="text-sm text-white">{tx(["Tap the four right steps, in order. Some steps make it worse.", "اضغط الخطوات الأربع الصحيحة بالترتيب. بعض الخطوات تزيد الأمر سوءًا."])} <b>{done} / 4</b></p>
        <div className="grid gap-2 sm:grid-cols-2">
          {steps.map((s) => (
            <button key={s.id} type="button" disabled={used.includes(s.id) || done === 4} className={OPTION} onClick={() => tap(s)}>
              {used.includes(s.id) && (s.order ? `${s.order}. ` : "✖ ")}{tx(s.text)}
            </button>
          ))}
        </div>
        <Note note={note} />
        {done === 4 && <Btn onClick={() => setFinished(true)}>{tx(["See the result", "اعرض النتيجة"])}</Btn>}
      </div>
    </Panel>
  );
}

/* ---------------------------------------------------------------- L5 */

/* `secret` pieces identify the customer. The rest is what the AI needs to help. */
const DRAFT: { text: Pair; secret?: boolean; tap?: boolean }[] = [
  { text: ["Write a polite reply to", "اكتب ردًا مهذبًا إلى"] },
  { text: ["Sara Nabil", "سارة نبيل"], secret: true, tap: true },
  { text: [", customer number", "، رقم العميل"] },
  { text: ["88213", "88213"], secret: true, tap: true },
  { text: [". She wants a", ". تريد"] },
  { text: ["refund", "استرداد المبلغ"], tap: true },
  { text: ["for a", "عن"] },
  { text: ["broken blender", "خلاط معطّل"], tap: true },
  { text: [". Her card", ". بطاقتها"] },
  { text: ["5500 0000 0000 0004", "5500 0000 0000 0004"], secret: true, tap: true },
  { text: ["was charged", "خُصم منها المبلغ"] },
  { text: ["twice", "مرتين"], tap: true },
  { text: [". Her phone is", ". هاتفها"] },
  { text: ["555-0142", "555-0142"], secret: true, tap: true },
  { text: ["and she lives at", "وتسكن في"] },
  { text: ["12 Palm Street", "12 شارع النخيل"], secret: true, tap: true },
  { text: [".", "."] },
];
const SECRETS = DRAFT.filter((d) => d.secret).length;

function RedactTask({ onComplete, onMood }: TaskCallbacks) {
  const tx = useText();
  const [hidden, setHidden] = useState<number[]>([]);
  const [result, setResult] = useState<{ leaked: number; over: number } | null>(null);

  function send() {
    const leaked = DRAFT.filter((d, n) => d.secret && !hidden.includes(n)).length;
    const over = hidden.filter((n) => !DRAFT[n].secret).length;
    snd(leaked ? "bad" : "good");
    onMood?.(leaked ? "breach" : "safe");
    setResult({ leaked, over });
  }

  if (result) {
    const score = Math.max(0, WK_TASK_MAX_XP.redact - result.leaked * 12 - result.over * 4);
    return (
      <Summary title={result.leaked ? tx(["Some data got out", "تسرّبت بعض البيانات"]) : tx(["Nothing leaked", "لم يتسرّب شيء"])} score={score} max={WK_TASK_MAX_XP.redact}
        lines={[
          tx([`${SECRETS - result.leaked} of ${SECRETS} personal details protected.`, `حميت ${SECRETS - result.leaked} من أصل ${SECRETS} تفاصيل شخصية.`]),
          ...(result.over ? [tx(["You also hid words the AI needed. It has to know the problem, not the person.", "أخفيت أيضًا كلمات يحتاج إليها الذكاء الاصطناعي. يجب أن يعرف المشكلة لا الشخص."])] : []),
          tx(["Name, customer number, card, phone and address: the AI needs none of them to write a kind reply.", "الاسم ورقم العميل والبطاقة والهاتف والعنوان: لا يحتاج الذكاء الاصطناعي أيًا منها لكتابة رد لطيف."]),
        ]}
        onDone={() => onComplete(score, Math.min(result.leaked, 2))} />
    );
  }

  return (
    <Panel title={tx(["BLACK IT OUT", "احجب البيانات"])} right={<span className="text-xs">⬛ {hidden.length}</span>}>
      <div className="space-y-4 p-5">
        <p className="text-sm text-white">{tx(["This message is about to go to an AI tool. Tap everything that points to the customer. Keep what the AI needs.", "هذه الرسالة على وشك أن تُرسل إلى أداة ذكاء اصطناعي. اضغط كل ما يدل على العميلة، واترك ما يحتاج إليه الذكاء الاصطناعي."])}</p>
        <p className="rounded-xl border border-white/15 bg-[#0b0d1e] p-4 text-base leading-[2.6] text-white">
          {DRAFT.map((d, n) => {
            // no space before a comma or full stop
            const gap = /^[.,،]/.test(tx(DRAFT[n + 1]?.text ?? ["", ""])) ? "" : " ";
            if (!d.tap) return <span key={n}>{tx(d.text)}{gap}</span>;
            const off = hidden.includes(n);
            return (
              <span key={n}>
                <button type="button" aria-pressed={off} onClick={() => { snd("tick"); setHidden(off ? hidden.filter((h) => h !== n) : [...hidden, n]); }}
                  className={`rounded px-2 py-1 leading-normal transition focus-visible:outline-2 focus-visible:outline-cyan-300 ${off ? "bg-black text-[#fb923c] line-through ring-1 ring-[#fb923c]" : "bg-white/10 underline decoration-dotted underline-offset-4 hover:bg-white/20"}`}>
                  <bdi>{tx(d.text)}</bdi>
                </button>{gap}
              </span>
            );
          })}
        </p>
        <Btn onClick={send} disabled={!hidden.length}>{tx(["Send to the AI tool", "أرسل إلى أداة الذكاء الاصطناعي"])}</Btn>
      </div>
    </Panel>
  );
}

/* ---------------------------------------------------------------- router */

export default function WKTask({ task, ...callbacks }: { task: WKTaskId } & TaskCallbacks) {
  return (
    <div className="pw-root w-full">
      <style>{PW_CSS}</style>
      {task === "inbox" && <InboxTask {...callbacks} />}
      {task === "invoice" && <InvoiceTask {...callbacks} />}
      {task === "call" && <CallTask {...callbacks} />}
      {task === "redgate" && <RedgateTask {...callbacks} />}
      {task === "redact" && <RedactTask {...callbacks} />}
    </div>
  );
}

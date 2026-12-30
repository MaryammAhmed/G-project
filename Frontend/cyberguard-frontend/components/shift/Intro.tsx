"use client";

/* The story before the first shift: who you are, who is after you, and how you win. */
import { useState } from "react";
import CompanionSkeleton from "@/components/mission/CompanionSkeleton";
import type { Pair } from "@/lib/shift/engine";

const SCENES: { title: Pair; text: Pair; says: Pair }[] = [
  { title: ["Your first day", "يومك الأول"],
    text: ["You just joined Harbor Foods. You pay the bills and answer your colleagues.", "انضممت للتو إلى هاربر فودز. مهمتك دفع الفواتير والرد على زملائك."],
    says: ["Welcome! I sit next to you. I'll show you around.", "أهلًا بك! أنا أجلس بجانبك، وسأريك المكان."] },
  { title: ["Someone wants in", "هناك من يريد الدخول"],
    text: ["A gang of criminals is after the company's money. They won't break any computer. They will just write to you and pretend to be someone you trust.", "عصابة من المحتالين تسعى وراء أموال الشركة. لن يخترقوا أي حاسوب، بل سيراسلونك وينتحلون صفة شخص تثق به."],
    says: ["Why hack a computer? I'll just ask the new one.", "لماذا أخترق حاسوبًا؟ سأطلب من الموظف الجديد فحسب."] },
  { title: ["Your mission", "مهمتك"],
    text: ["Do your normal work, and catch the 4 fakes hidden in it.", "أنجز عملك المعتاد، واكتشف الرسائل والمكالمات الأربع المزيفة المخبأة فيه."],
    says: ["Not sure? Check first. Checking earns extra points!", "لست متأكدًا؟ تحقّق أولًا، فالتحقق يمنحك نقاطًا إضافية!"] },
];
const RULES: [string, Pair][] = [
  ["🛡️", ["3 shields. A fake that gets through breaks one.", "3 دروع. كل خدعة تنجح تكسر درعًا."]],
  ["🔥", ["Good calls in a row multiply your points.", "القرارات الصحيحة المتتالية تضاعف نقاطك."]],
  ["🏆", ["Beat your best score and climb the ranks.", "تجاوز أفضل نتيجة لك وارتقِ في الرتب."]],
];

export default function Intro({ tx, onDone }: { tx: (pair: Pair) => string; onDone: () => void }) {
  const [n, setN] = useState(0);
  const scene = SCENES[n];
  return (
    <section key={n} className={`sh-paper sh-card sh-new sh-intro ${n === 1 ? "evil" : ""}`} aria-live="polite">
      <div className="sh-cast" aria-hidden="true">
        {n === 1 ? (
          <svg viewBox="0 0 200 200">
            <path d="M100 14c-46 0-62 42-62 78 0 22-26 40-30 94h184c-4-54-30-72-30-94 0-36-16-78-62-78z" fill="#1a0713" stroke="#fb4b5b" strokeWidth="3" />
            <path d="M100 40c-28 0-38 28-38 52 0 30 18 46 38 46s38-16 38-46c0-24-10-52-38-52z" fill="#050208" />
            <path className="sh-twinkle" d="M74 84l20 8-18 6zM126 84l-20 8 18 6z" fill="#fb4b5b" />
            <path d="M84 116q16 12 32 0" stroke="#fb4b5b" strokeWidth="3" fill="none" strokeLinecap="round" />
          </svg>
        ) : <CompanionSkeleton mood="safe" />}
      </div>
      <div className="space-y-4">
        <p className="sh-kick">{n + 1} / {SCENES.length}</p>
        <h1 className="sh-title">{tx(scene.title)}</h1>
        <p className="text-xl leading-relaxed">{tx(scene.text)}</p>
        <p className="sh-quote">“{tx(scene.says)}”</p>
        {n === 2 && <ul className="sh-steps">{RULES.map(([icon, text]) => <li key={icon} className="sh-box"><span aria-hidden="true">{icon}</span>{tx(text)}</li>)}</ul>}
        <div className="flex flex-wrap gap-3 pt-2">
          <button type="button" className="sh-btn main px-8 text-lg" onClick={() => (n < SCENES.length - 1 ? setN(n + 1) : onDone())}>{n < SCENES.length - 1 ? tx(["Next", "التالي"]) : tx(["Practise first", "تدرّب أولًا"])}</button>
          {n < SCENES.length - 1 && <button type="button" className="sh-btn" onClick={() => setN(SCENES.length - 1)}>{tx(["Skip the story", "تخطَّ القصة"])}</button>}
        </div>
      </div>
    </section>
  );
}

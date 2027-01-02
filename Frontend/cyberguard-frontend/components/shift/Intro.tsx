"use client";

/* The story before the first shift: who you are, who is after you, and how you win. */
import { useState } from "react";
import CompanionSkeleton from "@/components/mission/CompanionSkeleton";
import { sfx } from "@/lib/mission/audio";
import type { Pair } from "@/lib/shift/engine";
import { useMusic, useVoice } from "./Guide";

const SCENES: { title: Pair; says: Pair }[] = [
  { title: ["Hey, you're new!", "أهلًا، أنت الموظف الجديد!"],
    says: ["I'm Bones. I clicked one bad link, and look at me now! You pay the bills here at Harbor Foods. Stay close to me and you'll keep your skin.", "أنا عظام. ضغطت على رابط خبيث واحد، وانظر ماذا حدث لي! مهمتك هنا في هاربر فودز دفع الفواتير. ابقَ قريبًا مني لتنجو بجلدك."] },
  { title: ["Someone is listening...", "هناك من يتنصّت..."],
    says: ["Hack a computer? Too much work. I'll write to the new one and pretend to be someone they trust. They'll send me the money themselves!", "أخترق حاسوبًا؟ هذا متعب. سأراسل الموظف الجديد وأنتحل صفة شخص يثق به، وسيرسل إليّ المال بنفسه!"] },
  { title: ["Did you hear that?!", "هل سمعت ذلك؟!"],
    says: ["Four fakes are hiding in your work today. Do your job, and catch all four! Not sure about one? Check it first. Checking earns extra points.", "أربع خدع مختبئة في عملك اليوم. أنجز عملك واكشفها كلها! لست متأكدًا من إحداها؟ تحقّق أولًا، فالتحقق يمنحك نقاطًا إضافية."] },
];
const RULES: [string, Pair][] = [
  ["🛡️", ["3 shields. A fake that gets through breaks one.", "3 دروع. كل خدعة تنجح تكسر درعًا."]],
  ["🔥", ["Good calls in a row multiply your points.", "القرارات الصحيحة المتتالية تضاعف نقاطك."]],
  ["🏆", ["Beat your best score and climb the ranks.", "تجاوز أفضل نتيجة لك وارتقِ في الرتب."]],
];

export default function Intro({ tx, sound, onDone }: { tx: (pair: Pair) => string; sound: boolean; onDone: () => void }) {
  const [n, setN] = useState(0);
  const scene = SCENES[n];
  useVoice(sound ? tx(scene.says) : null, n === 1 ? 0.78 : 1);   // the criminal has a deeper voice
  useMusic(!sound ? null : n === 1 ? "network" : "room");
  const next = () => { if (n === 0 && sound) sfx("laugh"); setN(n + 1); };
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
        <p className="sh-quote">“{tx(scene.says)}”</p>
        {n === 2 && <ul className="sh-steps">{RULES.map(([icon, text]) => <li key={icon} className="sh-box"><span aria-hidden="true">{icon}</span>{tx(text)}</li>)}</ul>}
        <div className="flex flex-wrap gap-3 pt-2">
          <button type="button" className="sh-btn main px-8 text-lg" onClick={() => (n < SCENES.length - 1 ? next() : onDone())}>{n < SCENES.length - 1 ? tx(["Next", "التالي"]) : tx(["Practise first", "تدرّب أولًا"])}</button>
          {n < SCENES.length - 1 && <button type="button" className="sh-btn" onClick={() => setN(SCENES.length - 1)}>{tx(["Skip the story", "تخطَّ القصة"])}</button>}
        </div>
      </div>
    </section>
  );
}

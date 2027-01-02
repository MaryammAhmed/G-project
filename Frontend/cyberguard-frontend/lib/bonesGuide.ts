/*
  What Bones knows without any AI: a guide for every page, and safety tips.
  Every line is [English, Arabic]. He never gives away the answer to a level.
*/
import { finaleStatus, levelDone, type ProgressSnapshot } from "@/lib/progress";

export type Pair = [string, string];

/** Realm pages in playing order: address, progress number, the name the chat server uses, and the name on the map. */
const REALMS: { slug: string; module: number; chat: string; name: Pair }[] = [
  { slug: "vault", module: 1, chat: "lockedout", name: ["Locked Out", "كلمات المرور"] },
  { slug: "spot-the-phish", module: 2, chat: "phished", name: ["Phished", "التصيد"] },
  { slug: "social-engineering", module: 3, chat: "manipulated", name: ["Manipulated", "التلاعب"] },
  { slug: "safe-ai", module: 4, chat: "overshared", name: ["OverShared", "الذكاء الاصطناعي الآمن"] },
  { slug: "breached", module: 6, chat: "breached", name: ["Breached", "مكان العمل"] },
];

const GUIDES: [RegExp, Pair][] = [
  [/^\/$/, ["Welcome! Play The Shift to spot fakes at a real-looking job, or open the world map and pick a realm. I'll be with you the whole way.", "أهلًا بك! العب «المناوبة» لتكشف الخدع في وظيفة تبدو حقيقية، أو افتح خريطة العالم واختر مجالًا. سأكون معك طوال الطريق."]],
  [/^\/login/, ["Type your username and password here. Then I'll get a 6-digit code sent to your email. Never tell me your password. Never tell anyone!", "اكتب اسم المستخدم وكلمة المرور هنا، ثم سيصلك رمز من 6 أرقام على بريدك. لا تخبرني بكلمة مرورك أبدًا، ولا تخبر بها أحدًا!"]],
  [/^\/register/, ["Make your account here. Use a long password you don't use anywhere else. The list shows what is still missing.", "أنشئ حسابك هنا. استخدم كلمة مرور طويلة لا تستخدمها في أي مكان آخر. ستوضح لك القائمة ما ينقصها."]],
  [/^\/verify-otp/, ["Look in your email for a 6-digit code and type it here. Can't find it? Check the spam folder.", "ابحث في بريدك عن رمز من 6 أرقام واكتبه هنا. لم تجده؟ تفقّد مجلد الرسائل غير المرغوبة."]],
  [/^\/(forgot|reset)-password/, ["Forgot your password? It happens. We'll email you a safe link, then you choose a new one.", "نسيت كلمة المرور؟ يحدث ذلك. سنرسل إلى بريدك رابطًا آمنًا، ثم تختار كلمة مرور جديدة."]],
  [/^\/map/, ["This is the world map. Every island is a realm with five short levels. Pick any one you like, nothing is locked. The Takeover is the final boss.", "هذه خريطة العالم. كل جزيرة مجال فيه خمسة مستويات قصيرة. اختر ما يعجبك، فلا شيء مقفل. «الاستيلاء» هو الزعيم الأخير."]],
  [/^\/mission\/takeover/, ["This is the boss fight! 12 questions from all the realms. A right answer hits the rogue AI, a wrong one breaks a shield. Read slowly, there is no timer.", "هذه مواجهة الزعيم! 12 سؤالًا من كل المجالات. الإجابة الصحيحة تصيب الذكاء المارق، والخاطئة تكسر درعًا. اقرأ بهدوء، فلا يوجد مؤقت."]],
  [/^\/mission\/[^/]+\/\d/, ["Read the story, then choose what you would really do. You have 3 shields, and a risky choice breaks one. If you see “need a hint?”, press it. That's not cheating.", "اقرأ القصة ثم اختر ما ستفعله حقًا. لديك 3 دروع، والاختيار الخطير يكسر واحدًا. إذا رأيت زر التلميح فاضغط عليه، فهذا ليس غشًا."]],
  [/^\/mission\//, ["These are the five levels of this realm. Press one to play. Finish it to win a badge, and replay any level whenever you like.", "هذه مستويات هذا المجال الخمسة. اضغط على أحدها للعب. أنهِه لتفوز بشارة، ويمكنك إعادة أي مستوى متى شئت."]],
  [/^\/chat/, ["This is Cipher's room. Cipher gives long, detailed lessons. Pick a realm at the top, then ask. For quick help, just ask me!", "هذه غرفة سايفر. يقدّم سايفر دروسًا مفصّلة. اختر مجالًا من الأعلى ثم اسأل. وللمساعدة السريعة، اسألني أنا!"]],
  [/^\/profile/, ["This is your profile: your points, your badges and how far you got in every realm. Your privacy settings are here too.", "هذا ملفك الشخصي: نقاطك وشاراتك ومدى تقدمك في كل مجال. وستجد هنا خيارات الخصوصية أيضًا."]],
  [/^\/certificate/, ["This is where your certificate lives. Finish all the realms to earn it, then print it and show off.", "هنا شهادتك. أكمل كل المجالات لتحصل عليها، ثم اطبعها وتباهَ بها."]],
  [/^\/company/, ["This page is for teams. Make a team or join one with a code, and learn together.", "هذه الصفحة للفرق. أنشئ فريقًا أو انضم إلى فريق برمز، وتعلّموا معًا."]],
  [/^\/admin/, ["This is the control room. Only admins can see the numbers here.", "هذه غرفة التحكم. لا يرى الأرقام هنا إلا المشرفون."]],
  [/^\/privacy/, ["This page says what we save about you and why. Reading this before you sign up anywhere is a smart habit.", "توضح هذه الصفحة ما نحفظه عنك ولماذا. قراءة مثل هذه الصفحة قبل التسجيل في أي موقع عادة ذكية."]],
];

export const guideFor = (path: string): Pair =>
  GUIDES.find(([page]) => page.test(path))?.[1] ?? ["I'm Bones, your guide. Ask me anything about staying safe online.", "أنا عظام، مرشدك. اسألني أي شيء عن الأمان على الإنترنت."];

export const STUCK: Pair[] = [
  ["Ask three things. Who is really sending this? What do they want from me? Why are they rushing me? The odd one out is your clue.", "اسأل نفسك ثلاثة أسئلة: من المرسل حقًا؟ ماذا يريد مني؟ ولماذا يستعجلني؟ الإجابة الغريبة هي الدليل."],
  ["Not sure between two answers? Pick the one where you stop and check in a way you already trust.", "محتار بين إجابتين؟ اختر التي تتوقف فيها وتتحقق بطريقة تثق بها من قبل."],
  ["Look at the picture beside the story too. It changes when something is wrong.", "انظر أيضًا إلى الصورة بجانب القصة، فهي تتغير عندما يكون هناك خطأ ما."],
];

export const TIPS: Pair[] = [
  ["Use a different password for every account. Then one leak can't open all your doors.", "استخدم كلمة مرور مختلفة لكل حساب، فلا يفتح تسريب واحد كل أبوابك."],
  ["Nobody honest asks for your login code. Not the bank, not support, not a friend.", "لا يطلب أي شخص صادق رمز الدخول منك: لا البنك ولا الدعم ولا صديق."],
  ["If a message makes you panic, stop for a moment. Rushing you is the trick.", "إذا أخافتك رسالة فتوقف لحظة. استعجالك هو الخدعة نفسها."],
  ["Don't use the link in the message. Open the site yourself, the way you always do.", "لا تستخدم الرابط الموجود في الرسالة. افتح الموقع بنفسك كما تفعل دائمًا."],
  ["Don't tell an AI chat your secrets. No passwords, no ID numbers, no private photos.", "لا تخبر دردشة الذكاء الاصطناعي بأسرارك: لا كلمات مرور ولا أرقام هوية ولا صور خاصة."],
  ["Turn on two-step sign-in. A stolen password is then not enough to get in.", "فعّل التحقق بخطوتين، فلا تكفي كلمة المرور المسروقة وحدها للدخول."],
];

/** The realm this page belongs to, in the chat server's words. */
export const chatModule = (path: string) => REALMS.find((r) => path.startsWith(`/mission/${r.slug}`))?.chat ?? null;

/** The next thing to play: the first unfinished level, then the boss, then the certificate. */
export function nextStep(snap: ProgressSnapshot | null): { text: Pair; href: string; button: Pair } {
  for (const realm of REALMS) {
    const level = [1, 2, 3, 4, 5].find((n) => !levelDone(realm.module, n, snap));
    if (level) return {
      text: [`Next up: ${realm.name[0]}, level ${level}. Shall we?`, `التالي: «${realm.name[1]}»، المستوى ${level}. هيا بنا؟`],
      href: `/mission/${realm.slug}/${level}`, button: ["Take me there", "خذني إلى هناك"],
    };
  }
  return finaleStatus(snap) !== "completed"
    ? { text: ["You finished every realm! Only the boss is left. Time to beat the rogue AI.", "أكملت كل المجالات! لم يبقَ إلا الزعيم. حان وقت هزيمة الذكاء المارق."], href: "/mission/takeover", button: ["Fight the boss", "واجه الزعيم"] }
    : { text: ["You beat everything! Go and get your certificate. I'm so proud my ribs hurt.", "تغلبت على كل شيء! اذهب واحصل على شهادتك. أنا فخور بك حتى آلمتني ضلوعي."], href: "/certificate", button: ["My certificate", "شهادتي"] };
}

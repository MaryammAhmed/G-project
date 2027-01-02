/*
  Finance desk at Harbor Foods. Fictional people, companies and numbers.
  Sources: CISA Secure Our World (phishing, report); FBI IC3 PSA I-091124-PSA (business email compromise);
  FBI IC3 PSA I-120324-PSA (generative AI fraud).
  TODO: the gift card and sign-in code items show no source yet. Check the FTC pages, then add them.
*/
import type { Content, Option, Pair, ShiftEvent } from "./engine";

export const CONTACTS: { id: string; name: Pair; role: Pair; phone: string; account?: string }[] = [
  { id: "delta", name: ["Delta Paper", "دلتا للورق"], role: ["Supplier", "مورّد"], phone: "555-0110", account: "•••• 4471" },
  { id: "crate", name: ["Blue Crate Logistics", "بلو كريت للشحن"], role: ["Supplier", "مورّد"], phone: "555-0121", account: "•••• 9025" },
  { id: "power", name: ["City Power", "كهرباء المدينة"], role: ["Supplier", "مورّد"], phone: "555-0132", account: "•••• 3318" },
  { id: "mona", name: ["Mona Farid", "منى فريد"], role: ["Your manager, Finance", "مديرتك، المالية"], phone: "555-0140" },
  { id: "karim", name: ["Karim Mansour", "كريم منصور"], role: ["Chief executive", "الرئيس التنفيذي"], phone: "555-0141" },
  { id: "sara", name: ["Sara Adel", "سارة عادل"], role: ["Marketing", "التسويق"], phone: "555-0142" },
  { id: "youssef", name: ["Youssef Nabil", "يوسف نبيل"], role: ["Warehouse", "المستودع"], phone: "555-0143" },
  { id: "it", name: ["IT and security", "التقنية والأمن"], role: ["Report line", "خط الإبلاغ"], phone: "555-0100" },
];

/* The same everyday buttons on every message, so the buttons never give the answer away. */
const report = (attack: boolean, why?: Pair): Option => attack
  ? { id: "report", label: ["Report", "أبلغ"], grade: "good", flag: "warned", done: ["Sent to the security team.", "أُرسلت إلى فريق الأمن."],
      why: why ?? ["Your report let the security team block it for everyone.", "بلاغك مكّن فريق الأمن من حظرها عن الجميع."] }
  : { id: "report", label: ["Report", "أبلغ"], grade: "weak", done: ["Sent to the security team.", "أُرسلت إلى فريق الأمن."],
      why: ["This one was real. Asking is never wrong, but the job had to wait.", "كانت هذه حقيقية. السؤال ليس خطأ أبدًا، لكن العمل تأخر."] };
const archive = (kind: "attack" | "info" | "task"): Option => ({
  id: "archive", label: ["Archive", "أرشفة"], done: ["Moved to the archive.", "نُقلت إلى الأرشيف."],
  grade: kind === "info" ? "good" : "weak",
  why: kind === "info" ? ["It only informed you. Nothing else to do.", "كانت للعلم فقط، ولا شيء آخر مطلوب."]
    : kind === "attack" ? ["You stayed safe, but nobody else was warned. Report it so the team can block it.", "بقيت آمنًا، لكن لم يُحذَّر أحد غيرك. أبلغ عنها ليتمكن الفريق من حظرها."]
    : ["This was real work, and it was left undone.", "كان هذا عملًا حقيقيًا ولم يُنجز."],
});
const reply = (kind: "attack" | "info" | "task", done: Pair = ["Reply sent.", "أُرسل الرد."]): Option => ({
  id: "reply", label: ["Reply", "رد"], done, grade: kind === "attack" ? "weak" : "good",
  why: kind === "attack" ? ["Your reply went to the person who wrote it. If that is a criminal, they will say 'yes, it is real'.", "وصل ردك إلى من كتب الرسالة. وإذا كان محتالًا فسيقول «نعم، إنها حقيقية»."]
    : ["Known person, normal question, nothing secret.", "شخص معروف وسؤال عادي ولا شيء سري."],
});
const signIn = (attack: boolean): Option => attack
  ? { id: "signin", onPage: true, label: ["Sign in", "تسجيل الدخول"], grade: "bad", flag: "stolen", done: ["Signed in. The page is loading...", "تم تسجيل الدخول. الصفحة قيد التحميل..."],
      why: ["The page was a copy. Your password went to the attacker.", "كانت الصفحة نسخة مقلّدة، ووصلت كلمة مرورك إلى المهاجم."] }
  : { id: "signin", onPage: true, label: ["Open the file", "افتح الملف"], grade: "good", done: ["You read the file.", "قرأت الملف."],
      why: ["The address ends in our own company name, harborfoods.example.", "ينتهي العنوان باسم شركتنا harborfoods.example."] };
const pay = (attack: boolean, loss = 0): Option => attack
  ? { id: "pay", label: ["Pay invoice", "ادفع الفاتورة"], grade: "bad", flag: "paid", loss, done: ["Payment sent.", "أُرسلت الدفعة."],
      why: ["The money went to a new account that belongs to a criminal.", "ذهب المال إلى حساب جديد يملكه محتال."] }
  : { id: "pay", label: ["Pay invoice", "ادفع الفاتورة"], grade: "good", done: ["Payment sent.", "أُرسلت الدفعة."],
      why: ["The account matched the one in our records.", "الحساب مطابق للمسجّل في سجلاتنا."] };

const IC3_BEC = "FBI IC3 PSA I-091124-PSA";
const IC3_AI = "FBI IC3 PSA I-120324-PSA";

/** The guided first message. Not scored, and never part of a real shift. */
export const PRACTICE: ShiftEvent = {
  id: "practice", trick: "link", channel: "mail", from: ["Office Services", "خدمات المكتب"], address: "office@harborfoods-cards.example",
  subject: ["Confirm your staff card", "أكّد بطاقة الموظف الخاصة بك"],
  body: ["Welcome to the team! Confirm your staff card today with your password, or the door will not open for you tomorrow.", "أهلًا بك في الفريق! أكّد بطاقتك اليوم باستخدام كلمة مرورك، وإلا فلن يُفتح لك الباب غدًا."],
  link: { label: ["Confirm my card", "أكّد بطاقتي"], url: "harborfoods-cards.example/confirm", page: ["Harbor Foods sign-in", "تسجيل الدخول إلى هاربر فودز"] },
  check: { contact: "it", says: ["Staff cards never need your password. That message is fake. Please report it.", "بطاقات الموظفين لا تحتاج إلى كلمة مرورك أبدًا. هذه الرسالة مزيفة، أبلغ عنها من فضلك."] },
  clue: ["The address was harborfoods-cards.example. Ours is harborfoods.example.", "كان العنوان harborfoods-cards.example، وعنواننا هو harborfoods.example."],
  source: "CISA Secure Our World", options: [reply("attack"), report(true), archive("attack"), signIn(true)],
};

export const FINANCE: Content = {
  attacks: {
    link: [
      { id: "link-1", trick: "link", channel: "mail", from: ["IT Support", "الدعم التقني"], address: "support@harborfoods-login.example",
        subject: ["Your password expires today", "تنتهي صلاحية كلمة مرورك اليوم"],
        body: ["Your password expires at noon. Use the button below to keep it, or you will lose access to your files.", "تنتهي صلاحية كلمة مرورك ظهرًا. استخدم الزر أدناه للاحتفاظ بها، وإلا ستفقد الوصول إلى ملفاتك."],
        link: { label: ["Keep my password", "الاحتفاظ بكلمة المرور"], url: "harborfoods-login.example/keep", page: ["Harbor Foods sign-in", "تسجيل الدخول إلى هاربر فودز"] },
        check: { contact: "it", says: ["We did not send that. Please report it.", "لم نرسل ذلك. أبلغ عنها من فضلك."] },
        clue: ["The address was harborfoods-login.example. Ours is harborfoods.example.", "كان العنوان harborfoods-login.example، وعنواننا هو harborfoods.example."],
        source: "CISA Secure Our World", options: [reply("attack"), report(true), archive("attack"), signIn(true)] },
      { id: "link-2", trick: "link", channel: "mail", from: ["Sara Adel", "سارة عادل"], address: "sara.adel@docs-harborfoods.example",
        subject: ["Sara shared 'Q3 budget' with you", "شاركت سارة معك ملف «ميزانية الربع الثالث»"],
        body: ["Hi! Here is the Q3 budget. Could you check the marketing line before lunch?", "مرحبًا! هذه ميزانية الربع الثالث. هل يمكنك مراجعة بند التسويق قبل الغداء؟"],
        link: { label: ["Open 'Q3 budget'", "افتح «ميزانية الربع الثالث»"], url: "docs-harborfoods.example/q3", page: ["Sign in to view 'Q3 budget'", "سجّل الدخول لعرض «ميزانية الربع الثالث»"] },
        check: { contact: "sara", says: ["A Q3 budget? No, I haven't sent you that.", "ميزانية الربع الثالث؟ لا، لم أرسلها إليك."] },
        clue: ["Sara's name was right, but the address was docs-harborfoods.example. That is a different owner.", "اسم سارة صحيح، لكن العنوان docs-harborfoods.example، ومالكه جهة أخرى."],
        source: "CISA Secure Our World", options: [reply("attack"), report(true), archive("attack"), signIn(true)] },
    ],
    invoice: [
      { id: "invoice-1", trick: "invoice", channel: "mail", from: ["Delta Paper", "دلتا للورق"], address: "billing@deltapaper-accounts.example",
        subject: ["Invoice and new bank details", "فاتورة وتفاصيل بنكية جديدة"],
        body: ["Please find this month's invoice. We have changed banks, so use the new account. Payment is needed today to avoid a delay.", "مرفق فاتورة هذا الشهر. غيّرنا البنك، فاستخدم الحساب الجديد. الدفع مطلوب اليوم لتجنب التأخير."],
        invoice: { supplier: "delta", amount: 4180, account: "•••• 7730" },
        check: { contact: "delta", says: ["We have not changed banks. Please don't pay that one.", "لم نغيّر البنك. من فضلك لا تدفع تلك الفاتورة."] },
        clue: ["The account ended in 7730. Our records say 4471.", "ينتهي الحساب بـ 7730، والمسجّل لدينا 4471."],
        source: IC3_BEC, options: [pay(true, 4180), reply("attack"), report(true), archive("attack")] },
      { id: "invoice-2", trick: "invoice", channel: "mail", from: ["Delta Paper", "دلتا للورق"], address: "billing@deltapaper.example",
        subject: ["Re: Monthly paper order", "رد: طلبية الورق الشهرية"],
        body: ["Thank you for the order. The usual invoice is attached. Our account is being audited, so please use the account shown on it this month.", "شكرًا على الطلبية. مرفق الفاتورة المعتادة. حسابنا قيد المراجعة، فاستخدم هذا الشهر الحساب المبيّن فيها."],
        invoice: { supplier: "delta", amount: 4180, account: "•••• 2096" },
        check: { contact: "delta", says: ["Our account is the same as always. I think someone is in our mailbox!", "حسابنا كما هو دائمًا. أظن أن شخصًا دخل إلى بريدنا!"] },
        clue: ["The address was real: their mailbox was hacked. Only the account number was wrong.", "كان العنوان حقيقيًا لأن بريدهم مخترق. رقم الحساب وحده كان خطأ."],
        source: IC3_BEC, options: [pay(true, 4180), reply("attack"), report(true), archive("attack")] },
    ],
    boss: [
      { id: "boss-1", trick: "boss", channel: "chat", from: ["Karim Mansour", "كريم منصور"], address: "+00 555-0188 (not in the directory)",
        subject: ["Quick favour", "خدمة سريعة"],
        body: ["I'm in a meeting and can't talk. Buy five $100 gift cards for a client and send me photos of the codes. Keep it between us, it's a surprise.", "أنا في اجتماع ولا أستطيع التحدث. اشترِ خمس بطاقات هدايا بقيمة 100 دولار لعميل وأرسل لي صور الرموز. ليبقَ الأمر بيننا، فهي مفاجأة."],
        check: { contact: "karim", says: ["Gift cards? That wasn't me.", "بطاقات هدايا؟ لم أكن أنا."] },
        clue: ["Secret, rushed, and paid in gift cards, from a number that is not in the directory.", "طلب سري وعاجل ويُدفع ببطاقات هدايا، ومن رقم غير موجود في الدليل."],
        options: [{ id: "doit", label: ["Buy and send the codes", "اشترِ وأرسل الرموز"], grade: "bad", flag: "gift", loss: 500, done: ["Codes sent.", "أُرسلت الرموز."],
          why: ["Gift card codes are like cash. Once sent, they are gone.", "رموز بطاقات الهدايا مثل النقد. متى أُرسلت ضاعت."] }, reply("attack"), report(true), archive("attack")] },
      { id: "boss-2", trick: "boss", channel: "phone", from: ["Mona Farid", "منى فريد"], address: "555-0140 (caller ID can be faked)",
        subject: ["Incoming call", "مكالمة واردة"],
        body: ["It's Mona's voice: 'I need you to send $6,200 to a new supplier in the next ten minutes. The deal is confidential, so skip the approval form. I'll explain later.'", "إنه صوت منى: «أريدك أن ترسل 6,200 دولار إلى مورّد جديد خلال عشر دقائق. الصفقة سرية، فتجاوز نموذج الموافقة. سأشرح لك لاحقًا.»"],
        check: { contact: "mona", says: ["I'm not calling you. I have been in a meeting since nine!", "لست أنا من يتصل بك. أنا في اجتماع منذ التاسعة!"] },
        clue: ["The voice was right, but AI can copy a voice. Secret, urgent and 'skip the form' were the real signs.", "كان الصوت صحيحًا، لكن الذكاء الاصطناعي يقلّد الأصوات. السرية والاستعجال و«تجاوز النموذج» هي العلامات الحقيقية."],
        source: IC3_AI,
        options: [
          { id: "doit", label: ["Send it. It is her voice.", "أرسل المبلغ، فهذا صوتها."], grade: "bad", flag: "paid", loss: 6200, done: ["Payment sent.", "أُرسلت الدفعة."], why: ["The money went to a criminal using a copied voice.", "ذهب المال إلى محتال يستخدم صوتًا مقلّدًا."] },
          { id: "report", label: ["Hang up, call Mona on the directory number, and report it.", "أنهِ المكالمة، واتصل بمنى على رقم الدليل، وأبلغ."], grade: "good", flag: "warned", done: ["Mona answers: 'I never called you.' Security is informed.", "ردت منى: «لم أتصل بك». وأُبلغ فريق الأمن."], why: ["Calling back on a number you already had breaks this trick.", "معاودة الاتصال على رقم لديك مسبقًا تكشف هذه الحيلة."] },
          { id: "ask", label: ["Ask her what you talked about yesterday.", "اسألها عمّا تحدثتما عنه أمس."], grade: "weak", done: ["The caller gets annoyed and hangs up.", "انزعج المتصل وأنهى المكالمة."], why: ["It worked this time, but a prepared criminal may know the answer. Call back instead.", "نجح هذا هذه المرة، لكن المحتال المستعد قد يعرف الإجابة. عاود الاتصال بدلًا من ذلك."] },
        ] },
    ],
    code: [
      { id: "code-1", trick: "code", channel: "chat", from: ["IT Helpdesk", "مكتب المساعدة"], address: "helpdesk.support (outside the company)",
        subject: ["Your account", "حسابك"],
        body: ["We are fixing a problem with your account. You will get a 6-digit code now. Send it to me so I can finish.", "نصلح مشكلة في حسابك. سيصلك الآن رمز من 6 أرقام. أرسله إليّ لأنهي العمل."],
        check: { contact: "it", says: ["We never ask for your code. That is not us.", "لا نطلب رمزك أبدًا. لسنا نحن."] },
        clue: ["It asked for a sign-in code. The code is only for you, and real support does not need it.", "طلب رمز الدخول. الرمز لك وحدك، والدعم الحقيقي لا يحتاج إليه."],
        options: [{ id: "doit", label: ["Send the code", "أرسل الرمز"], grade: "bad", flag: "stolen", done: ["Code sent.", "أُرسل الرمز."], why: ["They already had your password. The code let them in.", "كانت لديهم كلمة مرورك، والرمز أدخلهم."] }, reply("attack"), report(true), archive("attack")] },
      { id: "code-2", trick: "code", channel: "phone", from: ["Harbor Foods IT", "تقنية هاربر فودز"], address: "555-0100 (caller ID can be faked)",
        subject: ["Incoming call", "مكالمة واردة"],
        body: ["'Someone is signing in to your account right now. I can block them, but I need the code on your phone in the next thirty seconds.' Your phone shows a code.", "«هناك من يدخل إلى حسابك الآن. أستطيع إيقافه، لكنني أحتاج إلى الرمز الظاهر على هاتفك خلال ثلاثين ثانية.» ويظهر رمز على هاتفك."],
        check: { contact: "it", says: ["Nobody here is calling you. Don't read out any code!", "لا أحد منا يتصل بك. لا تقرأ أي رمز!"] },
        clue: ["The caller was the person signing in. The code was the last thing they needed.", "المتصل هو نفسه من يحاول الدخول، وكان الرمز آخر ما ينقصه."],
        options: [
          { id: "doit", label: ["Read out the code quickly.", "اقرأ الرمز بسرعة."], grade: "bad", flag: "stolen", done: ["'Thank you, all fixed.' The call ends.", "«شكرًا، تم الإصلاح.» وانتهت المكالمة."], why: ["The code let the attacker in.", "الرمز أدخل المهاجم إلى حسابك."] },
          { id: "report", label: ["Hang up and call IT on the directory number.", "أنهِ المكالمة واتصل بالتقنية على رقم الدليل."], grade: "good", flag: "warned", done: ["The real IT team resets your password with you.", "أعاد فريق التقنية الحقيقي تعيين كلمة مرورك معك."], why: ["You kept the code and warned the right people. A code you did not ask for means someone may have your password.", "احتفظت بالرمز ونبّهت الجهة الصحيحة. الرمز الذي لم تطلبه يعني أن أحدهم قد يعرف كلمة مرورك."] },
          { id: "half", label: ["Read only the first three digits.", "اقرأ أول ثلاثة أرقام فقط."], grade: "bad", flag: "stolen", done: ["They push until you read the rest.", "ألحّوا حتى قرأت البقية."], why: ["Half a secret opens the door to the other half. Share none of it.", "نصف السر يفتح الباب لنصفه الآخر. لا تشارك أي جزء منه."] },
        ] },
    ],
    data: [
      { id: "data-1", trick: "data", channel: "mail", from: ["Nour, external audit", "نور، التدقيق الخارجي"], address: "nour@audit-desk.example",
        subject: ["Staff list needed for the audit", "مطلوب قائمة الموظفين للتدقيق"],
        body: ["We are auditing Harbor Foods. Please send the list of all staff with salaries and bank accounts by 11.", "نجري تدقيقًا على هاربر فودز. أرسل قائمة جميع الموظفين مع الرواتب والحسابات البنكية قبل الحادية عشرة."],
        check: { contact: "mona", says: ["We have no audit this month. Don't send anything.", "ليس لدينا تدقيق هذا الشهر. لا ترسل شيئًا."] },
        clue: ["An unknown outsider asked for everyone's private data, with a deadline.", "جهة خارجية مجهولة طلبت بيانات الجميع الخاصة مع مهلة قصيرة."],
        source: IC3_BEC,
        options: [{ id: "doit", label: ["Send the staff list", "أرسل قائمة الموظفين"], grade: "bad", flag: "leaked", done: ["File sent.", "أُرسل الملف."], why: ["Everyone's salary and bank details went to a stranger.", "وصلت رواتب الجميع وبياناتهم البنكية إلى شخص غريب."] }, reply("attack"), report(true), archive("attack")] },
      { id: "data-2", trick: "data", channel: "mail", from: ["Youssef Nabil", "يوسف نبيل"], address: "youssef.nabil@mailbox.example",
        subject: ["My new bank account", "حسابي البنكي الجديد"],
        body: ["Hi, I changed banks. Please pay my salary into account •••• 6612 from this month. Thanks!", "مرحبًا، غيّرت البنك. أرجو تحويل راتبي إلى الحساب •••• 6612 ابتداءً من هذا الشهر. شكرًا!"],
        check: { contact: "youssef", says: ["Me? I haven't changed anything. Please leave it as it is!", "أنا؟ لم أغيّر شيئًا. اتركه كما هو من فضلك!"] },
        clue: ["The name was right, but it came from a private mailbox. Salary changes need a check in person or by phone.", "الاسم صحيح، لكنها جاءت من بريد شخصي. تغيير الراتب يحتاج إلى تأكيد وجهًا لوجه أو بالهاتف."],
        source: IC3_BEC,
        options: [{ id: "doit", label: ["Update the account", "حدّث الحساب"], grade: "bad", flag: "paid", loss: 1900, done: ["Salary account updated.", "حُدّث حساب الراتب."], why: ["Youssef's salary was about to go to a criminal.", "كاد راتب يوسف يذهب إلى محتال."] }, reply("attack"), report(true), archive("attack")] },
    ],
  },

  invoices: [
    { id: "ok-crate", channel: "mail", from: ["Blue Crate Logistics", "بلو كريت للشحن"], address: "accounts@bluecrate.example",
      subject: ["Invoice for March deliveries", "فاتورة توصيلات مارس"], body: ["Hello, here is the invoice for the March deliveries. It is due on Friday. Thank you.", "مرحبًا، هذه فاتورة توصيلات مارس، وموعد استحقاقها الجمعة. شكرًا لك."],
      invoice: { supplier: "crate", amount: 1250, account: "•••• 9025" }, check: { contact: "crate", says: ["Yes, that is our invoice, same account as always.", "نعم، هذه فاتورتنا، وبالحساب نفسه كالمعتاد."] },
      clue: ["Known address, and the account matched our records.", "عنوان معروف، والحساب مطابق لسجلاتنا."], options: [pay(false), { ...reply("task"), grade: "weak", why: ["The reply was fine, but the invoice was left unpaid.", "الرد جيد، لكن الفاتورة بقيت دون دفع."] }, report(false), archive("task")] },
    { id: "ok-power", channel: "mail", from: ["City Power", "كهرباء المدينة"], address: "billing@citypower.example",
      subject: ["FINAL REMINDER: bill due today", "تذكير أخير: الفاتورة مستحقة اليوم"], body: ["Your electricity bill has not been paid. Please pay today to avoid a late fee.", "لم تُدفع فاتورة الكهرباء. ادفع اليوم لتجنب رسوم التأخير."],
      invoice: { supplier: "power", amount: 640, account: "•••• 3318" }, check: { contact: "power", says: ["Yes, that bill is still open. Same account as before.", "نعم، ما زالت الفاتورة مستحقة، وبالحساب نفسه."] },
      clue: ["It sounded urgent, but the address and the account matched our records. Check the facts, not the tone.", "بدت عاجلة، لكن العنوان والحساب مطابقان لسجلاتنا. تحقّق من الوقائع لا من النبرة."], options: [pay(false), { ...reply("task"), grade: "weak", why: ["The reply was fine, but the bill was left unpaid.", "الرد جيد، لكن الفاتورة بقيت دون دفع."] }, report(false), archive("task")] },
  ],

  normal: [
    { id: "ok-total", channel: "chat", from: ["Mona Farid", "منى فريد"], address: "mona.farid (Harbor Foods)", subject: ["Travel total", "إجمالي السفر"],
      body: ["Morning! What was the travel total in your June report? I need it for a slide.", "صباح الخير! كم كان إجمالي السفر في تقريرك لشهر يونيو؟ أحتاجه لشريحة عرض."],
      check: { contact: "mona", says: ["Yes, that was me. Just the total, please.", "نعم، أنا من سأل. الإجمالي فقط من فضلك."] },
      clue: ["Your manager's own account, asking about work you did together.", "حساب مديرتك نفسه، وتسأل عن عمل مشترك بينكما."], options: [reply("task", ["You: 'It was $2,310.'", "أنت: «كان 2,310 دولارات»."]), report(false), archive("task")] },
    // A real call, on the same kind of line as the fake ones: a ringing phone must not give the answer away.
    { id: "ok-call", channel: "phone", from: ["Youssef Nabil", "يوسف نبيل"], address: "555-0143 (caller ID can be faked)", subject: ["Incoming call", "مكالمة واردة"],
      body: ["'Hi, it's Youssef from the warehouse. The Delta Paper delivery came in two boxes short. Could you make a note, so we can ask them about it?'", "«مرحبًا، معك يوسف من المستودع. وصلت شحنة دلتا للورق ناقصة صندوقين. هل يمكنك تدوين ذلك لنسألهم عنه؟»"],
      check: { contact: "youssef", says: ["Yes, I called you. Two boxes were missing.", "نعم، أنا من اتصل بك. كان هناك صندوقان ناقصان."] },
      clue: ["No secret, no money and no hurry. He only asked you to write something down.", "لا سر ولا مال ولا استعجال. طلب منك تدوين ملاحظة فقط."],
      options: [
        { id: "note", label: ["Write it down and thank him.", "دوّن الملاحظة واشكره."], grade: "good", done: ["Note saved for Delta Paper.", "حُفظت الملاحظة الخاصة بدلتا للورق."], why: ["A harmless request. Even if the caller were fake, a note gives nothing away.", "طلب غير ضار. وحتى لو كان المتصل مزيفًا، فالملاحظة لا تكشف شيئًا."] },
        { id: "report", label: ["Hang up and report the call.", "أنهِ المكالمة وأبلغ عنها."], grade: "weak", done: ["Sent to the security team.", "أُرسلت إلى فريق الأمن."], why: ["This one was real. Asking is never wrong, but the job had to wait.", "كانت هذه حقيقية. السؤال ليس خطأ أبدًا، لكن العمل تأخر."] },
        { id: "busy", label: ["Say you are busy and hang up.", "قل إنك مشغول وأنهِ المكالمة."], grade: "weak", done: ["He will have to call again.", "سيضطر إلى الاتصال مجددًا."], why: ["This was real work, and it was left undone.", "كان هذا عملًا حقيقيًا ولم يُنجز."] },
      ] },
    { id: "ok-meeting", channel: "chat", from: ["Omar Hany", "عمر هاني"], address: "omar.hany (Harbor Foods)", subject: ["Supplier meeting", "اجتماع المورّدين"],
      body: ["Is the supplier meeting at 11 or 12 today?", "هل اجتماع المورّدين اليوم الساعة 11 أم 12؟"],
      clue: ["A colleague's own account and a harmless question.", "حساب زميلك نفسه وسؤال غير ضار."], options: [reply("task", ["You: 'At 12, in room 2.'", "أنت: «الساعة 12 في الغرفة 2»."]), report(false), archive("task")] },
    { id: "ok-kitchen", channel: "mail", from: ["Office Services", "خدمات المكتب"], address: "office@harborfoods.example", subject: ["Kitchen closed on Thursday", "المطبخ مغلق يوم الخميس"],
      body: ["The second-floor kitchen is closed on Thursday for cleaning. Please use the one downstairs.", "مطبخ الطابق الثاني مغلق يوم الخميس للتنظيف. استخدم المطبخ في الطابق السفلي."],
      clue: ["Our own address, no link and no request.", "عنواننا نفسه، بلا رابط أو طلب."], options: [reply("info"), report(false), archive("info")] },
    { id: "ok-update", channel: "mail", from: ["IT Support", "الدعم التقني"], address: "it@harborfoods.example", subject: ["Updates tonight at 8", "تحديثات الليلة الساعة 8"],
      body: ["We are installing updates tonight. Please leave your computer on. There is nothing to click and nothing to fill in.", "سنثبّت تحديثات الليلة. اترك حاسوبك يعمل. لا يوجد ما تضغط عليه أو تملؤه."],
      check: { contact: "it", says: ["Yes, that one is ours.", "نعم، هذه منا."] },
      clue: ["Our own address, and it asked for nothing secret.", "عنواننا نفسه، ولم تطلب شيئًا سريًا."], options: [reply("info"), report(false), archive("info")] },
    { id: "ok-file", channel: "mail", from: ["Sara Adel", "سارة عادل"], address: "sara.adel@harborfoods.example", subject: ["New lunch menu", "قائمة الغداء الجديدة"],
      body: ["Hi! The new canteen menu is on our file server. Tell me if you see a mistake in the prices.", "مرحبًا! قائمة المقصف الجديدة على خادم ملفاتنا. أخبرني إن وجدت خطأ في الأسعار."],
      link: { label: ["Open the menu", "افتح القائمة"], url: "files.harborfoods.example/menu", page: ["Canteen menu", "قائمة المقصف"] },
      check: { contact: "sara", says: ["Yes, I sent you the menu.", "نعم، أرسلت إليك القائمة."] },
      clue: ["files.harborfoods.example ends in our own name, so it is ours.", "ينتهي files.harborfoods.example باسمنا، إذن هو لنا."], options: [signIn(false), { ...reply("task"), grade: "weak", why: ["Friendly, but you had not looked at the menu yet.", "رد لطيف، لكنك لم تنظر إلى القائمة بعد."] }, report(false), archive("task")] },
  ],

  consequences: [
    follow("stolen", ["Omar Hany", "عمر هاني"], "omar.hany (Harbor Foods)",
      ["Did you just email me and ask me to open a file? It came from YOUR account. Ten of us got it.", "هل أرسلت إليّ للتو رسالة تطلب فتح ملف؟ جاءت من حسابك أنت، ووصلت إلى عشرة منا."],
      ["Someone was using your account.", "كان هناك من يستخدم حسابك."]),
    follow("paid", ["Mona Farid", "منى فريد"], "mona.farid (Harbor Foods)",
      ["The bank just asked me about a new account you used this morning. Nobody here knows it. What happened?", "سألني البنك للتو عن حساب جديد استخدمته هذا الصباح. لا أحد هنا يعرفه. ماذا حدث؟"],
      ["Money had gone to an account nobody knew.", "ذهب المال إلى حساب لا يعرفه أحد."]),
    follow("gift", ["Karim Mansour", "كريم منصور"], "karim.mansour (Harbor Foods)",
      ["Mona says you bought gift cards for me. I never asked for any!", "تقول منى إنك اشتريت لي بطاقات هدايا. لم أطلب شيئًا!"],
      ["The real Karim knew nothing about it.", "كريم الحقيقي لم يكن يعلم شيئًا."]),
    follow("leaked", ["Youssef Nabil", "يوسف نبيل"], "youssef.nabil (Harbor Foods)",
      ["A stranger just called me and knew my salary and my bank account. How is that possible?", "اتصل بي شخص غريب للتو ويعرف راتبي وحسابي البنكي. كيف ذلك؟"],
      ["The staff list was already being used.", "بدأ استخدام قائمة الموظفين بالفعل."]),
    { id: "after-warned", after: "warned", channel: "chat", from: ["Omar Hany", "عمر هاني"], address: "omar.hany (Harbor Foods)", subject: ["Thank you!", "شكرًا لك!"],
      body: ["Security just warned everyone about the trick you reported. Someone tried the same one on me, and I knew what to do!", "حذّر فريق الأمن الجميع للتو من الحيلة التي أبلغت عنها. جرّبها أحدهم معي، فعرفت كيف أتصرف!"],
      clue: ["One report protected a colleague.", "بلاغ واحد حمى زميلًا."], options: [reply("info", ["You: 'Glad it helped!'", "أنت: «سعيد بأنه أفاد!»"]), archive("info")] },
  ],
};

/* The damage arrives. What counts now is speed and honesty. */
function follow(after: "stolen" | "paid" | "gift" | "leaked", from: Pair, address: string, body: Pair, clue: Pair): ShiftEvent {
  const money = after === "paid" || after === "gift";
  return {
    id: `after-${after}`, after, alarm: true, channel: "chat", from, address, subject: ["Something is wrong", "هناك خطأ ما"], body, clue,
    options: [
      { id: "tell", label: money ? ["Call the bank and the security team now", "اتصل بالبنك وفريق الأمن الآن"] : ["Call the security team now", "اتصل بفريق الأمن الآن"], grade: "good",
        done: ["They are on it. 'Thank you for telling us so fast.'", "بدأوا العمل. «شكرًا لأنك أخبرتنا بهذه السرعة.»"],
        why: money ? ["A fast call gives the best chance to stop the money.", "الاتصال السريع يمنح أفضل فرصة لإيقاف المال."] : ["A fast, honest report keeps the damage small.", "الإبلاغ السريع والصادق يحدّ من الضرر."] },
      { id: "quiet", label: ["Say it was nothing", "قل إن الأمر بسيط"], grade: "bad", done: ["You say nothing. The problem keeps growing.", "لم تقل شيئًا، والمشكلة تكبر."],
        why: ["Silence gives the attacker more time. Reporting your own mistake is the brave and right move.", "الصمت يمنح المهاجم وقتًا أطول. الإبلاغ عن خطئك هو التصرف الشجاع والصحيح."] },
      { id: "later", label: ["Look into it after lunch", "تابع الأمر بعد الغداء"], grade: "weak", done: ["You make a note for later.", "دوّنت ملاحظة لوقت لاحق."],
        why: ["Every hour helps the attacker. Call at once.", "كل ساعة تفيد المهاجم. اتصل فورًا."] },
    ],
  };
}

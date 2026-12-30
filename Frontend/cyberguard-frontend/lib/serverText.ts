/* The server answers in English. These are the messages people can act on, in Arabic. */
const ARABIC: Record<string, string> = {
  "This username or email is already used.": "اسم المستخدم أو البريد الإلكتروني مستخدم بالفعل.",
  "Username must be 3 to 30 letters, numbers, dots, dashes or underscores.": "يجب أن يتكوّن اسم المستخدم من 3 إلى 30 حرفًا أو رقمًا أو نقطة أو شرطة، بلا مسافات.",
  "Enter a valid email address.": "أدخل بريدًا إلكترونيًا صحيحًا.",
  "Password must be at least 15 characters. Try four or more random words.": "يجب ألا تقل كلمة المرور عن 15 حرفًا. جرّب أربع كلمات عشوائية أو أكثر.",
  "Password must be at most 128 characters.": "يجب ألا تزيد كلمة المرور على 128 حرفًا.",
  "This password is too easy to guess. Try four or more random words.": "كلمة المرور هذه سهلة التخمين. جرّب أربع كلمات عشوائية أو أكثر.",
  "Too many tries. Wait a few minutes, then try again.": "محاولات كثيرة. انتظر بضع دقائق ثم حاول مجددًا.",
  "Leave your current company first": "غادر شركتك الحالية أولًا.",
  "No company uses this code": "لا توجد شركة تستخدم هذا الرمز.",
  "Make someone else a manager first": "عيّن مديرًا آخر أولًا.",
};

export function serverText(detail: unknown, locale: string, fallback: string): string {
  if (typeof detail !== "string") return fallback;
  return locale === "ar" ? ARABIC[detail] ?? fallback : detail;
}

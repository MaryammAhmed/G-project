import { test, expect, type Page } from '@playwright/test';

const BASE = 'http://localhost:3000';
const FORBIDDEN = [
  "Doesn't exist", 'Real, but says the opposite', 'Real, but about something else',
  'Octopuses have three hearts', 'Fun fact for a group chat',
  'The Battle of Hastings was in 1066', 'Bake the cake at 250',
  'Your exam is in Room 12', 'two adult tablets',
  'Not quite. Re-read what the library found',
];

async function harvest(page: Page, leaks: string[]) {
  const text = await page.evaluate(() => document.body.innerText).catch(() => '');
  for (const f of FORBIDDEN) if (text.includes(f) && !leaks.includes(f)) leaks.push(f);
  return text;
}

async function clickBtn(page: Page, re: RegExp): Promise<boolean> {
  const btns = page.getByRole('button');
  const count = await btns.count().catch(() => 0);
  for (let i = 0; i < count; i++) {
    const b = btns.nth(i);
    if (!(await b.isVisible().catch(() => false))) continue;
    if (!(await b.isEnabled().catch(() => false))) continue;
    const name = ((await b.innerText().catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    if (name && re.test(name)) { await b.click({ timeout: 1500 }).catch(() => {}); return true; }
  }
  return false;
}

test('safe-ai level 3 Arabic: choices fully translated', async ({ page, context }) => {
  test.setTimeout(180000);
  await context.addCookies([{ name: 'cg-locale', value: 'ar', url: BASE }]);
  await page.addInitScript(() => {
    const done = [1, 2, 3, 4].flatMap((m) => [1, 2, 3, 4, 5].map((l) => `${m}-${l}`));
    localStorage.setItem('cg-level-done', JSON.stringify(done));
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${BASE}/mission/safe-ai/3`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);

  const leaks: string[] = [];
  let sawVerdictsArabic = false;
  let sawNotQuiteArabic = false;
  let sawStakesArabicCard = false;
  let triedWrongVerdict = false;
  let shot2 = false, shot3 = false;

  for (let step = 0; step < 90; step++) {
    const text = await harvest(page, leaks);

    // Part 2 verdict choices visible?
    if (/مصدر غير موجود|مصدر حقيقي لكنه يقول العكس|يتناول موضوعًا آخر/.test(text)) sawVerdictsArabic = true;
    if (!shot2 && sawVerdictsArabic) {
      await page.screenshot({ path: '../test-results/arabic-safeai3-part2.png' }).catch(() => {});
      shot2 = true;
    }
    // Wrong-verdict feedback translated?
    if (/ليس تمامًا/.test(text)) sawNotQuiteArabic = true;
    // Part 3 stakes cards Arabic?
    if (/للأخطبوطات ثلاثة قلوب|معركة هاستينغز|امتحانك في الغرفة/.test(text)) sawStakesArabicCard = true;
    if (!shot3 && sawStakesArabicCard) {
      await page.screenshot({ path: '../test-results/arabic-safeai3-part3.png' }).catch(() => {});
      shot3 = true;
    }

    let acted = false;
    // Part 3: pick the right checking level per card
    if (/للأخطبوطات ثلاثة قلوب|مرادفًا لكلمة/.test(text)) acted = await clickBtn(page, /لا حاجة للتحقق/);
    else if (/هاستينغز|اخبزي الكعكة/.test(text)) acted = await clickBtn(page, /تحقق سريع/);
    else if (/امتحانك في الغرفة|حبتين للبالغين/.test(text)) acted = await clickBtn(page, /مصدر رسمي/);
    // Part 2 verdict step: key off the library lookup text; wrong-first only on citation 1
    if (!acted && /ما علاقة هذا المصدر بالادعاء/.test(text)) {
      if (/لا توجد مجلة/.test(text)) {
        if (!triedWrongVerdict) { triedWrongVerdict = true; acted = await clickBtn(page, /✅ مصدر حقيقي ويدعم الادعاء/); }
        else acted = await clickBtn(page, /👻 مصدر غير موجود/);
      } else if (/هذا الكتاب موجود/.test(text)) acted = await clickBtn(page, /✅ مصدر حقيقي ويدعم الادعاء/);
      else if (/هذا الدليل موجود/.test(text)) acted = await clickBtn(page, /🔀 مصدر حقيقي لكنه يقول العكس/);
      else if (/البطاريق الإمبراطورية/.test(text)) acted = await clickBtn(page, /🧭 مصدر حقيقي لكنه يتناول موضوعًا آخر/);
    }
    // Part 2: look up the opened citation
    if (!acted && /ابحثي عنه/.test(text)) acted = await clickBtn(page, /ابحثي عنه/);
    // Part 2: open the next citation (only when no lookup/verdict panel is open)
    if (!acted && !/ابحثي عنه/.test(text) && !/ما علاقة هذا المصدر بالادعاء/.test(text)
        && /يتذكّرون|يساعد النوم|يحتاج المراهقون|قيلولة قبل الامتحان/.test(text)) {
      acted = await clickBtn(page, /يتذكّرون|يساعد النوم|يحتاج المراهقون|قيلولة/);
    }
    // Part 1
    if (!acted && /اعترضي/.test(text)) acted = await clickBtn(page, /اعترضي/);
    if (!acted && /أيّها تصدّقين/.test(text)) acted = await clickBtn(page, /لا أصدّق أيًا منها/);
    if (!acted && /كيف تتحققين من الإجابة/.test(text)) acted = await clickBtn(page, /مرجعًا مستقلًا|الحكومة الأسترالية/);
    // Flow buttons
    if (!acted) acted = await clickBtn(page, /التالي: تحقّقي من المصادر|العودة إلى المقال|التالي: ما مقدار التحقق|الإجابة التالية|عرض النتائج/);
    if (!acted) acted = await clickBtn(page, /ابدئي|ابدأ|متابعة|تابع المهمة|التالي|استمر|أكمل|جاهز|حسنًا|إنهاء/);
    // Story decide beats: click a long Arabic choice
    if (!acted) {
      const btns = page.getByRole('button');
      const count = await btns.count().catch(() => 0);
      for (let i = 0; i < count && !acted; i++) {
        const b = btns.nth(i);
        if (!(await b.isVisible().catch(() => false))) continue;
        const name = ((await b.innerText().catch(() => '')) || '').replace(/\s+/g, ' ').trim();
        if (name.length > 40 && /[\u0600-\u06FF]/.test(name) && !/English/.test(name)) {
          await b.click({ timeout: 1500 }).catch(() => {});
          acted = true;
        }
      }
    }
    // Story beats: click the narration paragraph
    if (!acted) {
      await page.locator('p').filter({ hasText: /[\u0600-\u06FF]{80,}/ }).first()
        .click({ timeout: 1200 }).catch(() => {});
    }
    await page.waitForTimeout(800);
    if (shot2 && shot3 && sawNotQuiteArabic) break;
  }

  console.log('LEAKS:', JSON.stringify(leaks));
  console.log('sawVerdictsArabic:', sawVerdictsArabic, 'sawNotQuiteArabic:', sawNotQuiteArabic, 'sawStakesArabicCard:', sawStakesArabicCard);
  expect(leaks, `English leaks: ${leaks.join(' | ')}`).toHaveLength(0);
  expect(sawVerdictsArabic).toBe(true);
  expect(sawStakesArabicCard).toBe(true);
});

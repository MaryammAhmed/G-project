import { test, expect } from '@playwright/test';

/*
 * Targeted Arabic check for Spot-the-Phish level 2 (SMS hands-on task):
 * the phone bubble must render the Arabic message body, and after answering
 * the red-flag highlights must still mark the Arabic phrases.
 */

const BASE_URL = 'http://localhost:3000';
const ALL_DONE = [1, 2, 3, 4].flatMap((m) => [1, 2, 3, 4, 5].map((l) => `${m}-${l}`));

const AR_BODY = 'طردك بانتظار الاستلام';
const EN_BODY = 'Your package is waiting for pickup';
const AR_SENTENCE = 'بطاقة هدية من Walmart';
const EN_SENTENCE = "You've been selected";
const AR_ALERT = 'سيُعطّل حسابك المدرسي اليوم';
const EN_ALERT = 'your school account will be disabled today';

test('phish level 2 Arabic: smishing phone renders Arabic messages with highlights', async ({ page, context }) => {
  test.setTimeout(5 * 60 * 1000);
  await context.addCookies([{ name: 'cg-locale', value: 'ar', url: BASE_URL }]);
  await page.addInitScript((levels) => {
    localStorage.setItem('cg-level-done', JSON.stringify(levels));
  }, ALL_DONE);
  await page.setViewportSize({ width: 1280, height: 850 });

  await page.goto(`${BASE_URL}/mission/spot-the-phish/2`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  const bodyText = () => page.evaluate(() => document.body.innerText);
  const noDefeatModal = async () =>
    !(await bodyText()).includes('فُقدت جميع الدروع');

  // DOM-click helper: most advance/answer buttons sit below the fold in the
  // non-scrolling mission stage (top≈1374 in an 850px viewport), so normal
  // Playwright clicks time out. Dispatching .click() on the DOM node works.
  const domClick = async (patterns: string[]): Promise<string | null> =>
    page.evaluate((pats) => {
      const res = pats.map((p) => new RegExp(p, 'u'));
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find((x) => {
        const t = (x.textContent || '').trim();
        return t.length > 0 && t.length < 80 && res.some((re) => re.test(t)) && !(x as HTMLButtonElement).disabled;
      });
      if (b) { (b as HTMLElement).click(); return (b.textContent || '').trim().slice(0, 50); }
      return null;
    }, patterns).catch(() => null);

  // Walk the level with the safe story choices:
  // متابعة -> D (call the school) -> تابع المهمة -> C (leave delivery text)
  // -> تابع المهمة -> A (never read the bank code) -> تابع المهمة ->
  // TaskBrief skip -> the smishing phone.
  const DECISION_CHOICES = [
    { beat: 'تقول رسالة المدير', choice: '^D' },
    { beat: 'تحتوي رسالة توصيل', choice: '^C' },
    { beat: 'تقول رسالة البنك', choice: '^A' },
  ];
  let reached = false;
  for (let step = 0; step < 30; step++) {
    const body = await bodyText();
    if (body.includes(AR_BODY) || body.includes(EN_BODY)) { reached = true; break; }
    let hit: string | null = null;
    if (body.includes('تخطَّ العرض')) hit = await domClick(['تخط']);
    if (!hit) {
      const decision = DECISION_CHOICES.find(({ beat }) => body.includes(beat));
      if (decision) hit = await domClick([decision.choice]);
    }
    if (!hit) hit = await domClick(['تابع المهمة', 'متابعة', 'التالي']);
    if (!hit) {
      await page.locator('div.cursor-pointer').first().click({ timeout: 1500, force: true }).catch(() => {});
    }
    await page.waitForTimeout(1800);
  }
  expect(reached, 'Smishing phone never appeared').toBe(true);

  let body = await bodyText();
  expect(body.includes(EN_BODY), 'English USPS body still visible in Arabic mode').toBe(false);
  expect(await noDefeatModal(), 'Defeat modal appeared before the first SMS screenshot').toBe(true);
  await page.locator('div.rounded-\\[34px\\]').first().scrollIntoViewIfNeeded().catch(() => {});
  await page.screenshot({ path: 'test-results/arabic-phish-2-sms-1.png' }).catch(() => {});

  // Poll until a needle appears (the phone has a 1.5s typing stage per msg).
  const waitForBody = async (needle: string, timeoutMs = 15000): Promise<string> => {
    const start = Date.now();
    let last = '';
    while (Date.now() - start < timeoutMs) {
      last = await bodyText();
      if (last.includes(needle)) return last;
      await page.waitForTimeout(500);
    }
    return last;
  };

  // Answer message 1 (it is a scam) -> highlights must mark Arabic phrases.
  await domClick(['تصيّد عبر رسالة']);
  await page.waitForTimeout(1500);
  const marks = await page.evaluate(() => document.querySelectorAll('mark').length);
  expect(marks, 'No <mark> highlights after answering in Arabic').toBeGreaterThan(0);
  body = await bodyText();
  expect(body.includes(EN_BODY), 'English body reappeared after answering').toBe(false);

  // Message order in the SMS array: USPS(1) -> Wells Fargo(2) -> Walmart(3)
  // -> Amazon(4) -> NorthHigh(5) -> Counseling(6). Walk each in turn.
  const SEQ: { needle: string; en?: string; answer: string }[] = [
    { needle: 'حظرنا رسومًا مشبوهة بقيمة', en: 'We blocked a suspicious charge', answer: 'شرعية' },
    { needle: AR_SENTENCE, en: EN_SENTENCE, answer: 'تصيّد عبر رسالة' },
    { needle: 'تم تعليق حسابك في Amazon Prime', en: 'has been suspended due to billing failure', answer: 'تصيّد عبر رسالة' },
  ];
  for (const stepDef of SEQ) {
    await domClick(['الرسالة التالية']);
    body = await waitForBody(stepDef.needle);
    expect(body.includes(stepDef.needle), `Arabic message "${stepDef.needle}" never appeared`).toBe(true);
    if (stepDef.en) expect(body.includes(stepDef.en), `English still visible: ${stepDef.en}`).toBe(false);
    expect(await noDefeatModal(), `Defeat modal appeared before answering: ${stepDef.needle}`).toBe(true);
    await domClick([stepDef.answer]);
    await page.waitForTimeout(1500);
    expect(await noDefeatModal(), `Defeat modal appeared after answering: ${stepDef.needle}`).toBe(true);
  }

  // North High alert (5th message) -> Arabic body check.
  await domClick(['الرسالة التالية']);
  body = await waitForBody(AR_ALERT);
  body = await bodyText();
  expect(body.includes(AR_ALERT), 'Arabic North High alert never appeared').toBe(true);
  expect(body.includes(EN_ALERT), 'English North High alert still visible').toBe(false);
  expect(await noDefeatModal(), 'Defeat modal appeared before the fifth-message screenshot').toBe(true);
  await page.locator('div.rounded-\\[34px\\]').first().scrollIntoViewIfNeeded().catch(() => {});
  await page.screenshot({ path: 'test-results/arabic-phish-2-sms-5.png' }).catch(() => {});
});

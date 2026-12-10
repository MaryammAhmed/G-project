import { test, expect } from '@playwright/test';

/*
 * Targeted Arabic check for Vault level 4 ("The Gate"):
 * opens the level in Arabic and asserts the m1-gate-2 voice-note beat
 * renders fully in Arabic (the quote that previously leaked in English).
 */

const BASE_URL = 'http://localhost:3000';
const ALL_DONE = [1, 2, 3, 4].flatMap((m) => [1, 2, 3, 4, 5].map((l) => `${m}-${l}`));

test('vault level 4 Arabic: Jay voice-note quote is Arabic', async ({ page, context }) => {
  test.setTimeout(3 * 60 * 1000);
  await context.addCookies([{ name: 'cg-locale', value: 'ar', url: BASE_URL }]);
  await page.addInitScript((levels) => {
    localStorage.setItem('cg-level-done', JSON.stringify(levels));
  }, ALL_DONE);
  await page.setViewportSize({ width: 1280, height: 850 });

  await page.goto(`${BASE_URL}/mission/vault/4`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  // Advance two beats: intro -> m1-gate-1 (story) -> m1-gate-2 (voice note)
  const ADVANCE = [/متابعة/, /التالي/, /إغلاق/, /حسنًا/, /فهمت/, /جاهز/, /ابدأ/, /أبدأ/, /استمر/, /أكمل/, /هيا/, /تابع/];
  const clickAdvance = async () => {
    const buttons = page.getByRole('button');
    const count = await buttons.count();
    for (let i = 0; i < count; i++) {
      const b = buttons.nth(i);
      if (!(await b.isVisible().catch(() => false))) continue;
      if (!(await b.isEnabled().catch(() => false))) continue;
      const name = ((await b.innerText().catch(() => '')) || '').trim();
      if (!name || name.length > 40) continue;
      if (ADVANCE.some((re) => re.test(name))) {
        await b.click({ timeout: 2000 }).catch(() => {});
        return true;
      }
    }
    return false;
  };

  for (let step = 0; step < 12; step++) {
    const body = await page.evaluate(() => document.body.innerText);
    if (/حُظرت من حسابي/.test(body)) {
      await page.screenshot({ path: 'test-results/arabic-vault-4-gate-2.png' }).catch(() => {});
      const leaked = ['locked out, read me the code', 'Approve a new login to the school portal'].some((s) => body.includes(s));
      expect(leaked, 'English quote still visible on Vault level 4 Arabic beat').toBe(false);
      return; // target beat reached and verified
    }
    // Story beats advance by clicking the paragraph itself (cursor: pointer),
    // not a "continue" button — fall back to that when no button matches.
    const clickedButton = await clickAdvance();
    if (!clickedButton) {
      await page.getByText(/أنت في الصف|حُظرت من حسابي|رسالة صوتية/).first().click({ timeout: 2000 }).catch(() => {});
    }
    await page.waitForTimeout(1000);
  }

  const body = await page.evaluate(() => document.body.innerText);
  expect.soft(/حُظرت من حسابي/.test(body), 'Did not reach m1-gate-2 beat').toBe(true);
});

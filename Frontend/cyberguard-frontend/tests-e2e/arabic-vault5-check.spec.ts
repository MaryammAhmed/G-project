import { test, expect } from '@playwright/test';

/*
 * Targeted Arabic check for Vault level 5 ("The Vault"):
 * asserts the m1-vault-2 banner quote renders in Arabic after the fix.
 */

const BASE_URL = 'http://localhost:3000';
const ALL_DONE = [1, 2, 3, 4].flatMap((m) => [1, 2, 3, 4, 5].map((l) => `${m}-${l}`));

test('vault level 5 Arabic: Nitro banner quote is Arabic', async ({ page, context }) => {
  test.setTimeout(3 * 60 * 1000);
  await context.addCookies([{ name: 'cg-locale', value: 'ar', url: BASE_URL }]);
  await page.addInitScript((levels) => {
    localStorage.setItem('cg-level-done', JSON.stringify(levels));
  }, ALL_DONE);
  await page.setViewportSize({ width: 1280, height: 850 });

  await page.goto(`${BASE_URL}/mission/vault/5`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  const ADVANCE = [/متابعة/, /التالي/, /إغلاق/, /حسنًا/, /فهمت/, /جاهز/, /ابدأ/, /أبدأ/, /استمر/, /أكمل/, /هيا/, /تابع/];
  const clickAdvance = async (): Promise<boolean> => {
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
    if (/أشهر مجانًا من Nitro/.test(body)) {
      await page.screenshot({ path: 'test-results/arabic-vault-5-vault-2.png' }).catch(() => {});
      const leaked = ['3 Months FREE Nitro', 'Ends in 10 minutes'].some((s) => body.includes(s));
      expect(leaked, 'English banner quote still visible on Vault level 5 Arabic beat').toBe(false);
      return; // target beat reached and verified
    }
    const clickedButton = await clickAdvance();
    if (!clickedButton) {
      // Story beats advance by clicking the paragraph itself
      await page.getByText(/رسالة مباشرة|تفتح الرسالة/).first().click({ timeout: 2000 }).catch(() => {});
    }
    await page.waitForTimeout(1000);
  }

  const body = await page.evaluate(() => document.body.innerText);
  expect.soft(/أشهر مجانًا من Nitro/.test(body), 'Did not reach m1-vault-2 beat').toBe(true);
});

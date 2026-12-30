import { test, expect, type Page } from '@playwright/test';
import { breached } from '../lib/mission/Breached';
import { localizeMission } from '../lib/mission/localization';
import type { WKTaskId } from '../lib/mission/types';

/* Plays all five levels of the workplace realm with the right answers, in both languages. */

type Lang = 'en' | 'ar';
const L = (lang: Lang, en: string, ar: string) => (lang === 'ar' ? ar : en);

const tap = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first().click();

const SOLVE: Record<WKTaskId, (page: Page, lang: Lang) => Promise<void>> = {
  async inbox(page, lang) {
    const bins = { report: L(lang, '🚩 Report', '🚩 أبلغ'), check: L(lang, '📞 Check first', '📞 تحقّق أولًا'), normal: L(lang, '✅ Normal', '✅ عادية') };
    for (const bin of ['report', 'normal', 'check', 'report', 'check', 'report', 'normal'] as const) {
      await tap(page, new RegExp(bins[bin]));
      await expect(page.getByText('✔').first()).toBeVisible();
      await tap(page, L(lang, 'Next', 'التالي'));
    }
  },
  async invoice(page, lang) {
    for (const row of [L(lang, 'Sent from', 'أُرسلت من'), L(lang, 'Bank account', 'الحساب البنكي'), L(lang, 'Note', 'ملاحظة')]) await tap(page, new RegExp(row));
    await tap(page, new RegExp(L(lang, 'supplier records', 'سجلات المورّدين')));
  },
  async call(page, lang) {
    for (const line of [L(lang, 'second approval', 'شخص ثانٍ'), L(lang, "I'll hang up", 'سأنهي المكالمة وأعاود'), L(lang, 'staff directory', 'دليل الموظفين'), L(lang, 'ending this call', 'سأنهي المكالمة وأبلغ')]) {
      await tap(page, new RegExp(line));
      await tap(page, L(lang, 'Keep going', 'تابع'));
    }
  },
  async redgate(page, lang) {
    for (const step of [L(lang, 'Unplug the network', 'افصل كابل'), L(lang, 'Phone the IT', 'اتصل هاتفيًا'), L(lang, 'Tell them what', 'أخبرهم بما'), L(lang, 'Leave the computer', 'اترك الجهاز')]) await tap(page, new RegExp(step));
    await tap(page, L(lang, 'See the result', 'اعرض النتيجة'));
  },
  async redact(page, lang) {
    for (const secret of [L(lang, 'Sara Nabil', 'سارة نبيل'), '88213', '5500 0000 0000 0004', '555-0142', L(lang, '12 Palm Street', '12 شارع النخيل')]) await tap(page, secret);
    await tap(page, L(lang, 'Send to the AI tool', 'أرسل إلى أداة الذكاء الاصطناعي'));
  },
};
test.describe.configure({ mode: 'parallel', timeout: 60_000 });

const FULL = { inbox: 56, invoice: 60, call: 60, redgate: 60, redact: 60 };

for (const lang of ['en', 'ar'] as const) {
  for (const level of [1, 2, 3, 4, 5]) {
    test(`Breached level ${level} plays to the end (${lang})`, async ({ page, context, baseURL }) => {
      const missing: string[] = [];
      page.on('console', (m) => { if (m.text().includes('Missing Arabic')) missing.push(m.text()); });
      page.on('pageerror', (e) => missing.push(e.message));
      await context.addCookies([{ name: 'cg-locale', value: lang, url: baseURL! }]);
      await page.goto(`/mission/breached/${level}`);
      const next = L(lang, 'Continue', 'متابعة');
      const spec = localizeMission(breached, lang).levels[level - 1];
      for (const beat of spec.beats) {
        if (beat.type === 'decision') {
          await tap(page, new RegExp(beat.choices.find((c) => c.correct)!.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
          await tap(page, L(lang, 'Continue Mission', 'تابع المهمة'));
        } else if (beat.type === 'wk-task') {
          await expect(page.locator('.pw-root')).toBeVisible();
          await page.waitForTimeout(400);
          await page.locator('.pw-root').scrollIntoViewIfNeeded();
          await page.screenshot({ fullPage: true, path: `test-results/breached-${level}-${lang}.png` });
          await SOLVE[beat.task](page, lang);
          await expect(page.locator('.pw-root')).toContainText(`${FULL[beat.task]} / ${FULL[beat.task]} XP`);
          await tap(page, next);
        } else if (beat.type === 'story') {
          await tap(page, next);
        }
      }
      await expect(page.getByText(spec.badge).first()).toBeVisible();
      await expect.poll(() => page.evaluate(() => localStorage.getItem('cg-level-done'))).toContain(`6-${level}`);
      expect(missing).toEqual([]);
    });
  }
}

import { test, expect, type Page } from '@playwright/test';

/*
 * Arabic leak crawl: visits every level of all 5 realms with the Arabic
 * locale forced, auto-advances through beats by clicking the first
 * hint-matching button, harvests visible English sentence fragments at
 * every step and fails if any are found.
 * Intentional artefacts (emails/URLs/filenames/code/brands) are filtered.
 *
 * Run:  npx playwright test tests-e2e/arabic-leak-crawl.spec.ts --fully-parallel --workers=6
 */

const BASE_URL = 'http://localhost:3000';

const MODULES = [
  { slug: 'vault', id: 1 },
  { slug: 'spot-the-phish', id: 2 },
  { slug: 'social-engineering', id: 3 },
  { slug: 'safe-ai', id: 4 },
  { slug: 'breached', id: 6 },
] as const;

const ALL_DONE = [1, 2, 3, 4, 6].flatMap((m) => [1, 2, 3, 4, 5].map((l) => `${m}-${l}`));

const ARABIC_RE = /[\u0600-\u06FF]/;
const EN_SENTENCE_RE = /\b[a-z][a-z'-]*(?:\s+[a-z0-9'$£€.-]+){1,}\b/g;
const SKIP_RE = /(@|\bhttps?:\/\/|\bwww\.|\.(?:com|edu|net|org|io|pdf|exe|zip|docm?|png|jpg)\b|\b[a-z0-9_]+\.(?:html|css|js|ts|py)\b|NIST|XP\b|GDPR|API\b|2FA|OTP|NFC|USB|\b[A-Z]{2,}\b)/;

type Hit = { path: string; step: number; text: string };

async function harvest(page: Page, path: string, step: number, hits: Hit[]) {
  const lines: string[] = await page.evaluate(() => {
    const out: string[] = [];
    const seen = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent) continue;
      const style = getComputedStyle(parent);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = parent.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      const txt = (node.nodeValue || '').trim();
      if (!txt) continue;
      if (!seen.has(txt)) {
        seen.add(txt);
        out.push(txt);
      }
    }
    return out;
  });

  for (const line of lines) {
    // Mixed Arabic narration with an embedded English quote is still a leak:
    // don't skip Arabic nodes outright — only drop sentence-length English
    // runs that sit INSIDE Arabic text, and allowlist sender names / banners.
    if (ARABIC_RE.test(line)) {
      if (/North High|Dream Park|Page not found|SnapGram|discord-gifts|PASSWORD|Password\d|maya2008|Journal of Teen Learning/.test(line)) continue;
      const frags = line.match(EN_SENTENCE_RE);
      if (!frags) continue;
      for (const f of frags) {
        const words = f.trim().split(/\s+/).filter(Boolean);
        if (words.length < 4) continue;
        hits.push({ path, step, text: f.trim() });
      }
      continue;
    }
    if (SKIP_RE.test(line)) continue;
    const frags = line.match(EN_SENTENCE_RE);
    if (!frags) continue;
    for (const f of frags) {
      const words = f.trim().split(/\s+/).filter(Boolean);
      if (words.length < 2) continue;
      if (words.every((w) => !/[aeiou]/i.test(w))) continue;
      hits.push({ path, step, text: f.trim() });
    }
  }
}


const ADVANCE_HINTS = [
  /ابدئ/, /متابعة/, /التالي/, /تابع المهمة/, /تخطي/, /أنهيت/, /إنهاء/,
  /انتقل/, /أبدأ/, /افتح/, /إغلاق/, /حسنًا/, /فهمت/, /جاهز/, /العب/,
  /ألعب/, /هيا/, /استمر/, /أكمل/, /ابدأ/,
];

async function clickAdvance(page: Page): Promise<boolean> {
  const buttons = page.getByRole('button');
  const count = await buttons.count().catch(() => 0);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < count; i++) {
      const b = buttons.nth(i);
      if (!(await b.isVisible().catch(() => false))) continue;
      if (!(await b.isEnabled().catch(() => false))) continue;
      const name = ((await b.innerText().catch(() => '')) || '').trim();
      if (!name || name.length > 40) continue;
      if (pass === 0) {
        if (!ADVANCE_HINTS.some((re) => re.test(name))) continue;
      } else if (/حذف|خروج|تسجيل الخروج|إعادة|إلغاء/.test(name)) {
        continue;
      }
      await b.click({ timeout: 1500 }).catch(() => {});
      return true;
    }
  }
  return false;
}

for (const mod of MODULES) {
  for (let level = 1; level <= 5; level++) {
    const path = `/mission/${mod.slug}/${level}`;
    // One test per level, so `--fully-parallel` can spread them over workers.
    test(`no English leaks in Arabic: ${path}`, async ({ page, context }) => {
      test.setTimeout(3 * 60 * 1000);
      await context.addCookies([{ name: 'cg-locale', value: 'ar', url: BASE_URL }]);
      await page.addInitScript((levels) => {
        localStorage.setItem('cg-level-done', JSON.stringify(levels));
      }, ALL_DONE);
      await page.setViewportSize({ width: 1280, height: 850 });

      const hits: Hit[] = [];
      await page.goto(`${BASE_URL}${path}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1800);

      const seenScreens = new Set<string>();
      for (let step = 0; step < 40; step++) {
        await harvest(page, path, step, hits);
        const signature = await page.evaluate(() => document.body.innerText.slice(0, 4000));
        if (seenScreens.has(signature)) break;
        seenScreens.add(signature);
        if (!(await clickAdvance(page))) break;
        await page.waitForTimeout(900);
      }
      await harvest(page, path, 99, hits);

      const leaks = [...new Set(hits.map((h) => h.text))];
      console.log(`${path}: ${seenScreens.size} screens, ${leaks.length} leaks`);
      expect(leaks).toEqual([]);
    });
  }
}

import { test, expect } from '@playwright/test';

const BASE = 'http://localhost:3000';

test('level header Map button is visible mid-level and goes to /map (EN)', async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    const done = [1, 2, 3, 4].flatMap((m) => [1, 2, 3, 4, 5].map((l) => `${m}-${l}`));
    localStorage.setItem('cg-level-done', JSON.stringify(done));
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${BASE}/mission/safe-ai/4`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);

  const mapBtn = page.getByRole('link', { name: /Map/i }).first();
  await expect(mapBtn).toBeVisible();
  await expect(mapBtn).toHaveAttribute('href', '/map');
  console.log('EN map button text:', (await mapBtn.innerText()).trim());
  await page.screenshot({ path: '../test-results/map-button-en.png' }).catch(() => {});

  await mapBtn.click();
  await page.waitForURL(/\/map$/, { timeout: 15000 });
  expect(page.url()).toContain('/map');
});

test('level header Map button shows Arabic label (AR)', async ({ page, context }) => {
  test.setTimeout(120000);
  await context.addCookies([{ name: 'cg-locale', value: 'ar', url: BASE }]);
  await page.addInitScript(() => {
    const done = [1, 2, 3, 4].flatMap((m) => [1, 2, 3, 4, 5].map((l) => `${m}-${l}`));
    localStorage.setItem('cg-level-done', JSON.stringify(done));
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${BASE}/mission/safe-ai/4`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);

  const mapBtn = page.getByRole('link', { name: /الخريطة/ }).first();
  await expect(mapBtn).toBeVisible();
  await expect(mapBtn).toHaveAttribute('href', '/map');
  console.log('AR map button text:', (await mapBtn.innerText()).trim());
  await page.screenshot({ path: '../test-results/map-button-ar.png' }).catch(() => {});

  await mapBtn.click();
  await page.waitForURL(/\/map$/, { timeout: 15000 });
  expect(page.url()).toContain('/map');
});

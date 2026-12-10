import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:3000';

test.describe('CyberGuard – Full Website E2E Tests', () => {

  // ---------------------------------------------------------------
  // 1. Home / Landing Page
  // ---------------------------------------------------------------
  test('Home page loads with correct title and branding', async ({ page }) => {
    await page.goto(BASE_URL);
    await expect(page).toHaveTitle(/CyberGuard/);
    // Check main heading contains CYBERGUARD (case-insensitive)
    await expect(page.locator('h1')).toContainText(/CYBERGUARD/i);
    // Nav links present
    await expect(page.locator('a[href="/login"]')).toContainText('Sign In');
    await expect(page.locator('a[href="/register"]')).toContainText('Play Now');
  });

  test('Language switch applies and persists Arabic RTL without losing English', async ({ page }) => {
    await page.goto(BASE_URL);

    await page.getByRole('button', { name: 'Switch to Arabic' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('a[href="/login"]')).toContainText('تسجيل الدخول');
    await expect(page.locator('.wave-track')).toHaveCSS('direction', 'ltr');
    const homeWave = await page.locator('.wave-track').evaluate((track) => {
      const container = track.parentElement!.getBoundingClientRect();
      const bounds = track.getBoundingClientRect();
      return { offset: bounds.left - container.left, containerWidth: container.width, trackWidth: bounds.width };
    });
    expect(homeWave.offset).toBeLessThanOrEqual(1);
    expect(homeWave.offset).toBeGreaterThanOrEqual(-homeWave.containerWidth - 1);
    expect(homeWave.trackWidth).toBeGreaterThanOrEqual(homeWave.containerWidth * 2 - 1);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    await page.getByRole('button', { name: 'التبديل إلى الإنجليزية' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('a[href="/login"]')).toContainText('Sign In');
  });

  test('Arabic mission path and level content render in RTL', async ({ page, context }) => {
    await context.addCookies([{ name: 'cg-locale', value: 'ar', url: BASE_URL }]);
    for (const mission of ['vault', 'spot-the-phish', 'social-engineering', 'safe-ai']) {
      await page.goto(`${BASE_URL}/mission/${mission}`);
      await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(page.locator('main h1')).toContainText(/[\u0600-\u06FF]/);
      await expect(page.locator('ol li button').first()).toContainText(/[\u0600-\u06FF]/);
      await expect(page.locator('.lp-wave-track')).toHaveCSS('direction', 'ltr');
      const levelWave = await page.locator('.lp-wave-track').evaluate((track) => {
        const container = track.parentElement!.getBoundingClientRect();
        const bounds = track.getBoundingClientRect();
        return { offset: bounds.left - container.left, containerWidth: container.width, trackWidth: bounds.width };
      });
      expect(levelWave.offset).toBeLessThanOrEqual(1);
      expect(levelWave.offset).toBeGreaterThanOrEqual(-levelWave.containerWidth - 1);
      expect(levelWave.trackWidth).toBeGreaterThanOrEqual(levelWave.containerWidth * 2 - 1);
    }

    await page.goto(`${BASE_URL}/mission/vault`);
    const firstLevel = page.locator('ol li button').first();
    await expect(firstLevel).toBeEnabled();
    await firstLevel.click();
    await expect(page.locator('body')).toContainText(/[\u0600-\u06FF]/);
  });

  test('Arabic social-engineering call scene matches its story and keeps header controls in view', async ({ page, context }) => {
    await context.addCookies([{ name: 'cg-locale', value: 'ar', url: BASE_URL }]);
    await page.setViewportSize({ width: 1536, height: 742 });
    const completedLevels = [1, 2].flatMap((module) =>
      [1, 2, 3, 4, 5].map((level) => `${module}-${level}`),
    );
    await page.addInitScript((levels) => {
      localStorage.setItem('cg-level-done', JSON.stringify(levels));
    }, completedLevels);
    await page.goto(`${BASE_URL}/mission/social-engineering/1`);
    await page.getByRole('button', { name: /تخطي المقدمة/ }).click();

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('body')).toContainText('يرنّ هاتفك في الممر. يقول المتصل إنه من تقنية المعلومات بالمدرسة وإن بوابة الطالب ستُقفل قبل الامتحان إذا لم تساعده الآن.');
    const callScene = page.locator('svg[role="img"][aria-label*="مكالمة"]');
    const callerLabel = callScene.locator('text').filter({ hasText: 'تقنية المعلومات' });
    await expect(callerLabel).toHaveCount(1);
    await expect(callScene).not.toContainText('أمي');

    const callerBounds = await callerLabel.evaluate((element) => {
      const bounds = (element as SVGTextElement).getBBox();
      return { left: bounds.x, right: bounds.x + bounds.width };
    });
    expect(callerBounds.left).toBeGreaterThanOrEqual(117);
    expect(callerBounds.right).toBeLessThanOrEqual(203);

    const headerControls = await page.locator('.mp-root header button').evaluateAll((buttons) =>
      buttons.map((button) => {
        const bounds = button.getBoundingClientRect();
        return { left: bounds.left, right: bounds.right };
      }),
    );
    expect(headerControls.length).toBeGreaterThan(0);
    const viewportWidth = page.viewportSize()!.width;
    expect(headerControls.every(({ left, right }) => left >= 0 && right <= viewportWidth)).toBe(true);

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileControls = await page.locator('.mp-root header button').evaluateAll((buttons) =>
      buttons.map((button) => {
        const bounds = button.getBoundingClientRect();
        return { left: bounds.left, right: bounds.right };
      }),
    );
    expect(mobileControls.every(({ left, right }) => left >= 0 && right <= 390)).toBe(true);
  });

  test('Arabic Module 4 coding question is localized and its code stays LTR', async ({ page, context }) => {
    await context.addCookies([{ name: 'cg-locale', value: 'ar', url: BASE_URL }]);
    const completedLevels = [1, 2, 3].flatMap((module) =>
      [1, 2, 3, 4, 5].map((level) => `${module}-${level}`),
    );
    await page.addInitScript((levels) => {
      localStorage.setItem('cg-level-done', JSON.stringify(levels));
    }, completedLevels);
    await page.goto(`${BASE_URL}/mission/safe-ai/1`);

    await page.getByRole('button', { name: 'ابدئي' }).click();
    await page.getByRole('button', { name: 'متابعة' }).click();
    await page.getByRole('button', { name: 'متابعة' }).click();
    await page.getByRole('button', { name: /أذكر المادة/ }).click();
    await page.getByRole('button', { name: 'تابع المهمة' }).click();
    await page.getByRole('button', { name: 'ابدئي' }).click();

    await expect(page.locator('body')).toContainText('لماذا تطبع هذه الحلقة 0، 1، 2 وليس 1، 2، 3؟');
    await expect(page.locator('body')).not.toContainText('Why does this loop print');
    await expect(page.locator('code[dir="ltr"]')).toHaveText('for i in range(3): print(i)');
  });

  test('Arabic Module 4 Switchboard translates the main task prompt', async ({ page, context }) => {
    await context.addCookies([{ name: 'cg-locale', value: 'ar', url: BASE_URL }]);
    const completedLevels = [1, 2, 3].flatMap((module) =>
      [1, 2, 3, 4, 5].map((level) => `${module}-${level}`),
    ).concat(['4-1', '4-2', '4-3', '4-4']);
    await page.addInitScript((levels) => {
      localStorage.setItem('cg-level-done', JSON.stringify(levels));
    }, completedLevels);
    await page.goto(`${BASE_URL}/mission/safe-ai/5`);

    await page.getByRole('button', { name: 'متابعة' }).click();
    await page.getByRole('button', { name: /أراجع سياسة الشركة أولًا/ }).click();
    await page.getByRole('button', { name: 'تابع المهمة' }).click();
    await page.getByRole('button', { name: 'ابدئي' }).click();

    for (const tier of ['آمن للإدخال', 'آمن للإدخال', 'احذفي التفاصيل أولًا', 'احذفي التفاصيل أولًا']) {
      await page.getByRole('button', { name: new RegExp(tier) }).click();
      await page.getByRole('button', { name: 'المهمة التالية' }).click();
    }

    await expect(page.locator('body')).toContainText('حلّلي جدولًا يتضمن درجات الطلاب.');
    await expect(page.locator('body')).not.toContainText("Analyse a spreadsheet of students' grades.");
  });

  // ---------------------------------------------------------------
  // 2. Login Page
  // ---------------------------------------------------------------
  test('Login page renders form and key elements', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await expect(page).toHaveTitle(/CyberGuard/);
    // Heading "Four doors." and the form heading "Welcome Back, Agent"
    await expect(page.getByRole('heading', { name: /Four doors/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Welcome Back, Agent/i })).toBeVisible();
    // Username input
    await expect(page.locator('#lg-user')).toBeVisible();
    // Password input
    await expect(page.locator('#lg-pass')).toBeVisible();
    // Sign In button
    await expect(page.getByRole('button', { name: /Sign In/i })).toBeVisible();
    // Link to register
    await expect(page.locator('a[href="/register"]')).toBeVisible();
  });

  test('Arabic translations appear across authentication and policy pages', async ({ page, context }) => {
    await context.addCookies([{ name: 'cg-locale', value: 'ar', url: BASE_URL }]);

    await page.goto(`${BASE_URL}/login`);
    await expect(page.getByRole('heading', { name: 'مرحبًا بعودتك أيها العميل' })).toBeVisible();
    await expect(page.getByLabel('اسم المستخدم')).toBeVisible();
    await expect(page.getByRole('heading', { name: /أربعة أبواب.*عميل واحد/ })).toBeVisible();

    await page.goto(`${BASE_URL}/register`);
    await expect(page.getByRole('heading', { name: 'إنشاء حساب' })).toBeVisible();
    await expect(page.locator('ul[aria-live="polite"]')).toContainText('٨ أحرف على الأقل');
    await expect(page.locator('body')).toContainText('مكتب التجنيد');

    await page.goto(`${BASE_URL}/forgot-password`);
    await expect(page.getByRole('heading', { name: 'هل نسيت كلمة المرور؟' })).toBeVisible();

    await page.goto(`${BASE_URL}/reset-password`);
    await expect(page.getByRole('heading', { name: 'عيّن كلمة مرور جديدة' })).toBeVisible();

    await page.goto(`${BASE_URL}/privacy`);
    await expect(page.getByRole('heading', { name: 'سياسة الخصوصية والامتثال للائحة GDPR' })).toBeVisible();
  });

  // ---------------------------------------------------------------
  // 3. Register Page
  // ---------------------------------------------------------------
  test('Register page renders form and password rules', async ({ page }) => {
    await page.goto(`${BASE_URL}/register`);
    await expect(page).toHaveTitle(/CyberGuard/);
    // Heading "Create Account"
    await expect(page.locator('h2')).toContainText(/Create Account/i);
    // Username, Email, Password inputs
    await expect(page.locator('#rg-user')).toBeVisible();
    await expect(page.locator('#rg-mail')).toBeVisible();
    await expect(page.locator('#rg-pass')).toBeVisible();
    // Password rules list (scoped to the aria-live list inside the form)
    const rules = page.locator('ul[aria-live="polite"]');
    await expect(rules).toContainText(/At least 8 characters/);
    await expect(rules).toContainText(/An uppercase letter/);
    await expect(rules).toContainText(/A lowercase letter/);
    await expect(rules).toContainText(/A number/);
    // Create Account button
    await expect(page.getByRole('button', { name: /Create Account/i })).toBeVisible();
  });

  // ---------------------------------------------------------------
  // 4. Map Page (Mission Map)
  // ---------------------------------------------------------------
  test('Map page loads and shows mission islands', async ({ page }) => {
    await page.goto(`${BASE_URL}/map`);
    await expect(page).toHaveTitle(/CyberGuard/);
    // Terminal header title
    await expect(page.locator('text=cyberguard/mission-map')).toBeVisible();
    // At least one mission button (Locked Out)
    await expect(page.locator('button[aria-label*="Locked Out"]')).toBeVisible();
    // ASK CIPHER link in header
    await expect(page.locator('a[href="/chat"]')).toContainText('ASK CIPHER');

    const switcher = await page.getByRole('button', { name: 'Switch to Arabic' }).boundingBox();
    const profile = await page.getByRole('link', { name: 'Profile' }).boundingBox();
    const viewport = page.viewportSize();
    expect(switcher).not.toBeNull();
    expect(profile).not.toBeNull();
    expect(viewport).not.toBeNull();
    if (switcher && profile && viewport) {
      expect(switcher.x + switcher.width).toBeGreaterThan(viewport.width * 0.8);
      expect(switcher.y).toBeGreaterThan(viewport.height * 0.7);
      expect(switcher.y).toBeGreaterThan(profile.y + profile.height);
    }
  });

  // ---------------------------------------------------------------
  // 5. Chat Page (Ask Cipher)
  // ---------------------------------------------------------------
  test('Chat page renders module tabs and chat input', async ({ page }) => {
    // The chat page redirects guests to /login (no token in localStorage),
    // so seed a token like the Arabic chat test below does, to stay on /chat.
    await page.addInitScript(() => localStorage.setItem('token', 'e2e-token'));
    await page.goto(`${BASE_URL}/chat`);
    await expect(page).toHaveTitle(/CyberGuard/);
    // Main heading for the chat page: "Ask Cipher" (also an h1
    // "Ask Cipher" next to the avatar; the TerminalHeader shows ASK CIPHER)
    await expect(page.getByRole('heading', { name: /Ask Cipher/i }).first()).toBeVisible();
    // Module (realm) tabs: the redesigned page labels them with realm badge
    // names (All Realms, LockedOut, Phished, Manipulated, OverShared) and
    // topics in the accessible name, e.g. "LockedOut, passwords"
    await expect(page.locator('button[role="tab"]').filter({ hasText: 'LockedOut' })).toBeVisible();
    await expect(page.locator('button[role="tab"]')).toHaveCount(5);
    // Chat input placeholder follows the active realm
    await expect(page.locator('input[placeholder*="Ask about"]')).toBeVisible();
    // Ask button (disabled until text is typed)
    await expect(page.getByRole('button', { name: /^Ask$/i })).toBeVisible();
    // Quick Intel tiles that send a pre-written question when tapped
    // (header is "QUICK INTEL · tap to send" — match a substring, not exact)
    await expect(page.getByText(/QUICK INTEL/)).toBeVisible();
  });

  test('Arabic chat quick prompts and previews are translated', async ({ page, context }) => {
    await context.addCookies([{ name: 'cg-locale', value: 'ar', url: BASE_URL }]);
    await page.addInitScript(() => localStorage.setItem('token', 'e2e-token'));
    await page.goto(`${BASE_URL}/chat`);

    await expect(page.getByRole('heading', { name: 'اسأل سايفر' })).toBeVisible();
    await expect(page.getByText('معلومات سريعة')).toBeVisible();
    await expect(page.getByText('QUICK INTEL', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /أفضل عادة أمنية للطلاب.*علّمني أهم عادة لحماية الطلاب/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /التصيد عبر البريد أم الرسائل.*ما الفرق بين التصيد/ })).toBeVisible();
    await expect(page.getByText(/Tap a Quick Intel/i)).toHaveCount(0);
    await expect(page.getByText(/REALM LOCKED IN/i)).toHaveCount(0);
  });

  // ---------------------------------------------------------------
  // 6. Privacy Page
  // ---------------------------------------------------------------
  test('Privacy page loads and contains key policy text', async ({ page }) => {
    await page.goto(`${BASE_URL}/privacy`);
    await expect(page).toHaveTitle(/CyberGuard/);
    // Check for some expected privacy text (e.g., "What we collect" or similar)
    await expect(page.locator('body')).toContainText(/What we collect|privacy/i);
  });

  // ---------------------------------------------------------------
// ---------------------------------------------------------------
  // 7. Admin Page (unauthenticated users are redirected to login)
  // ---------------------------------------------------------------
  test('Admin page redirects unauthenticated user to login', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin`);
    await expect(page).toHaveTitle(/CyberGuard/);
    // Should redirect to /login when no token exists
    await expect(page).toHaveURL(/\/login/);
  });

});
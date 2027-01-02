import { expect, test } from "@playwright/test";

test("a script smuggled into a page does not run", async ({ page, request }) => {
  const policy = async () => (await request.get("/login")).headers()["content-security-policy"];
  const [first, second] = [await policy(), await policy()];
  expect(first).toMatch(/script-src [^;]*'nonce-/);
  expect(first).not.toMatch(/script-src [^;]*unsafe-inline/);
  expect(first).not.toBe(second);   // a nonce that repeats could be reused by an attacker

  await page.goto("/login");
  await page.evaluate(() => {
    localStorage.setItem("token", "secret");
    const box = document.createElement("div");
    document.body.append(box);
    box.innerHTML = `<img src="x:" onerror="window.stolen = localStorage.token">`;
    const script = document.createElement("div");
    script.innerHTML = `<iframe srcdoc="<script>parent.stolen = parent.localStorage.token<\/script>"></iframe><a id="bad" href="javascript:void(window.stolen = 'link')">x</a>`;
    document.body.append(script);
    document.getElementById("bad")!.click();
  });
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => (window as unknown as { stolen?: string }).stolen)).toBeUndefined();
});

test("every page works under the script policy and cannot be framed", async ({ page }) => {
  const blocked: string[] = [];
  page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) blocked.push(m.text()); });
  for (const path of ["/", "/login", "/register", "/map", "/shift", "/chat", "/privacy", "/certificate"]) {
    const response = await page.goto(path);
    const headers = response!.headers();
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    await page.waitForLoadState("load");
  }
  expect(blocked).toEqual([]);
});

test("a broken server is not blamed on what the player typed", async ({ page }) => {
  await page.route(/\/api\/(register|login)$/, (route) => route.fulfill({ status: 500, body: "Internal Server Error" }));
  for (const path of ["/register", "/login"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    for (const box of await page.locator("form input").all()) {
      const type = await box.getAttribute("type");
      await box.fill(type === "email" ? "agent@example.com" : type === "password" ? "Purple-tiger-47-lamp" : "agent47");
    }
    await page.locator("form button[type=submit]").click();
    await expect(page.getByText("This is not about what you typed").first(), path).toBeVisible();
  }
});

test("Bones looks away while a password is typed and warns when it is showing", async ({ page }) => {
  for (const [path, box] of [["/login", "#lg-pass"], ["/register", "#rg-pass"]]) {
    await page.goto(path, { waitUntil: "networkidle" });
    await page.locator(box).fill("tiger");
    await expect(page.locator(".auth-card .bn-hide"), path).toBeVisible();
    await expect(page.getByText("I'm not looking!"), path).toBeVisible();
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(page.getByText("your password is showing"), path).toBeVisible();
    await page.locator("form input").first().click();
    await expect(page.locator(".auth-card .bn-hide"), path).toHaveCount(0);
  }
});

test("Bones can be talked to on every page, guides the player, and answers questions", async ({ page }) => {
  test.setTimeout(120_000);
  await page.route("**/api/tts", (route) => route.fulfill({ status: 503, body: "" }));
  await page.route("**/api/chat", (route) => route.fulfill({ json: { reply: "Quick quiz! Who may see your code?", quiz: { id: "q1", choices: ["Only me", "The bank"] } } }));
  await page.route("**/api/chat/quiz", (route) => route.fulfill({ json: { correct: true, right_answer: "Only me", why: "Codes are secret." } }));
  await page.route("**/api/progress", (route) => route.fulfill({ status: 503, body: "" }));
  const talk = page.getByRole("button", { name: "Talk to Bones" });
  const chat = page.getByRole("dialog", { name: "Chat with Bones" });

  for (const path of ["/", "/login", "/register", "/map", "/privacy", "/mission/vault", "/mission/breached/1", "/mission/takeover"]) {
    await page.goto(path);
    // the first press can come before the page is awake
    await expect(async () => {
      if (!(await chat.count())) await talk.first().click({ timeout: 2000 });
      await expect(chat.getByRole("log"), path).not.toBeEmpty({ timeout: 1500 });
    }).toPass({ timeout: 20_000 });
    await page.keyboard.press("Escape");
    await expect(chat).toHaveCount(0);
  }

  // signed out: he guides, and is honest about what needs an account
  await page.goto("/map");
  await talk.click();
  await chat.getByRole("button", { name: "What do I play next?" }).click();
  await expect(chat.getByRole("link", { name: "Take me there" })).toHaveAttribute("href", "/mission/vault/1");
  await chat.getByLabel("Ask Bones").fill("What is phishing?");
  await page.keyboard.press("Enter");
  await expect(chat.getByRole("link", { name: "Sign in" })).toBeVisible();

  // signed in: he answers and marks the quiz
  await page.evaluate(() => localStorage.setItem("token", "test"));
  for (const path of ["/chat", "/profile"]) {
    await page.goto(path);
    await talk.click();
    await chat.getByRole("button", { name: "Quiz me" }).click();
    await chat.getByRole("button", { name: "Only me" }).click();
    await expect(chat.getByText("Codes are secret."), path).toBeVisible();
  }
});

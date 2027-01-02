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

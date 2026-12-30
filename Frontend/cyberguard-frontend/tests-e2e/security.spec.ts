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

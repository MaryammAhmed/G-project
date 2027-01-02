import { expect, test } from "@playwright/test";
import { buildShift, FRESH, isOver, remember, score, step, summary, type Desk, type Grade, type ShiftEvent } from "../lib/shift/engine";
import { CONTACTS, FINANCE, PRACTICE } from "../lib/shift/finance";

/* Rules and content, no browser. */
const all: ShiftEvent[] = [...Object.values(FINANCE.attacks).flat(), ...FINANCE.normal, ...FINANCE.invoices, ...FINANCE.consequences, PRACTICE];

function play(desk: Desk, want: Grade): Desk {
  for (let i = 0; i < 100 && !isOver(desk); i++) {
    const { event } = desk.open[0];
    desk = step(desk, { type: "choose", event: event.id, option: (event.options.find((o) => o.grade === want) ?? event.options[0]).id });
  }
  expect(isOver(desk)).toBe(true);
  return desk;
}

test("every text has Arabic and every item can be handled well", () => {
  const missing: string[] = [];
  const walk = (value: unknown, path: string) => {
    if (Array.isArray(value) && value.length === 2 && value.every((v) => typeof v === "string")) { if (!/[\u0600-\u06FF]/.test(value[1])) missing.push(`${path}: ${value[0]}`); }
    else if (value && typeof value === "object") Object.entries(value).forEach(([k, v]) => walk(v, `${path}/${k}`));
  };
  walk(all, ""); walk(CONTACTS, "contacts");
  expect(missing).toEqual([]);
  expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
  for (const e of all) {
    expect(e.options.some((o) => o.grade === "good"), e.id).toBe(true);
    if (e.trick) expect(e.options.some((o) => o.grade === "bad" && o.flag), e.id).toBe(true);
    if (e.trick) expect(e.check, `${e.id} can be checked by phone`).toBeDefined();
    if (e.check) expect(CONTACTS.some((c) => c.id === e.check!.contact), e.id).toBe(true);
    // The evidence in the records must agree with the truth.
    if (e.invoice) expect(CONTACTS.find((c) => c.id === e.invoice!.supplier)!.account === e.invoice.account, e.id).toBe(!e.trick);
  }
});

test("good choices stop everything; bad ones cost money and bring consequences", () => {
  for (let run = 0; run < 200; run++) {
    const desk = buildShift(FINANCE, { ...FRESH, runs: run % 3 });
    expect(desk.open[0].event.trick).toBeUndefined();
    const good = summary(play(desk, "good"));
    expect(good).toMatchObject({ attacks: 4, stopped: 4, atRisk: 0, work: 5, workDone: 5 });
    const badDesk = play(desk, "bad");
    expect(summary(badDesk).stopped).toBe(0);
    expect(badDesk.log.filter((l) => l.event.alarm).map((l) => l.event.after).sort()).toEqual(badDesk.flags.filter((f) => f !== "warned").sort());
  }
});

test("score: streaks and checking pay, a missed fake costs a shield, fixing damage repairs one", () => {
  const start = buildShift(FINANCE, FRESH);
  // 9 jobs and the thank-you that a report brings: 100 + 200 + 8 x 300.
  expect(score(play(start, "good").log)).toMatchObject({ points: 2700, streak: 10, shields: 3 });
  const [attack] = play(start, "bad").log.filter((l) => l.event.trick);
  expect(score([attack])).toMatchObject({ points: 0, streak: 0, shields: 2 });
  const good = { ...attack, option: attack.event.options.find((o) => o.grade === "good")!, checked: true };
  expect(score([good])).toMatchObject({ points: 150, shields: 3 });
  expect(score([attack, attack, attack, attack]).shields).toBe(0);
  const repair = FINANCE.consequences.find((e) => e.alarm)!;
  expect(score([attack, { ...attack, event: repair, option: repair.options.find((o) => o.grade === "good")! }]).shields).toBe(3);
});

test("missed tricks come back, and a clean shift makes the next one subtler", () => {
  const desk = buildShift(FINANCE, FRESH);
  const after = remember(FRESH, play(desk, "bad"));
  expect(after.missed).toHaveLength(4);
  const next = buildShift(FINANCE, after);
  const tricks = [...next.open, ...next.waiting].flatMap((w) => w.event.trick ?? []);
  expect(tricks.sort()).toEqual([...after.missed].sort());
  const clean = remember(FRESH, play(desk, "good"));
  expect(clean).toMatchObject({ missed: [], hard: true });
  expect([...buildShift(FINANCE, clean).waiting].filter((w) => w.event.trick).every((w) => w.event.id.endsWith("-2"))).toBe(true);
});

/* In the browser: whole shifts, played well and badly. */
for (const [lang, want] of [["en", "good"], ["ar", "good"], ["en", "bad"], ["ar", "bad"]] as const) {
  test(`a whole shift can be played (${lang}, ${want} choices)`, async ({ page, context, baseURL }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const n = lang === "ar" ? 1 : 0;
    const said: string[] = [];
    page.on("request", (r) => { if (r.url().endsWith("/api/tts") && r.method() === "POST") said.push(r.postDataJSON().text); });
    await context.addCookies([{ name: "cg-locale", value: lang, url: baseURL! }]);
    if (want === "bad") await page.addInitScript(() => { if (!localStorage.getItem("cg-shift")) localStorage.setItem("cg-shift", '{"runs":1,"missed":["boss","code"],"hard":true,"last":{"stopped":2,"attacks":4}}'); });
    await page.goto("/shift");
    await page.getByRole("button", { name: ["Start the shift", "ابدأ النوبة"][n] }).click();
    if (want === "good") {   // first visit: story, then the guided practice, doing only what the coach says
      await page.getByRole("button", { name: ["Next", "التالي"][n], exact: true }).click();
      await page.waitForTimeout(500); await page.screenshot({ path: `test-results/shift-story-${lang}.png` });
      await page.getByRole("button", { name: ["Next", "التالي"][n], exact: true }).click();
      await page.getByRole("button", { name: ["Practise first", "تدرّب أولًا"][n] }).click();
      await page.screenshot({ path: `test-results/shift-practice-${lang}.png` });
      await page.getByRole("button", { name: ["Archive", "أرشفة"][n], exact: true }).click();   // a mistake is allowed
      await page.getByRole("button", { name: ["Try again", "حاول مجددًا"][n] }).click();
      for (let i = 0; i < 6; i++) await page.locator(".sh-hint").last().click();   // details, link, directory, call, mail, report
      await page.getByRole("button", { name: /ready|مستعد/ }).click();
    }
    const over = page.getByRole("heading", { name: ["Your morning, replayed", "إعادة عرض صباحك"][n] });
    let shot = false, alarmShot = false;
    while (!(await over.isVisible())) {
      const article = page.locator("article");
      await expect(article).toBeVisible();
      const text = await article.innerText();
      const event = all.find((e) => text.includes(e.body[n]))!;
      expect(event, text).toBeTruthy();
      if (event.invoice && !shot) { shot = true; await page.screenshot({ path: `test-results/shift-desk-${lang}.png` }); }
      if (event.channel === "phone") { if (!n) await expect.poll(() => said.some((t) => t.length > 40 && event.body[0].includes(t)), event.id).toBe(true);   // the caller speaks
        await page.waitForTimeout(500); await page.screenshot({ path: `test-results/shift-phonecall-${lang}.png` }); }
      if (event.alarm && !alarmShot) { alarmShot = true; await expect(page.locator(".sh.alarm")).toBeVisible(); await page.waitForTimeout(700); await page.screenshot({ path: `test-results/shift-alarm-${lang}.png` }); }
      const option = event.options.find((o) => o.grade === want) ?? event.options[0];
      if (option.onPage) await article.getByRole("button", { name: event.link!.label[n] }).click();
      await page.getByRole("button", { name: option.label[n], exact: true }).click();
      const card = page.getByRole("dialog");
      await expect(card).toContainText(option.why[n]);
      if (event.trick) { await page.waitForTimeout(450); await page.screenshot({ path: `test-results/shift-card-${lang}-${want}.png` }); }
      await card.getByRole("button").click();
    }
    await expect(page.getByText(want === "good" ? "4 / 4" : "0 / 4").first()).toBeVisible();
    await page.screenshot({ path: `test-results/shift-replay-${lang}-${want}.png` });
    expect(alarmShot).toBe(want === "bad");
    await page.reload();
    await expect(page.getByText(want === "good" ? ["Clean work", "عمل نظيف"][n] : ["will be back", "ستعود"][n])).toBeVisible();
    expect(errors).toEqual([]);
  });
}

const played = () => localStorage.setItem("cg-shift", '{"runs":1,"missed":[],"hard":false}');   // skips the story

test("calling the directory tells the truth, and pause stops the clock", async ({ page }) => {
  await page.addInitScript(played);
  await page.goto("/shift");
  await expect(page.getByText("You're back!")).toBeVisible();   // the page is ready for clicks
  await page.getByRole("button", { name: "Start the shift" }).click();
  await page.getByRole("button", { name: /Directory/ }).click();
  await page.getByRole("button", { name: "Call" }).first().click();
  await expect(page.getByText(/Nothing new from us today|We have not changed banks/)).toBeVisible();
  await page.screenshot({ path: "test-results/shift-directory.png" });
  await page.getByRole("button", { name: /Pause/ }).click();
  const time = page.locator(".sh-bar .tabular-nums");
  const now = await time.innerText();
  await page.waitForTimeout(2500);
  expect(await time.innerText()).toBe(now);
});

test("the desk fits a phone", async ({ page }) => {
  await page.addInitScript(played);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/shift");
  await expect(page.getByText("You're back!")).toBeVisible();   // the page is ready for clicks
  await page.getByRole("button", { name: "Start the shift" }).click();
  await expect(page.locator("article")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.screenshot({ path: "test-results/shift-phone.png" });
});

/** A silent wav of about 3 seconds, so the test does not need the voice server. */
function wav() {
  const data = 8000 * 3, b = Buffer.alloc(44 + data, 128);
  b.write("RIFF", 0); b.writeUInt32LE(36 + data, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(data, 40);
  return b;
}

test("Bones talks: the mouth moves with the voice, the criminal has another voice, mute is instant", async ({ page }) => {
  const said: string[] = [];
  await page.route("**/api/tts", async (route) => {
    said.push(route.request().postDataJSON().text);
    await route.fulfill({ status: 200, contentType: "audio/wav", headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" }, body: wav() });
  });
  await page.goto("/shift");
  const mouth = page.locator(".talk-mouth");
  await page.getByRole("button", { name: "Start the shift" }).click();
  await expect(mouth).toHaveCount(1);
  expect(said.at(-1)).toContain("I'm Bones");
  await expect(mouth).toHaveCount(0);                                       // the line ended
  await page.getByRole("button", { name: "Next", exact: true }).click();    // the criminal speaks
  await expect.poll(() => said.at(-1)).toContain("Hack a computer");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect.poll(() => said.at(-1)).toContain("Four fakes");
  await expect(mouth).toHaveCount(1);
  await page.getByRole("button", { name: "Sound" }).click();
  await expect(mouth).toHaveCount(0, { timeout: 500 });
  const count = said.length;
  await page.getByRole("button", { name: "Practise first" }).click();
  await expect(page.locator(".sh-say")).toContainText("This is a message");   // the words stay on screen
  await page.waitForTimeout(500);
  expect(said.length).toBe(count);
});

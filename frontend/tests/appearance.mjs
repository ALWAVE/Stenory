import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1440, height: 940 } });
p.setDefaultTimeout(5000);
const btn = (name) => p.getByRole("button", { name, exact: true }).first();
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const check = async (name) => {
  await p.waitForTimeout(600);
  const r = await p.locator(".stenoryBar").boundingBox(),
    m = await p.locator("main").boundingBox();
  assert(Math.abs(r.x + r.width / 2 - (m.x + m.width / 2)) < 2);
  assert(Math.abs(r.y + r.height / 2 - 470) < 45);
  await p.screenshot({ path: "screenshots/" + name + ".png" });
};
try {
  await p.addInitScript(()=>localStorage.setItem('stenory.demo','1'));
  await p.goto(process.env.STENORY_URL || "http://127.0.0.1:3118");
  await p.locator(".stenoryBar").waitFor();
  await check("centered");
  await btn("Поиск встреч").click();
  await p.locator("dialog input").fill("спринта");
  assert.equal(await p.locator("dialog .meeting").count(), 1);
  await p.keyboard.press("Escape");
  await p.locator("dialog").waitFor({ state: "detached" });
  await p.locator("h1").click();
  await p.keyboard.press("Control+a");
  assert.equal(await p.evaluate(() => getSelection().toString()), "");
  await p.mouse.wheel(0, 1300);
  await p.waitForTimeout(200);
  assert(
    await p.evaluate(
      () =>
        scrollY === 0 && document.documentElement.scrollHeight <= innerHeight,
    ),
  );
  await p.locator("textarea").fill("Текст");
  await p.locator("textarea").press("Control+a");
  assert.equal(
    await p
      .locator("textarea")
      .evaluate((el) => el.selectionEnd - el.selectionStart),
    5,
  );
  await btn("Недавние").click();
  await p.locator("dialog .meeting").first().waitFor();
  await p.waitForTimeout(320);
  await p.screenshot({ path: "screenshots/recent.png" });
  await p.keyboard.press("Escape");
  await p.locator("dialog").waitFor({ state: "detached" });
  assert.equal(await p.locator("textarea").inputValue(), "Текст");
  await p.locator("textarea").fill("");
  await btn("Боковая панель").click();
  await p.locator("aside").waitFor({ state: "detached" });
  await check("collapsed");
  await btn("Боковая панель").click();
  await p.locator("aside").waitFor();
  await check("reopened");
  const loadFile = async (name, content) => {
    await btn("Вставить").click();
    const file = p.waitForEvent("filechooser");
    await p.getByText("Прикрепить файл", { exact: true }).click();
    await (
      await file
    ).setFiles({ name, mimeType: "text/plain", buffer: Buffer.from(content) });
  };
  await p.locator("textarea").fill("Начало");
  await loadFile("notes.txt", "Задача: Проверить импорт");
  await p.getByText("notes.txt", { exact: true }).waitFor();
  assert.equal(
    await p.locator("textarea").inputValue(),
    "Начало\nЗадача: Проверить импорт",
  );
  await p.waitForTimeout(300);
  await p.screenshot({ path: "screenshots/attached.png" });
  await btn("Убрать notes.txt").click();
  assert.equal(await p.locator("textarea").inputValue(), "Начало");
  await loadFile("empty.txt", " ");
  await p.locator("p[role=alert]").waitFor();
  assert.equal(await p.locator("textarea").inputValue(), "Начало");
  await p.locator('nav a[href="/settings"]').click();
  const toggle = p.getByRole("switch");
  await toggle.waitFor();
  await p.waitForTimeout(600);
  await p.screenshot({ path: "screenshots/settings-ru.png" });
  await toggle.click();
  await p.reload();
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute("aria-checked"), "false");
  assert.equal(await p.locator("html").getAttribute("data-motion"), "off");
  await p.locator(".appearance .choiceTrigger").first().click();
  await p.getByRole("option", { name: "Тёмная" }).click();
  await p.locator('nav a[href="/meetings"]').click();
  await p.locator(".history").first().waitFor();
  await p.waitForTimeout(100);
  assert.equal(
    await p.locator(".scene").evaluate((el) => getComputedStyle(el).opacity),
    "1",
  );
  await p.locator('nav a[href="/settings"]').click();
  await toggle.click();
  assert.equal(await toggle.getAttribute("aria-checked"), "true");
  await p.locator('nav a[href="/meetings"]').click();
  await p.locator(".dayCard a").click();
  await p.locator(".taskPage").waitFor();
  assert.match(
    await p.locator(".tools .choiceTrigger").last().innerText(),
    /Сегодня/,
  );
  assert.deepEqual(errors, []);
  console.log("Passed centering, sidebar, attachment, settings and motion");
} finally {
  await browser.close();
}

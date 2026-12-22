import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const root = process.env.STENORY_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
p.setDefaultTimeout(12000);
const errors = [];
p.on("requestfailed", (r) =>
  console.log(r.url().slice(0, 120), r.failure()?.errorText),
);
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.log(e.message);
});
const click = (text) => p.getByText(text, { exact: true }).first().click();
const button = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const wait = (text) => p.getByText(text, { exact: true }).first().waitFor();
mkdirSync("screenshots", { recursive: true });
async function shot(name) {
  await p.evaluate(() => document.fonts.ready);
  await p.mouse.move(1, 1);
  await p.waitForTimeout(380);
  await p.screenshot({ path: "screenshots/" + name + ".png", fullPage: true });
  console.log(name);
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
}
try {
  await p.addInitScript(()=>localStorage.setItem('stenory.demo','1'));
  await p.goto(root, { timeout: 45000 });
  await p.locator("textarea").waitFor();
  await shot("home");
  await button("Вставить");
  await shot("insert");
  await p.keyboard.press("Escape");
  await p.locator("textarea").press("Control+Enter");
  await wait("Добавьте текст встречи.");
  await p.locator("textarea").fill("[timeout] Тест");
  await button("Анализировать");
  await wait("Превышено время ожидания.");
  assert.equal(await p.locator("textarea").inputValue(), "[timeout] Тест");
  await p
    .locator("textarea")
    .fill(
      "Обзор проекта\nРешили: Перенести запуск.\nЗадача: Никита — Сделать прототип",
    );
  await button("Повторить");
  await wait("Краткое резюме");
  await shot("detail");
  assert.equal(await p.getByText("Подтвердить задачи").count(),0);
  await button("Изменить · Сделать прототип");
  await p.locator("dialog input").first().fill("Сделать макет");
  await p.locator("dialog .choiceTrigger").click();
  await p.getByRole("option", { name: "В работе" }).click();
  await p.locator("dialog .choiceTrigger").getByText("В работе").waitFor();
  await button("Сохранить");
  await p.locator(".notes textarea").fill("Личная запись");
  await p.reload();
  await wait("Сделать макет");
  assert.equal(
    await p.locator(".notes textarea").inputValue(),
    "Личная запись",
  );
  await button("Боковая панель");
  await p.locator('nav a[href="/tasks"]').click();
  await wait("Сделать макет");
  await shot("tasks");
  await p.getByRole("checkbox", { name: "Сделать макет" }).click();
  await p.locator(".tools .choiceTrigger").first().click();
  await p.getByRole("option", { name: "Готово" }).click();
  await shot("checked");
  assert.equal(await p.locator(".task:not(.th)").count(), 1);
  await button("Сменить тему");
  await p.locator('nav a[href="/meetings"]').click();
  await wait("Избранное");
  await shot("history-dark");
  await p.locator("input").fill("проекта");
  assert.equal(await p.locator(".meeting").count(), 1);
  await p.locator(".heart").first().click();
  await p.locator(".tools button").first().click();
  await button("Действия");
  await button("Переименовать");
  await p.locator("dialog input").fill("Разбор проекта");
  await button("Сохранить");
  await wait("Разбор проекта");
  await button("Действия");
  await button("Удалить");
  await p.locator("dialog .primary").click();
  await wait("Встречи не найдены");
  await p.locator('nav a[href="/usage"]').click();
  await p.locator(".setting").first().waitFor();
  await shot("usage");
  await p.locator('nav a[href="/settings"]').click();
  await p.locator(".choiceTrigger").first().waitFor();
  await p.locator(".choiceTrigger").last().click();
  await p.getByRole("option", { name: "English" }).click();
  await p.reload();
  await wait("Local profile");
  await shot("settings");
  await p.locator(".choiceTrigger").last().click();
  await p.getByRole("option", { name: "Русский" }).click();
  await p.goto(root);
  await p.locator("textarea").waitFor();
  await shot("home-dark");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("mobile-dark");
  await button("Сменить тему");
  await shot("mobile");
  await button("Вставить");
  await click("Пример");
  await button("Анализировать");
  await wait("Краткое резюме");
  await shot("mobile-detail");
  await button("Боковая панель");
  await p.locator('nav a[href="/tasks"]').click();
  await wait("Обновить бэклог спринта");
  await shot("mobile-tasks");
  await p.setViewportSize({ width: 320, height: 740 });
  for (const url of ["settings", "meetings", "tasks", "usage", ""]) {
    await p.goto(root + "/" + url);
    await p.locator("section").waitFor();
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + url,
    );
  }
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.locator("textarea").fill("x".repeat(40001));
  await button("Анализировать");
  await wait("Сократите текст до 40 000 символов.");
  await p.locator("textarea").fill("Обсудили результаты.");
  await button("Анализировать");
  await wait("В этой встрече не выявлено конкретных поручений.");
  await button("Добавить");
  await p.locator("dialog input").first().fill("Новая проверка");
  await button("Сохранить");
  assert.equal(await p.getByText("Подтвердить задачи").count(),0);
  await button("Изменить · Новая проверка");
  await button("Удалить задачу");
  await button("Удалить");
  await wait("В этой встрече не выявлено конкретных поручений.");
  await button("Расшифровка");
  await wait("Обсудили результаты.");
  await p.goto(root);
  const used=()=>p.evaluate(()=>JSON.parse(localStorage.getItem("stenory.v1")).requests.length);
  const before=await used();
  await p.locator("textarea").fill("[invalid]");
  await button("Анализировать");
  await wait("Не удалось прочитать ответ.");
  await button("Повторить");
  for (let retry = 0; retry < 5; retry++) {
    await wait("Не удалось прочитать ответ.");
    await button("Повторить");
  }
  await wait("Не удалось прочитать ответ.");
  assert.equal(await used(),before);
  await p.evaluate(()=>{
    const d=JSON.parse(localStorage.getItem("stenory.v1"));
    const now=new Date();
    d.requests=Array(5).fill(new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10));
    localStorage.setItem("stenory.v1",JSON.stringify(d));
  });
  await p.reload();
  await button("Повторить");
  await wait(
    "Для этого режима не хватает единиц. Выберите более экономный режим или дождитесь нового месяца.",
  );
  assert.deepEqual(errors, []);
} catch (err) {
  console.log((await p.locator("body").innerText()).slice(0, 500));
  throw err;
} finally {
  await browser.close();
}

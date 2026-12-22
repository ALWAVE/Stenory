import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1440, height: 940 } });
p.setDefaultTimeout(12000);
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.log(e.message);
});
const btn = (name) => p.getByRole("button", { name, exact: true }).first();
const shot = async (n) => {
  await p.mouse.move(1, 1);
  await p.waitForTimeout(620);
  await p.screenshot({ path: "screenshots/" + n + ".png", fullPage: true });
  console.log(n);
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
};
const nav = async (path) =>
  p
    .locator('aside a[href="' + path + '"]')
    .first()
    .click();
try {
  await p.addInitScript(()=>localStorage.setItem('stenory.demo','1'));
  await p.goto(process.env.STENORY_URL || "http://127.0.0.1:3118");
  await p.locator("header .newNote").click();
  await p.locator(".sheet").waitFor();
  await shot("new");
  await btn("Сменить тему").click();
  await p.locator(".paperTitle").fill("Стратегия продукта");
  await p
    .locator(".sheet")
    .fill(
      "Первые отзывы клиентов\n\nОбсудили запуск новой версии. Собираем обратную связь до конца недели.",
    );
  await btn("Глубина анализа").click();
  await btn("Max").click();
  await shot("max");
  await p.locator(".sheet").click();
  await p.reload();
  assert.equal(
    await p.locator(".paperTitle").inputValue(),
    "Стратегия продукта",
  );
  await shot("studio-dark");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("studio-phone");
  await btn("Расшифровка").click();
  await p
    .locator(".sheet")
    .fill("Решили: Начать тестирование.\nЗадача: Олег — Проверить форму");
  await btn("Анализировать").click();
  await p.locator(".detail .tabs").waitFor();
  assert.equal(
    await p
      .locator(".notes textarea")
      .inputValue()
      .then((v) => v.startsWith("Первые")),
    true,
  );
  await p.setViewportSize({ width: 1440, height: 940 });
  await btn("Боковая панель").click();
  await nav("/plans");
  await shot("plans-dark");
  await btn("Сменить тему").click();
  await shot("pricing");
  const prices = await p.locator(".price").allInnerTexts();
  assert.deepEqual(
    prices.map((s) => s.replace(/\D/g, "")),
    ["0", "599", "1490"],
  );
  await btn("Сравнить все возможности").click();assert.equal(await p.locator(".pro .feature").count(), 11);
  await btn("Сменить тему").click();
  await btn("Год · −17%").click();
  await btn("Выбрать Pro").click();
  await p.reload();
  await p.locator(".tiers").waitFor();
  await btn("Сменить тему").click();
  await shot("plans");
  assert.equal(
    await p.locator(".tiers article[data-current=true] h2").innerText(),
    "Pro",
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("pricing-mobile");
  await btn("Сравнить все возможности").click();
  await shot("business-mobile");
  await p.setViewportSize({ width: 1440, height: 940 });
  await nav("/tasks");
  await p.locator(".tools .choiceTrigger").first().click();
  await shot("dropdown");
  await p.keyboard.press("End");
  await p.keyboard.press("Enter");
  await p.getByText("Нет задач по этим условиям.").waitFor();
  await p.setViewportSize({ width: 320, height: 680 });
  await p.goto(new URL("/meetings/new", p.url()).href);
  await p.locator(".sheet").waitFor();
  await shot("studio-small");
  await p.setViewportSize({ width: 1440, height: 940 });
  await p.goto(new URL("/", p.url()).href);
  await btn("Сменить тему").click();
  await p.locator("textarea").fill("Тестируем Max во время набора");
  await shot("max-home-dark");
  await btn("Сменить тему").click();
  await shot("max-home-light");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}



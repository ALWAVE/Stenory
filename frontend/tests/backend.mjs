import assert from "node:assert/strict";
import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
const root = process.env.STENORY_URL || "http://127.0.0.1:3118";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  const other = await b.newPage();
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.dismiss());
  const api = (page, path, method = "GET", data) =>
    page.request.fetch(root + "/api/" + path, {
      method,
      headers: { "X-Stenory": "1" },
      data,
    });
  const btn = (name) => p.getByRole("button", { name, exact: true }).first();
  const creds = {
    email: "qa-" + randomUUID() + "@example.invalid",
    password: randomUUID(),
  };
  const second = { ...creds, email: "qa-" + randomUUID() + "@example.invalid" };
  console.log("QA accounts", creds.email, second.email);
  await p.goto(root);
  await btn("Подробнее").click();
  await p.locator("dialog").waitFor();
  await p.keyboard.press("Escape");
  await btn("Согласен").click();
  await btn("Политика конфиденциальности").click();
  await btn("Закрыть").click();
  await p.evaluate(()=>scrollTo(0,0));
  await btn("Планёрка").click();
  await btn("Начать бесплатно").click();
  await p.locator("input[name=email]").waitFor();
  await p.waitForTimeout(450);
  assert.equal(await p.locator("input[name=legacy]").count(), 0);
  await p.screenshot({ path: "screenshots/register.png" });
  const enter = async (action) => {
    await p.locator("input[name=email]").fill(creds.email);
    await p.locator("input[type=password]").fill(creds.password);
    await btn(action).click();
    if(action==="Зарегистрироваться"){
      await p.locator("input[name=name]").fill("Артём");
      await p.waitForTimeout(450);
      await p.screenshot({path:"screenshots/name.png"});
      await btn("Продолжить").click();
    }
    await p.locator(".composer textarea").waitFor();
  };
  await enter("Зарегистрироваться");
  assert.match(await p.locator(".composer textarea").inputValue(),/выпустить обновление/);
  assert.match(await p.locator(".composer h1").innerText(),/Артём/);
  await p.locator(".composer textarea").fill("");
  await p.waitForTimeout(600);
  await p.screenshot({path:"screenshots/workspace-name.png"});
  assert.equal(
    (await api(other, "auth/register", "POST", second)).status(),
    204,
  );
  const old = await p.context().cookies();
  const refresh = old.find((c) => c.name === "stenory.refresh");
  assert(refresh.httpOnly && refresh.sameSite === "Strict");
  assert(old.find((c) => c.name === "stenory.access").httpOnly);
  await p.context().clearCookies({ name: "stenory.access" });
  await p.reload();
  await p.locator(".composer textarea").waitFor();
  assert(
    (await p.context().cookies()).find((c) => c.name === "stenory.refresh")
      .value !== refresh.value,
  );
  const replay = await b.newPage();
  await replay.context().addCookies([refresh]);
  assert.equal((await api(replay, "auth/refresh", "POST")).status(), 401);
  await replay.close();
  assert.equal(await p.locator(".cookieNote").count(), 0);
  assert.equal(await p.locator(".sideWordmark").textContent(), "Stenory");
  assert((await p.locator(".accountRow").innerText()).includes(creds.email));
  assert.equal(await p.getByText("Без ИИ").count(), 0);
  for (const theme of ["light", "dark"]) {
    if (theme === "dark") await btn("Сменить тему").click();
    await btn("Глубина анализа").click();
    const colors = [];
    for (const mode of ["Fast", "Standart", "Hight", "Max"]) {
      await p
        .locator(".effortNames button")
        .getByText(mode, { exact: true })
        .click();
      await p.waitForTimeout(280);
      const color = await p
        .locator(".effortValue")
        .evaluate((x) => getComputedStyle(x).color);
      assert.equal(
        await p
          .locator(".effortNames [aria-pressed=true]")
          .evaluate((x) => getComputedStyle(x).color),
        color,
      );
      colors.push(color);
      if (mode === "Standart" || mode === "Max")
        await p.screenshot({
          path: "screenshots/sidebar-" + theme + "-" + mode + ".png",
        });
    }
    console.log(theme, colors);
    assert.equal(new Set(colors.slice(0, 3)).size, 1);
    assert.notEqual(colors[3], colors[0]);
    await p.keyboard.press("Escape");
  }
  await p.locator(".accountRow").click();
  await btn("Выйти").click();
  await p.getByRole("link",{name:"Войти",exact:true}).click();
  assert.equal((await api(p, "workspace")).status(), 401);
  await enter("Войти");
  await p.locator(".composer textarea").waitFor();
  const session = await (await api(p, "workspace")).json();
  assert.equal(session.meetings.length, 0);assert.equal(session.limit,5);assert.equal(session.displayName,"Артём");
  assert.equal((await api(other, "workspace")).status(), 200);
  console.log("API ready, AI configured:", session.aiReady);
  const sample =
    "План запуска\nРешили: Опубликовать релиз.\nЗадача: Анна — Проверить макет";
  const id = randomUUID();
  const path = "meetings/" + id;
  assert.equal(
    (
      await api(p, "meetings", "POST", {
        id,
        title: "План запуска",
        transcript: sample,
      })
    ).status(),
    200,
  );
  await p.goto(root + "/" + path);
  await p.locator(".recordDraft label textarea").waitFor();
  assert.equal((await api(other, path)).status(), 404);
  assert.equal((await api(other, path, "DELETE")).status(), 404);
  assert.equal((await api(p, path)).status(), 200);
  await Promise.all([
    p.waitForResponse(
      (r) => r.request().method() === "PATCH" && r.url().endsWith(path),
    ),
    p.locator(".notes textarea").fill("Личная заметка"),
  ]);
  await p.reload();
  assert.equal(
    await p.locator(".notes textarea").inputValue(),
    "Личная заметка",
  );
  assert.equal(
    await p.locator(".recordDraft label textarea").inputValue(),
    sample,
  );
  const task = {
    title: "Проверить макет",
    id: randomUUID(),
    status: "todo",
    assignee: "Анна",
    dueDate: "2027-01-05",
    confirmed: false,
  };
  assert.equal((await api(p, path + "/tasks", "POST", task)).status(), 200);
  assert.equal((await api(other, "tasks")).status(), 200);
  assert.equal((await (await api(other, "tasks")).json()).length, 0);

  const row = (await (await api(p, "tasks")).json())[0];
  assert(row.confirmed);
  await p.goto(root + "/tasks");
  await p.getByRole("checkbox", { name: task.title }).click();
  await p.waitForTimeout(500);
  assert.equal((await (await api(p, "tasks")).json())[0].status, "done");
  assert.equal((await api(other, "tasks/" + task.id, "DELETE")).status(), 404);
  assert.equal((await api(p, path, "DELETE")).status(), 204);
  assert.equal((await (await api(p, "tasks")).json()).length, 0);
  assert.equal((await (await api(p, "usage")).json()).requests.length, 0);
  assert.deepEqual(errors, []);
  console.log(
    "PostgreSQL: save, reload, account isolation, confirmation, UI status change and cascade OK",
  );
} finally {
  await b.close();
}

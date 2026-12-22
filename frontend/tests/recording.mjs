import { chromium } from "playwright";
import assert from "node:assert/strict";
const root = process.env.STENORY_URL || "http://127.0.0.1:3118";
const b = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 840 } });
  p.setDefaultTimeout(7500);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  const btn = (name) => p.getByRole("button", { name, exact: true }).first();
  const shot = async (n) => {
    await p.waitForTimeout(420);
    await p.screenshot({ path: "screenshots/" + n + ".png" });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  };
  await p.addInitScript(() => {
    const devices = navigator.mediaDevices.enumerateDevices.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.enumerateDevices = async () =>
      window.stream ? devices() : [];
    const original = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      if (window.denied) throw new DOMException("denied", "NotAllowedError");
      const stream = await original(constraints);
      window.stream = stream;
      return stream;
    };
    window.SpeechRecognition = class {
      start() {
        window.recognitions = (window.recognitions || 0) + 1;
        if (window.speechFails) {
          this.onerror();
          return;
        }
        this.onresult({
          resultIndex: 0,
          results: [
            {
              isFinal: true,
              0: {
                transcript:
                  window.recognitions === 1
                    ? "Обсудили запуск."
                    : "Задача: Олег — Проверить форму",
              },
            },
          ],
        });
      }
      stop() {
        this.onend();
      }
      abort() {}
    };
  });
  await p.addInitScript(() => localStorage.setItem("stenory.demo", "1"));
  const open = () => p.goto(root + "/meetings/new");
  await open();
  await p.locator(".paperTitle").fill("План запуска");
  await btn("Записать").click();
  await p.locator("dialog input[type=checkbox]").check();
  await btn("Разрешить доступ и показать микрофоны").click();
  await btn("Разрешить доступ и показать микрофоны").waitFor({
    state: "detached",
  });
  assert.equal(
    await p.evaluate(() => window.stream.getTracks()[0].readyState),
    "ended",
  );
  await btn("Микрофон").click();
  await p.getByRole("option").nth(1).click();
  await shot("rec-setup");
  await btn("Начать запись").click();
  await btn("Пауза").waitFor();
  await p.locator(".sheet").fill("Личные заметки");
  await p.waitForTimeout(1200);
  await shot("rec-live");
  await btn("Пауза").click();
  await btn("Продолжить").waitFor();
  const elapsed = await p.locator(".recordTime").innerText();
  assert.notEqual(elapsed, "00:00");
  await p.waitForTimeout(1100);
  assert.equal(await p.locator(".recordTime").innerText(), elapsed);
  assert.equal(
    await p.evaluate(() => window.stream.getTracks()[0].enabled),
    false,
  );
  await btn("Продолжить").click();
  await btn("Расшифровка").click();
  assert.match(
    await p.locator(".sheet").inputValue(),
    /Обсудили запуск.\nЗадача: Олег/,
  );
  await btn("Завершить").click();
  await p.locator("audio").waitFor();
  assert.equal(
    await p.evaluate(() => window.stream.getTracks()[0].readyState),
    "ended",
  );
  const id = p.url().split("/").pop();
  const data = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("stenory.v1")));
  assert.equal((await data()).requests.length, 0);
  await p.reload();
  await p.locator("audio").waitFor();
  await p.locator("audio").evaluate(async (a) => {
    await a.play();
    a.pause();
  });
  await shot("rec-review");
  assert.equal(
    await p.locator(".notes textarea").inputValue(),
    "Личные заметки",
  );
  const down = p.waitForEvent("download");
  await p.getByRole("link", { name: "Скачать запись" }).click();
  assert.equal(await (await down).failure(), null);
  await btn("Анализировать").click();
  await p.locator(".detail .tabs").waitFor();
  assert.equal(await p.locator("audio:visible").count(), 0);
  await btn("Расшифровка").click();
  await p.getByText("Аудиозапись", { exact: true }).click();
  await p.locator("audio:visible").waitFor();
  await btn("Обзор").click();
  assert.equal((await data()).meetings.filter((x) => x.id === id).length, 1);
  assert.equal((await data()).requests.length, 1);
  assert((await data()).tasks.some((x) => x.meetingId === id && x.confirmed));
  await btn("Действия").click();
  await btn("Удалить").click();
  await p
    .locator("dialog")
    .getByRole("button", { name: "Удалить", exact: true })
    .click();
  await p.waitForFunction(
    async (id) =>
      new Promise((resolve) => {
        const db = indexedDB.open("stenory-audio");
        db.onsuccess = () => {
          const q = db.result
            .transaction("recordings")
            .objectStore("recordings")
            .get(id);
          q.onsuccess = () => {
            db.result.close();
            resolve(!q.result);
          };
        };
      }),
    id,
  );
  await p.setViewportSize({ width: 320, height: 680 });
  await open();
  await p.evaluate(() => (window.denied = true));
  await btn("Записать").click();
  await btn("Начать запись").click();
  await p.locator(".recWarning").waitFor();
  await p.evaluate(() => {
    window.denied = false;
    window.speechFails = true;
  });
  await btn("Записать").click();
  await p.locator("dialog input[type=checkbox]").check();
  await btn("Начать запись").click();
  await btn("Пауза").waitFor();
  await p.locator(".recWarning").waitFor();
  await shot("rec-small");
  await btn("Завершить").click();
  await p.locator("audio").waitFor();
  assert(await btn("Анализировать").isDisabled());
  await p.locator(".notes textarea").fill("Обсудили работу");
  assert(await btn("Анализировать").isEnabled());
  await shot("rec-small-review");
  await open();
  await btn("Сменить тему").click();
  await btn("Записать").click();
  await btn("Начать запись").click();
  await btn("Пауза").waitFor();
  await shot("rec-dark");
  await btn("Завершить").click();
  await p.locator("audio").waitFor();
  assert.equal(await p.evaluate(() => window.recognitions || 0), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Recording, pause, recovery, download, analysis, cleanup, permissions and mobile OK",
  );
} finally {
  await b.close();
}

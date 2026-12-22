import assert from "node:assert/strict";
import { chromium } from "playwright";

for (const width of [1440, 390]) {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ viewport: { width, height: 900 } });
    await p.addInitScript(() =>
      localStorage.setItem("stonary.cookies.v1", "1"),
    );
    p.setDefaultTimeout(18000);
    p.setDefaultNavigationTimeout(45000);
    const errors = [];
    p.on("pageerror", (error) => errors.push(error.message));
    const meetingId = "2d21a621-d732-4554-8e04-9cf22a508421";
    let calls = 0,
      trial,
      registration;
    // Intercept every paid request and registration, but check the real session handshake.
    await p.route("**/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/auth/demo") {
        if (trial) return route.fulfill({ json: trial });
        const response = await route.fetch();
        assert.equal(response.status(), 200);
        return route.fulfill({
          response,
          json: { status: "Available", credits: 2, results: [], lastId: null },
        });
      }
      if (path === "/api/auth/demo/analyze") {
        calls++;
        const { transcript, mode, previous } = route.request().postDataJSON();
        assert.equal(mode, width === 1440 ? "Fast" : "Standart");
        assert.equal(previous, trial?.lastId ?? null);
        const id = calls === 1 ? meetingId : meetingId.slice(0, -1) + "2";
        trial = {
          status: calls === 1 ? "Available" : "Used",
          credits: 2 - calls,
          lastId: id,
          results: [
            {
              meetingId: id,
              started: new Date().toISOString(),
              mode,
              transcript,
              report: {
                title: calls === 1 ? "Выпуск первой версии" : "Второй анализ",
                summary:
                  "Команда договорилась выпустить первую версию в пятницу.",
                speakers: [],
                tags: [],
                keyDecisions: [],
                openQuestions: [],
                tasks: [
                  { title: "Подготовить макет", assignee: "Аня" },
                  { title: "Проверить форму", assignee: "Борис" },
                ],
              },
            },
            ...(trial?.results ?? []),
          ],
        };
        await new Promise((resolve) => setTimeout(resolve, 450));
        return route.fulfill({ json: trial });
      }
      if (path === "/api/auth/register") {
        registration = route.request().postDataJSON();
        return route.fulfill({ json: { meetingId: trial.lastId } });
      }
      if (path === "/api/profile")
        return route.fulfill({ json: { displayName: "Анна" } });
      if (
        ["/api/workspace", "/api/auth/refresh", "/api/auth/demo"].includes(path)
      )
        return route.continue();
      return route.abort();
    });
    await p.goto(process.env.COVER_URL || "http://127.0.0.1:3127/");
    await p.locator(".coverPrompt textarea").fill("   ");
    await p.locator(".coverPrompt button[type=submit]").click();
    await p.getByText("Добавьте текст встречи.").waitFor();
    assert.equal(calls, 0);
    if (width === 1440) {
      await p.locator(".demoButton").click();
      await p.getByText("Вставить пример").click();
      await p.getByRole("button", { name: "Глубина анализа" }).click();
      await p
        .locator(".effortNames button")
        .filter({ hasText: "Fast" })
        .click();
      await p.keyboard.press("Escape");
      await p.waitForTimeout(650);
      await p.screenshot({ path: "screenshots/guest.png" });
      await p.locator(".composer [data-submit]").click();
    } else {
      await p
        .locator(".coverPrompt textarea")
        .fill("Аня подготовит макет, Борис проверит форму.");
      await p.locator(".coverPrompt button[type=submit]").click();
    }
    await p.locator(".analysisStage").waitFor();
    await p.getByText("Выпуск первой версии").waitFor();
    assert.equal(
      (await p.context().cookies()).find((c) => c.name === "stonary.guest")
        ?.httpOnly,
      true,
    );
    await p.reload();
    await p.getByText("Выпуск первой версии").waitFor();
    assert.equal(calls, 1);
    await p.getByText("Подготовить макет").first().waitFor();
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.waitForTimeout(650);
    await p.screenshot({
      path: "screenshots/guest-result" + width + ".png",
      fullPage: true,
    });
    if (width === 1440) {
      await p.locator(".backHome").click();
      await p.getByText("Вставить пример").click();
      const depth = p.getByRole("button", { name: "Глубина анализа" });
      await depth.click();
      await p.locator(".effortNames button").filter({ hasText: "Max" }).click();
      await p.keyboard.press("Escape");
      await p.locator(".composer [data-submit]").click();
      await p.locator(".guestUpgrade button").waitFor();
      assert.equal(calls, 1);
      await p.waitForTimeout(500);
      await p.screenshot({ path: "screenshots/guest-upgrade.png" });
      await depth.click();
      await p
        .locator(".effortNames button")
        .filter({ hasText: "Fast" })
        .click();
      await p.keyboard.press("Escape");
      await p.locator(".guestUpgrade").waitFor({ state: "hidden" });
      await p.locator(".composer [data-submit]").click();
      await p.getByText("Второй анализ").waitFor();
      assert.equal(calls, 2);
    }
    await p.locator(".guestJoin").click();
    await p
      .locator("input[name=email]")
      .waitFor({ timeout: 4000 })
      .catch(async () => {
        throw Error(
          JSON.stringify([
            width,
            p.url(),
            errors,
            (await p.locator("body").innerText()).slice(0, 250),
          ]),
        );
      });
    await p.locator("input[name=email]").fill("demo@example.com");
    await p.locator("input[name=password]").fill("test-password-example");
    await p.locator(".accountForm button[type=submit]").click();
    await p.locator("input[name=name]").fill("Анна");
    assert.equal(registration.guestMeetingId, trial.lastId);
    await p.getByText("Продолжить", { exact: true }).click();
    await p.waitForURL("**/meetings/" + trial.lastId);
    assert.deepEqual(errors, []);
    console.log(width, "guest OK");
  } finally {
    await browser.close();
  }
}

import { chromium } from "playwright";
import assert from "node:assert/strict";

for (const [width, height, theme] of [
  [1440, 900, "light"],
  [390, 844, "dark"],
  [320, 700, "light"],
]) {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ viewport: { width, height } });
    await p.addInitScript((theme) => {
      localStorage.setItem("theme", theme);
      localStorage.setItem("stenory.cookies.v1", "1");
    }, theme);
    p.setDefaultTimeout(15000);
    p.on("pageerror", (error) => console.error(width, error.message));
    p.setDefaultNavigationTimeout(45000);
    if (process.env.COVER_OFFLINE)
      await p.route("**/api/**", (route) =>
        route.fulfill({ status: 401, json: { error: "signedOut" } }),
      );
    await p.goto(process.env.COVER_URL || "http://127.0.0.1:3118/");
    await p
      .locator(".coverHero")
      .waitFor()
      .catch(async (error) => {
        console.error(
          width,
          (await p.locator("body").innerText()).slice(0, 200),
        );
        throw error;
      });
    await p.waitForTimeout(2000);
    const snap = async (name) => {
      await p.screenshot({ path: "screenshots/" + name + width + ".png" });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name,
      );
    };
    await p.locator(".coverNav .brandIcon").evaluate((img) => img.decode());
    await snap("hero");
    assert(
      await p.locator("canvas.coverGradient").evaluate((canvas) => {
        const ctx = canvas.getContext("2d");
        return (
          Math.abs(
            ctx.getImageData(20, 215, 1, 1).data[2] -
              ctx.getImageData(370, 25, 1, 1).data[2],
          ) > 30
        );
      }),
      "gradient has distinct colors",
    );
    const motion = () =>
      p.evaluate(() => [
        document.querySelector("canvas.coverGradient").toDataURL().slice(-9000),
        getComputedStyle(document.querySelector(".sourceTrack")).transform,
      ]);
    const before = await motion();
    await p.waitForTimeout(300);
    const after = await motion();
    assert.notEqual(before[0], after[0]);
    assert.notEqual(before[1], after[1]);
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForTimeout(150);
    const still = await motion();
    await p.waitForTimeout(200);
    assert.deepEqual(await motion(), still);
    assert(
      await p.evaluate(
        () =>
          document.querySelector(".sourceRibbon").getBoundingClientRect().top >
          document.querySelector(".coverSuggestions").getBoundingClientRect()
            .bottom,
      ),
    );
    await p
      .locator(".coverSuggestions")
      .getByRole("button", { name: "Планёрка" })
      .click();
    assert.match(await p.locator(".coverPrompt textarea").inputValue(), /Анна/);
    assert(
      await p.locator(".coverPrompt").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.left >= 0 &&
          r.right <= innerWidth &&
          Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 2
        );
      }),
      "prompt center",
    );
    await p.locator(".workspacePreview").scrollIntoViewIfNeeded();
    await p.locator(".workspacePreview img").evaluate((img) => img.decode());
    await snap("preview");
    await p.locator(".demoExample").scrollIntoViewIfNeeded();
    await snap("example");
    await p.locator(".coverPrices").scrollIntoViewIfNeeded();
    await snap("prices");
    await p.locator(".compare").click();
    assert((await p.locator(".feature[data-included=false]").count()) > 0);
    await p.locator(".pricing").getByText(/Год ·/).click();
    await p.getByText(/5.990 ₽ за год/).waitFor();
    await p.locator(".demoTabs").getByText("Дизайн-ревью").click();
    await p
      .locator(".demoExample")
      .getByText(/Катя адаптирует/)
      .waitFor();
    await p.evaluate(() => scrollTo(0, 0));
    await p.getByRole("link", { name: "Регистрация" }).click();
    await p.locator("input[name=email]").waitFor();
    await p.waitForTimeout(500);
    await snap("join");
    await p.getByRole("button", { name: "Войти", exact: true }).click();
    await p.getByText("С возвращением", { exact: true }).waitFor();
    await snap("login");
    await p.close();
  } finally {
    await browser.close();
  }
}
console.log("Cover OK");

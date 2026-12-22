import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(12000);
  await p.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        this.onresult({
          resultIndex: 0,
          results: [{ isFinal: true, 0: { transcript: "Тест микрофона" } }],
        });
      }
      stop() {
        this.onend();
      }
      abort() {}
    };
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext(),
        osc = context.createOscillator(),
        dest = context.createMediaStreamDestination();
      osc.connect(dest);
      osc.start();
      window.testStream = dest.stream;
      return dest.stream;
    };
  });
  p.on("dialog", (d) => d.accept());
  await p.addInitScript(()=>localStorage.setItem('stenory.demo','1'));
  await p.goto(process.env.STENORY_URL || "http://127.0.0.1:3000");
  await p.locator("textarea").waitFor();
  await p.getByRole("button", { name: "Сменить тему" }).click();
  const mic = p.locator('button[aria-label="Голосовой ввод"]');
  await mic.click();
  await p.waitForTimeout(1250);
  await p.screenshot({ path: "screenshots/voice.png" });
  assert.equal(await mic.getAttribute("data-state"), "listening");
  await mic.click();
  await p.waitForFunction(
    () => window.testStream.getTracks()[0].readyState === "ended",
  );
  assert.equal(await p.locator("textarea").inputValue(), "Тест микрофона");
  console.log("VoicePill OK");
} finally {
  await browser.close();
}

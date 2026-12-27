import { webkit } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

import worker from "./worker.js";
import { DB } from "./test-db.js";
import { readFileSync } from "node:fs";

const hosted = process.argv.includes("--hosted");
const browser = await webkit.launch({
  executablePath: process.env.WEBKIT_PATH,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1320, height: 800 },
    offline: !hosted,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  const now = new Date("2026-12-27T13:00:00Z");
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 20000));
  if (hosted) {
    await page.route("https://game.example/**", async (route) => {
      const req = route.request();
      if (req.url() === "https://game.example/")
        return route.fulfill({
          contentType: "text/html",
          body: readFileSync("dist/client/index.html"),
        });
      const time = await page.evaluate(() => Date.now());
      const orig = Date.now;
      try {
        Date.now = () => time;
        const request = new Request(req.url(), {
          method: req.method(),
          headers: await req.allHeaders(),
          body: req.postData(),
        });
        const response = await worker.fetch(request, { DB });
        assert.equal(response.status, 200, req.url());
        return route.fulfill({
          status: response.status,
          contentType: "application/json",
          body: await response.text(),
        });
      } finally {
        Date.now = orig;
      }
    });
    await page.goto("https://game.example/");
  } else await page.goto(pathToFileURL("dist/Boardwalk Blitz.html").href);
  for (let i = 0; i < 120 && (await page.locator("#loading").count()); i++) {
    await page.waitForTimeout(70);
    await page.clock.fastForward(100);
  }
  assert.equal(await page.locator("#loading").count(), 0);
  const advance = async (count) => {
    for (let i = 0; i < count; i++) await page.clock.fastForward(250);
  };
  const marks = () => page.locator("#hoops i.done").count();
  const score = async () => Number(await page.textContent("#score"));
  for (const [x, y, duration, n] of [
    [509, 243, 0, 1],
    [936, 241, 18, 2],
    [510, 243, 20, 3],
  ]) {
    if (duration) {
      await page.keyboard.down("w");
      await advance(duration);
      await page.keyboard.up("w");
      await advance(2);
    }
    await page.mouse.click(x, y);
    await advance(6);
    assert.equal(await marks(), n);
    assert.equal(await score(), 250 * n + (n === 3 ? 1000 : 0));
  }
  assert.match(await page.textContent("#popup"), /ALL THREE/);
  await advance(10);
  const prior = await score();
  await page.mouse.click(510, 243);
  await advance(6);
  assert.equal((await score()) - prior, 250, "Repeat rim paid another sweep");
  await page.clock.fastForward(61000);
  assert.equal(await page.locator("#record").isVisible(), true);
  const saved = await score();
  if (hosted) {
    assert.equal(await page.locator("#post").isVisible(), true);
    await page.fill("#tag", "bay");
    await page.click("#submit", { force: true });
    await page.waitForSelector("#top li", { state: "attached", timeout: 3000 });
    assert.match(await page.textContent("#top"), /BAY/);
    await page.keyboard.press("Escape");
    await page.locator("#restart").focus();
    console.log("Server timed and listed an actual three-hoop run");
  } else assert.equal(await page.locator("#post").isVisible(), false);
  await page.keyboard.press("Enter");
  await advance(1);
  assert.equal(await page.textContent("#best"), "BEST " + saved);
  assert.equal(await marks(), 0);
  assert.equal(await score(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Three-hoop sweep, single bonus, replay and personal best passed",
  );
} finally {
  await browser.close();
}

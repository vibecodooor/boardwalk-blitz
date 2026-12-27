import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { strict as assert } from "node:assert";

async function run(browser, mobile) {
  const width = mobile ? 390 : 1320,
    height = mobile ? 844 : 800;
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
    offline: true,
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  const screenshot = (name) =>
    page.screenshot({
      path: "dist/" + name + (mobile ? "-touch" : "") + ".png",
      timeout: 12000,
    });
  const press = async (x, y) =>
    mobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  const frames = async (count) => {
    for (let i = 0; i < count; i++) await page.clock.fastForward(100);
  };
  const score = async () => Number(await page.textContent("#score"));
  const now = new Date("2026-12-27T13:00:00Z");
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 20000));
  await page.goto(pathToFileURL("dist/Boardwalk Blitz.html").href + "?seed=73");
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(document.fonts)
      .filter((f) => f.status === "loaded")
      .map((f) => f.family)
      .sort();
  });
  assert.deepEqual(fonts, ["Anton", "Barlow"]);
  for (let i = 0; i < 120 && (await page.locator("#loading").count()); i++) {
    await page.waitForTimeout(50);
    await frames(1);
    assert.deepEqual(errors, []);
  }
  assert.equal(await page.locator("#loading").count(), 0);
  await frames(2);
  assert.deepEqual(errors, []);
  await screenshot("start");
  await press(width / 2, height * 0.49);
  await frames(7);
  assert.equal(await score(), 100);
  await screenshot("hit");
  if (!mobile) {
    await press(921, 353);
    await frames(7);
    assert.equal(await score(), 300);
    assert.equal(await page.textContent("#streak"), "×2 COMBO");
    await page.keyboard.down("d");
    await frames(3);
    await page.keyboard.up("d");
  } else {
    const cdp = await page.context().newCDPSession(page);
    const swipe = (type, x) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x ? [{ x, y: height - 70 }] : [],
      });
    await swipe("touchStart", 69);
    await swipe("touchMove", 105);
    await frames(3);
    await swipe("touchEnd");
    assert.equal(await score(), 100);
  }
  await screenshot("moved");
  await page.keyboard.press("Escape");
  assert.equal(await page.textContent("h1"), "PAUSED");
  const remaining = await page.textContent("#time");
  await page.clock.fastForward(10000);
  assert.equal(await page.textContent("#time"), remaining);
  await page.keyboard.press("Escape");
  await page.clock.fastForward(61000);
  assert.equal(await page.textContent("h1"), "TIME’S UP!");
  await page.keyboard.press("Enter");
  assert.equal(await score(), 0);
  assert.equal(await page.textContent("#time"), "1:00");
  const restart = async () => {
    await page.keyboard.press("Escape");
    const rect = await page.locator("#restart").boundingBox();
    await press(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await frames(1);
    assert.equal(await page.textContent("#out"), "0 / 23 OUT");
    assert.equal(await page.locator("#hoops i.done").count(), 0);
    assert.equal(await score(), 0);
  };
  const settle = async () => {
    for (let i = 0; i < 24; i++) await page.clock.fastForward(250);
  };
  if (!mobile) {
    await press(667, 294);
    await frames(7);
    console.log(
      "Head",
      await page.textContent("#popup"),
      await page.textContent("#out"),
    );
    assert.match(await page.textContent("#popup"), /HEADSHOT/);
    await settle();
    assert.equal(await page.textContent("#out"), "1 / 23 OUT");
    await screenshot("down");
    await restart();
    await press(281, 393);
    await frames(7);
    console.log(
      "Dock",
      await page.textContent("#popup"),
      await page.textContent("#out"),
    );
    assert.match(await page.textContent("#popup"), /OVERBOARD/);
    await frames(7);
    await screenshot("splash");
    await frames(10);
    for (const [x, count] of [
      [188, 1],
      [143, 2],
    ]) {
      await press(x, 498);
      await frames(8);
      assert.match(
        await page.textContent("#popup"),
        new RegExp("DUNK ×" + count),
      );
      assert.equal(await page.textContent("#out"), "1 / 23 OUT");
      await frames(12);
    }
    await settle();
    assert.equal(await page.textContent("#out"), "1 / 23 OUT");
    await screenshot("floating");
    await restart();
    await press(667, 356);
    await frames(7);
    await settle();
    assert.equal(await page.textContent("#out"), "0 / 23 OUT");
    await screenshot("recovered");
    const before = await score();
    await press(667, 356);
    await frames(7);
    assert.ok(
      (await score()) > before,
      "Recovered player must be hittable again",
    );
    await restart();
  }
  if (!mobile) {
    await page.mouse.move(543, 224);
    await page.mouse.down();
    await frames(4);
    await page.mouse.move(519, 198);
    await frames(1);
    await screenshot("arc");
    await page.mouse.up();
    await frames(16);
    assert.match(await page.textContent("#popup"), /SWISH/);
    assert.equal(await score(), 250);
    await screenshot("net");
    assert.equal(await page.locator("#hoops i.done").count(), 1);
    await restart();
  } else {
    await press(73, 248);
    await frames(16);
    assert.equal(
      await page.locator("#hoops i.done").count(),
      1,
      "Mobile rim tap",
    );
    await restart();
  }
  await press(width * 0.5, height * 0.09);
  await frames(6);
  assert.equal(await score(), 0);
  await page.keyboard.press("Escape");
  assert.equal(await page.getAttribute("#sound", "aria-pressed"), "false");
  const mode = await page.locator("#mode").boundingBox();
  await press(mode.x + mode.width / 2, mode.y + mode.height / 2);
  await frames(1);
  assert.equal(await page.textContent("#time"), "∞");
  await press(width / 2, height * 0.49);
  await frames(7);
  assert.ok((await score()) > 0);
  await page.clock.fastForward(61000);
  assert.equal(await page.locator("#veil").isVisible(), false);
  assert.deepEqual(errors, []);
  await page.close();
  console.log(mobile ? "touch passed" : "desktop passed");
}
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader", "--mute-audio"],
});
try {
  await run(browser, false);
  await run(browser, true);
} finally {
  await browser.close();
}

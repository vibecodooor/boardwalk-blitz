import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader", "--mute-audio"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    offline: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const get = gl.getUniformLocation,
      set = gl.uniform3f;
    const positions = new WeakSet();
    gl.getUniformLocation = function (program, name) {
      const u = get.call(this, program, name);
      if (u && name === "cameraPosition") positions.add(u);
      return u;
    };
    gl.uniform3f = function (key, x, y, z) {
      if (positions.has(key) && y > 0 && y < 3) window.eye = [x, y, z];
      return set.call(this, key, x, y, z);
    };
  });
  const now = new Date("2026-12-27T15:00:00Z");
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 20000));
  const frames = async (n) => {
    for (let i = 0; i < n; i++) await page.clock.fastForward(200);
  };
  await page.goto(pathToFileURL("dist/Boardwalk Blitz.html").href);
  for (let i = 0; i < 100 && (await page.locator("#loading").count()); i++) {
    await page.waitForTimeout(70);
    await frames(1);
  }
  const camera = () => page.evaluate(() => window.eye);
  const cdp = await page.context().newCDPSession(page);
  const touch = async (type, ...points) =>
    cdp.send("Input.dispatchTouchEvent", {
      type: "touch" + type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id: id + 1 })),
    });
  const first = await camera();
  await touch("Start", [69, 772]);
  await touch("Move", [69, 691]);
  await frames(6);
  const middle = await camera();
  await frames(6);
  const last = await camera();
  await touch("End");
  await frames(3);
  const stopped = await camera();
  await touch("Start", [144, 602]);
  await touch("Move", [144, 514]);
  await frames(4);
  const free = await camera();
  console.log(
    "Forward hold, release, floating stick",
    [first, middle, last, stopped, free].map((p) => p?.[2].toFixed(2)),
  );
  assert.ok(last[2] < middle[2] - 1, "Forward motion stopped during hold");
  assert.ok(
    free[2] < stopped[2] - 0.5,
    "A lower-left drag did not move the camera",
  );
  assert.equal(await page.textContent("#time"), "1:00");
  await touch("Start", [144, 514], [285, 340]);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [{ x: 285, y: 340, id: 2 }],
  });
  await frames(7);
  const firing = await camera();
  assert.ok(firing[2] < free[2] - 1, "Movement stopped on second touch");
  assert.notEqual(await page.textContent("#time"), "1:00");
  await touch("Cancel");
  await frames(4);
  const released = await camera();
  await frames(3);
  assert.ok(
    Math.abs((await camera())[2] - released[2]) < 0.05,
    "Touch remained stuck after cancel",
  );
  await page.screenshot({ path: "dist/walk-touch.png" });
  await touch("Start", [333, 434]);
  await touch("Move", [104, 435]);
  await touch("End");
  await frames(2);
  assert.ok(
    Math.abs((await camera())[0] - released[0]) > 1,
    "Look drag did not orbit the player",
  );
  assert.deepEqual(errors, []);
  console.log("Mobile walk, simultaneous throw, cancel and turn passed");
} finally {
  await browser.close();
}

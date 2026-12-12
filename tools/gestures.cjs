// Check an off-centre zoom through the circular seam, plus a pinch whose
// midpoint moves. Measure the displayed branch, not just the zoom value.
const { chromium } = require(process.env.PW_PATH || "playwright");
const assert = require("node:assert/strict");
const site = process.argv[2] || require("node:url").pathToFileURL(process.cwd() + "/index.html").href;

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(site + "#life?circle");
    await p.waitForSelector(".pin");
    await p.evaluate(() => document.fonts.ready);
    const sweeps = await p.evaluate(() => {
      const results = [];
      for (const start of [-1.5, 1.5, -0.3, 0.3]) {
        const dir = Math.sign(start);
        halt();
        cam = homeCamera();
        geometry();
        aim = pivot(w / 2, 1);
        applyZoom(Math.abs(start));
        render(true);
        // A pointer a little way along the rim, after almost half a turn.
        // As the circle shrinks the shortest direction to home changes.
        pan(-dir * (Math.abs(start) < 1 ? 0.49 : 0.44) * total);
        const [x, y] = point(focus + dir * 0.4 * radius);
        aim = pivot(x, y);
        const i = aim.i;
        let prev = point(pos(i)),
          jump = 0;
        for (let j = 149; j >= 0; j--) {
          applyZoom((j / 150) * Math.abs(start));
          geometry();
          const pt = point(pos(i));
          jump = Math.max(jump, Math.hypot(pt[0] - prev[0], pt[1] - prev[1]));
          prev = pt;
        }
        results.push({ start, jump, home: JSON.stringify(cam) === JSON.stringify(homeCamera()) });
      }
      halt();
      render(true);
      return results;
    });
    console.log("Zoom-out sweeps", sweeps);
    const slip = await p.evaluate(() => {
      aim = pivot(w / 2, 1);
      applyZoom(0.35);
      render(true);
      pan(-0.22 * total);
      const [x, y] = point(focus + 0.3 * radius);
      const i = pointerIndex(x, y);
      for (const delta of [0.1, 0.1, 0.1, 0.1, -0.1, -0.1, -0.1, -0.1]) zoom(delta, x, y, true);
      const [u, v] = point(pos(i));
      restore(homeCamera(), 0);
      return Math.hypot(x - u, y - v);
    });
    assert(slip < 1, "A reversed pinch should restore the original orientation");
    await p.locator("#treeView").click();
    const centre = await p.evaluate(() => coord(h / 2 - oy));
    await p.locator("#more").click();
    await p.waitForFunction(() => !flight);
    const drift = await p.evaluate((i) => point(pos(i))[1] - h / 2, centre);
    assert(Math.abs(drift) < 1, "The first + press should keep the central branch in place");
    await p.locator("#whole").click();
    await p.waitForFunction(() => !flight);
    const cdp = await p.context().newCDPSession(p);
    const send = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    const translations = [];
    for (const ring of [false, true]) {
      const origin = await p.evaluate((ring) => {
        layout(ring);
        const i = ring ? names.insects.mid : coord(h / 2 - oy);
        restore({ i, a: ring ? -Math.PI / 2 : 0.5, z: 4 }, 0);
        const [x, y] = point(pos(i));
        return { x: x + plotLeft, y: y + plotTop, i };
      }, ring);
      // A level two-finger slide followed by spreading while still moving.
      const contacts = (shift, span) =>
        [-1, 1].map((sign, j) => ({
          id: j + 1,
          x: origin.x + (ring ? shift : sign * span),
          y: origin.y + (ring ? sign * span : shift),
        }));
      const measure = async () =>
        p.evaluate(async ({ i, x, y }) => {
          // Chromium can deliver the last touchmove on the next frame.
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          const [u, v] = point(pos(i));
          return { shift: circle ? u + plotLeft - x : v + plotTop - y, z: cam.z };
        }, origin);
      await send("touchStart", contacts(0, 36));
      for (let j = 1; j <= 6; j++) await send("touchMove", contacts(j * 10, 36));
      const slide = await measure();
      for (let j = 1; j <= 6; j++) await send("touchMove", contacts(60 + j * 8, 36 + 6 * j));
      await send("touchEnd", []);
      const pinch = await measure();
      translations.push({ ring, slide, pinch });
    }
    console.log("Two-finger gestures", translations);
    assert.deepEqual(errors, []);
    for (const { jump, home } of sweeps) {
      assert(jump < 35, "An off-centre zoom should not jump across the circle");
      assert(home);
    }
    for (const { slide, pinch } of translations) {
      assert(Math.abs(slide.shift - 60) < 2);
      assert(Math.abs(slide.z - 4) < 0.01);
      assert(Math.abs(pinch.shift - 108) < 2);
      assert(Math.abs(pinch.z - 5) < 0.01);
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

// Repeatable frame-by-frame trackpad input over two named portraits.
// Native wheel and touchscreen input are tested in poster-gestures.cjs.
const { chromium } = require(process.env.PW_PATH || "playwright");
const assert = require("node:assert/strict");
const site = process.argv[2] || require("node:url").pathToFileURL(process.cwd() + "/index.html").href;
const steps = 150;
async function measure(browser, id, delta) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "no-preference",
  });
  const errors = [];
  let packets = 0,
    sheets = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (request) => {
    const url = request.url();
    if (url.includes("/plates/")) packets++;
    if (/\/(previews|mosaics|groupsheets)\//.test(url)) sheets++;
  });
  await page.goto(site);
  await page.waitForSelector(".pin[data-id='" + id + "']");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => !flight && [...active.values()].every((item) => item.loaded));
  const result = await page.evaluate(
    async ({ id, delta, steps }) => {
      const target = names[id],
        pin = active.get(target).el;
      const centre = () => {
        const rect = pin.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      };
      const home = centre(),
        x = Math.round(home.x),
        y = Math.round(home.y);
      const address = () =>
        [...active.keys()]
          .map((n) => n.id)
          .sort()
          .join("/");
      const initial = address();
      const tick = () => new Promise(requestAnimationFrame);
      // In order, sample count, median, 95th percentile and maximum.
      const stats = (values) => {
        const sorted = values.slice().sort((a, b) => a - b);
        return [
          sorted.length,
          sorted[Math.floor(sorted.length / 2)],
          sorted[Math.floor(sorted.length * 0.95)],
          sorted.at(-1),
        ].map((value) => +value.toFixed(4));
      };
      async function sweep(direction) {
        const costs = [],
          gaps = [],
          errors = [],
          increments = [];
        const original = render;
        let lost = 0,
          empty = 0;
        render = function (...args) {
          const t = performance.now();
          original(...args);
          costs.push(performance.now() - t);
        };
        let last = await tick(),
          prev = cam.z;
        try {
          for (let i = 0; i < steps; i++) {
            const hit = document.elementFromPoint(x, y);
            (hit || plot).dispatchEvent(
              new WheelEvent("wheel", {
                deltaY: -direction * delta,
                clientX: x,
                clientY: y,
                bubbles: true,
                cancelable: true,
              }),
            );
            const now = await tick();
            gaps.push(now - last);
            last = now;
            increments.push(direction * (cam.z - prev));
            prev = cam.z;
            if (!active.size) empty++;
            if (active.get(target)?.el !== pin || pin.closest("[inert]") || hit?.closest(".pin") !== pin)
              lost++;
            // Chrome sends integer wheel coordinates. The centre of the
            // photo may be fractional, so magnify its original offset too.
            const p = centre(),
              scale = 2 ** cam.z;
            errors.push(Math.hypot(p.x - x - (home.x - x) * scale, p.y - y - (home.y - y) * scale));
          }
          while (flight) await tick();
        } finally {
          render = original;
        }
        return {
          z: cam.z,
          stalled: increments.filter((n) => n <= 0).length,
          lost,
          empty,
          step: stats(increments),
          drift: stats(errors),
          frame: stats(gaps),
          render: stats(costs),
        };
      }
      const inward = await sweep(1),
        outward = await sweep(-1);
      const end = centre();
      return {
        inward,
        outward,
        restored: address() === initial && Math.hypot(end.x - home.x, end.y - home.y) < 1,
      };
    },
    { id, delta, steps },
  );
  console.log(id, { delta, ...result, packets, sheets });
  assert.deepEqual(errors, []);
  assert.equal(packets, 0, "Zoom requested a full portrait packet");
  for (const sweep of [result.inward, result.outward]) {
    assert.equal(sweep.stalled, 0, "Magnification stopped or reversed while input continued");
    assert.equal(sweep.lost, 0, "The focal portrait was lost or replaced");
    assert.equal(sweep.empty, 0);
    assert(sweep.step[3] < 0.07, "A single frame skipped more than 5% of the scale");
    assert(sweep.drift[3] < 1, "The portrait drifted by a pixel or more");
  }
  assert(Math.abs(result.inward.z - steps * delta * 0.0032) < 0.001, "The wheel lost input");
  assert(Math.abs(result.outward.z) < 1e-6 && result.restored, "The return journey changed the poster");
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await measure(browser, "alcedo-atthis", 4);
    await measure(browser, "ornithorhynchus-anatinus", 4.5);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

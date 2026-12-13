// Sample the screen position of an actual portrait while wheel input is
// arriving. Two different lineages exercise both the centre and an edge.
const { chromium } = require(process.env.PW_PATH || "playwright");
const assert = require("node:assert/strict");
const url = process.argv[2] || require("node:url").pathToFileURL(process.cwd() + "/index.html").href;
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    for (const id of ["danaus-plexippus", "alcedo-atthis"]) {
      const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
      const errors = [];
      let packets = 0,
        sheets = 0;
      p.on("request", (r) => {
        const u = r.url();
        if (u.includes("/plates/")) packets++;
        if (/\/(previews|mosaics|groupsheets)\//.test(u)) sheets++;
      });
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(url);
      await p.waitForSelector(".pin[data-id='" + id + "']");
      await p.evaluate(() => document.fonts.ready);
      await p.waitForFunction(() => [...active.values()].every((item) => item.loaded));
      await p.waitForTimeout(180);
      const result = await p.evaluate(async (id) => {
        const node = names[id],
          pin = active.get(node).el,
          box = pin.getBoundingClientRect(),
          x = box.left + box.width / 2,
          y = box.top + box.height / 2;
        const renders = [],
          gaps = [],
          positions = [],
          speed = [],
          dist = [],
          old = render;
        let empty = 0,
          lost = 0;
        render = function (...args) {
          const s = performance.now();
          old(...args);
          renders.push(performance.now() - s);
        };
        function wheel(d) {
          (document.elementFromPoint(x, y) || plot).dispatchEvent(
            new WheelEvent("wheel", { deltaY: d, clientX: x, clientY: y, bubbles: true, cancelable: true }),
          );
        }
        let last = await new Promise(requestAnimationFrame);
        for (let t = 0; t < 150; t++) {
          wheel(-18);
          const ts = await new Promise(requestAnimationFrame);
          positions.push(cam.z);
          gaps.push(ts - last);
          last = ts;
          if (!active.size) empty++;
          if (active.get(node)?.el !== pin || pin.closest("[inert]")) lost++;
          // Compare against the original pointer, so slow drift is detected too.
          const rect = pin.getBoundingClientRect();
          dist.push(Math.abs(rect.top + rect.height / 2 - y));
          if (t > 0) speed.push(positions[t] - positions[t - 1]);
        }
        const endInput = cam.z;
        while (flight) await new Promise(requestAnimationFrame);
        render = old;
        // Sample count, median, 95th percentile and maximum.
        const stats = (arr) => {
          const a = arr.slice().sort((a, b) => a - b);
          return [a.length, a[Math.floor(a.length * 0.5)], a[Math.floor(a.length * 0.95)], a.at(-1)].map(
            (x) => +x?.toFixed(3) || 0,
          );
        };
        return {
          scale: [endInput, cam.z],
          stalled: speed.filter((x) => x < 1e-5).length,
          empty,
          lost,
          step: stats(speed),
          drift: stats(dist),
          frame: stats(gaps),
          cpu: stats(renders),
        };
      }, id);
      console.log(id, { ...result, packets, sheets });
      assert.deepEqual(errors, []);
      if (!process.env.BASELINE) {
        assert.equal(result.stalled, 0);
        assert.equal(result.empty, 0);
        assert.equal(result.lost, 0);
        assert.equal(packets, 0);
        assert(Math.abs(result.scale[1] - 12.42) < 0.002);
        assert(result.step[3] < 0.21);
        assert(result.drift[3] < 1);
        await p.waitForFunction(() => [...active.values()].every((item) => item.loaded));
        // Reverse while the spring is still moving.
        await p.evaluate(async () => {
          zoom(-0.55);
          zoom(-0.55);
          await new Promise(requestAnimationFrame);
          zoom(0.26);
          zoom(-30);
        });
        await p.waitForFunction(() => !flight);
        assert(await p.evaluate((id) => cam.z === 0 && active.has(names[id]) && active.size > 3, id));
      }
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

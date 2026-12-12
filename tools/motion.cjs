// Sample the animation clock and projected positions while a steady stream of wheel input is in progress.
const { chromium } = require(process.env.PW_PATH || "playwright");
const assert = require("node:assert/strict");
const url = process.argv[2] || require("node:url").pathToFileURL(process.cwd() + "/index.html").href;
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    for (const shape of ["circle", "tree"]) {
      const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
      const errors = [];
      let packets = 0,
        sheets = 0;
      p.on("request", (r) => {
        let u = r.url();
        if (u.includes("/plates/")) packets++;
        if (/\/(previews|mosaics|groupsheets)\//.test(u)) sheets++;
      });
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.log(e.message);
      });
      await p.goto(url + "#life?" + shape);
      await p.waitForSelector(".pin");
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(350);
      const result = await p.evaluate(async () => {
        const node = circle ? names.insects : names.arthropods,
          box = active.get(node).el.getBoundingClientRect(),
          x = box.left + box.width / 2,
          y = box.top + box.height / 2;
        let renders = [],
          gaps = [],
          positions = [],
          speed = [],
          dist = [],
          old = render,
          over = 0;
        render = function (...args) {
          let s = performance.now();
          old(...args);
          renders.push(performance.now() - s);
        };
        function wheel(d) {
          (document.elementFromPoint(x, y) || plot).dispatchEvent(
            new WheelEvent("wheel", { deltaY: d, clientX: x, clientY: y, bubbles: true, cancelable: true }),
          );
        }
        let last = await new Promise(requestAnimationFrame),
          prev = null;
        for (let t = 0; t < 150; t++) {
          wheel(-18);
          let ts = await new Promise(requestAnimationFrame);
          positions.push(cam.z);
          gaps.push(ts - last);
          last = ts;
          const pt = point(pos(node.mid));
          if (prev) dist.push(Math.hypot(pt[0] - prev[0], pt[1] - prev[1]));
          prev = pt;
          if (t > 0) speed.push(positions[t] - positions[t - 1]);
          if (!active.size) over++;
        }
        let endInput = cam.z;
        while (flight) await new Promise(requestAnimationFrame);
        // Each series reports sample count, median, 95th percentile and maximum.
        const stats = (arr) => {
          let a = arr.slice().sort((a, b) => a - b);
          return [a.length, a[Math.floor(a.length * 0.5)], a[Math.floor(a.length * 0.95)], a.at(-1)].map(
            (x) => +x?.toFixed(3) || 0,
          );
        };
        return {
          scale: [endInput, cam.z],
          stalled: speed.filter((x) => x < 1e-5).length,
          empty: over,
          step: stats(speed),
          jump: stats(dist),
          frame: stats(gaps),
          cpu: stats(renders),
          first: positions.filter((_, i) => i % 15 === 0).map((v) => v.toFixed(2)),
        };
      });
      console.log(shape, { ...result, packets, sheets });
      assert.deepEqual(errors, []);
      if (!process.env.BASELINE) {
        assert.equal(result.stalled, 0);
        assert.equal(result.empty, 0);
        assert.equal(packets, 0);
        assert(Math.abs(result.scale[1] - 12.42) < 0.002);
        assert(result.step[3] < 0.21);
        assert(result.jump[3] < 35);
        await p.waitForFunction(() => [...active.values()].every((item) => item.loaded));
        // Reverse while the spring is moving and check the exact overview.
        await p.evaluate(() => {
          zoom(-0.55);
          zoom(-0.55);
          zoom(0.26);
          zoom(-30);
        });
        await p.waitForFunction(() => !flight);
        assert(await p.evaluate(() => cam.z === 0 && active.size > 3));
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

// Structural checks across the entire collection, followed by round trips
// through the seven main charts in a real browser.
const { chromium } = require(process.env.PW_PATH || "playwright");
const assert = require("node:assert/strict");
const url = process.argv[2] || require("node:url").pathToFileURL(process.cwd() + "/index.html").href;
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(url);
    await page.waitForSelector(".pin");
    await page.evaluate(() => document.fonts.ready);
    const stats = await page.evaluate(() => {
      const issues = {};
      let drawings = 0,
        edges = 0,
        captions = 0;
      function check(scene) {
        drawings++;
        const all = [...scene.points.values()];
        const fail = (tag, p, q) => {
          const bucket = (issues[tag] ??= { count: 0, examples: [] });
          bucket.count++;
          if (bucket.examples.length < 6)
            bucket.examples.push([scene.root.id, scene.narrow, p.n.id, q?.n.id]);
        };
        for (const p of all) {
          if (p.n !== scene.root) {
            let parent = p.n.up;
            while (parent && !scene.points.has(parent)) parent = parent.up;
            if (!parent || p.parent?.n !== parent || !p.parent.kids.includes(p)) fail("misplaced", p);
            edges++;
          } else if (p.parent) fail("root has parent", p);
          if (!(p.r > 0 && p.x >= p.r && p.x + p.r <= scene.width && p.y >= p.r && p.y + p.r <= scene.height))
            fail("off page", p);
          if (p.kids.length > 2) {
            const base = p.kids.map((k) => k.n).reduce(shared);
            for (let i = 1; i < p.kids.length; i++)
              for (let j = 0; j < i; j++)
                if (shared(p.kids[i].n, p.kids[j].n) !== base) fail("hidden fork", p, p.kids[i]);
          }
          for (const q of all) {
            if (p === q) continue;
            if (Math.hypot(q.x - p.x, q.y - p.y) < p.r + q.r - 0.1) fail("overlap", p, q);
            if (q.parent && q.parent !== p && lineDistance(p, q, q.parent) < p.r - 0.1)
              fail("cut by line", p, q);
            if (p.parent && q.parent && crosses(p, p.parent, q, q.parent)) fail("crossing", p, q);
          }
        }
      }
      const groups = taxa.filter((n) => !n.leaf);
      for (const narrow of [false, true]) {
        for (const g of groups) check(makeChart(g, narrow));
      }
      check(makeChart(life, false, null, null, true));
      for (const draw of [
        lifeChart,
        shortChart,
        pocketChart,
        mammalChart,
        pocketMammals,
        animalsChart,
        plantsChart,
        birdsChart,
        insectsChart,
        frogsChart,
      ]) {
        for (const [id, , , , label] of draw) {
          if (!label) continue;
          captions++;
          if (!names[id].key.includes(flat(label.replaceAll("-\n", "-").replaceAll("\n", " "))))
            throw Error("Missing index entry " + id);
        }
      }
      return {
        species: new Set(tips.map((n) => n.sci)).size,
        groups: groups.length,
        drawings,
        edges,
        captions,
        issues,
      };
    });
    console.dir(stats, { depth: 6 });
    assert.equal(stats.species, 56409);
    assert.equal(stats.groups, 12003);
    assert.deepEqual(stats.issues, {});
    for (const id of ["life", "mammals", "animals", "green", "insects", "birds", "frogs"]) {
      const out = await page.evaluate((id) => {
        travel(names[id], true);
        const check = (ok, msg) => {
          if (!ok) throw Error(id + ": " + msg);
        };
        check(chart.root === names[id], "wrong root");
        if (id === "mammals") {
          check(!chart.points.has(names.synapsids), "ancestor shown among descendants");
          check(chart.points.has(names.primates) && chart.points.has(names.rodents), "missing group");
        }
        if (id === "frogs") {
          const n = names["craugastor-xucanebi"];
          check(chart.points.get(n)?.parent.n === n.up, "missing parent genus");
        }
        for (const p of chart.points.values()) {
          if (!p.parent) continue;
          let up = p.n.up;
          while (up && !chart.points.has(up)) up = up.up;
          check(up === p.parent.n, p.n.id + " detached from nearest visible ancestor");
          if (p.parent.reveal !== undefined && p.reveal !== undefined)
            check(p.reveal >= p.parent.reveal || p.stem, p.n.id + " revealed first");
          if (p.kids.length > 2) {
            const base = p.kids.map((k) => k.n).reduce(shared);
            for (let i = 1; i < p.kids.length; i++)
              for (let j = 0; j < i; j++)
                check(shared(p.kids[i].n, p.kids[j].n) === base, "hidden fork under " + p.n.id);
          }
        }
        const first = [...active.values()].find((p) => p.n.leaf && p.alpha === 1);
        const origin = anchor(cam, first.x, first.y),
          stamps = [];
        const entered = active.size;
        let worst = 0;
        const steps = 56;
        for (let i = 0; i <= 2 * steps; i++) {
          const level = Math.min(i, 2 * steps - i);
          cam = anchored((level * limit) / steps, origin);
          render();
          const t = active.get(first.n);
          check(t?.el === first.el, "replaced portrait");
          worst = Math.max(worst, Math.hypot(t.x - origin.sx, t.y - origin.sy));
          const stamp = [...active.values()]
            .map((p) => p.n.id + ":" + p.alpha.toFixed(4))
            .sort()
            .join("|");
          if (i <= steps) stamps.push(stamp);
          else check(stamp === stamps[level], "changed on reversal " + level);
        }
        check(worst < 0.01, "focal point moved " + worst);
        // Measure all captions at once, including those away from the
        // centre of the screen. Keep the physical scale of the real view.
        const viewport = [w, h];
        w = 8300;
        h = 4800;
        try {
          for (const z of [0, 0.9, 1.15, 1.3, 1.45, 1.62, 1.8, 1.9, 2.05, limit]) {
            cam = { ...homeCamera(), z };
            render();
            const circles = [],
              tags = [];
            for (const [n, p] of active) {
              if (p.alpha < 0.6) continue;
              const br = p.el.getBoundingClientRect();
              circles.push({ n, x: p.x, y: p.y + plotTop, r: br.width / 2 });
              if (n.leaf) {
                const rec = p.cap.getBoundingClientRect();
                tags.push({ n, x: rec.left, a: rec.right, y: rec.top, b: rec.bottom });
              }
            }
            for (const [i, t] of tags.entries()) {
              for (const q of circles)
                if (t.n !== q.n)
                  check(distanceToPoint(q, t) >= q.r - 1, t.n.id + " overlaps " + q.n.id + " at " + z);
              for (const b of tags.slice(i + 1))
                check(!overlap(t, b, -1), t.n.id + " meets " + b.n.id + " at " + z);
            }
          }
        } finally {
          [w, h] = viewport;
          cam = homeCamera();
          render();
        }
        return { id, entered, total: chart.points.size, frames: 2 * steps + 1 };
      }, id);
      console.log(out);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

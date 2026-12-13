// Exercise the collection through the controls a reader uses, including
// zoom, the miniature overview, deep links, keyboard and a small screen.
const { chromium } = require(process.env.PW_PATH || "playwright");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const site = process.argv[2] || pathToFileURL(process.cwd() + "/index.html").href;
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(12000);
    const read = (fn) => page.evaluate(fn);
    const click = (selector) => page.locator(selector).first().click();
    const link = async (id, root) => {
      await page.goto(site + "#collection/" + id);
      await page.waitForFunction((id) => fieldRoot()?.id === id && fieldPins.size > 0, root);
    };
    const snapshot = () =>
      read(() => [
        fieldRoot().id,
        cam.z,
        ...[...fieldPins.values()]
          .filter((p) => p.n.leaf)
          .map((p) => p.n.id)
          .sort(),
      ]);
    await page.goto(site);
    await page.waitForSelector(".pin");
    await read(() => document.fonts.ready);
    assert.equal(await page.locator("#trail").innerText(), "");
    for (const id of ["life", "mammals", "frogs"]) {
      if (id !== "life") {
        await page.goto(site + "#" + id);
        await page.waitForFunction((g) => scope.id === g, id);
      }
      for (let i = 0; i < 3; i++) await click("#more");
      const start = await snapshot();
      assert.equal(start[0], id);
      assert.equal(start[1], 3);
      assert(start.length > 45);
      assert(await page.locator("#indexMap").isVisible());
      const box = await page.locator("#indexMap").boundingBox();
      const move = (u, v) => page.mouse.move(box.x + u * box.width, box.y + v * box.height);
      await move(0.45, 0.45);
      await page.mouse.down();
      await move(0.01, 0.02);
      await page.mouse.up();
      const first = await snapshot();
      assert.notDeepEqual(start, first);
      assert(first.length > 4);
      await move(0.99, 0.98);
      await page.mouse.down();
      await page.mouse.up();
      const last = await snapshot();
      assert.notDeepEqual(last, first);
      assert(last.length > 4);
      const xBefore = await read(() => cam.x);
      await page.keyboard.press("ArrowLeft");
      const moved = await snapshot();
      assert((await read(() => cam.x)) < xBefore, "Left arrow should move the camera");
      const pin = await read(
        () =>
          [...fieldPins.values()].find(
            (p) => p.n.leaf && p.x > 80 && p.y > 80 && p.x < w - 80 && p.y < h - 80,
          ).n.id,
      );
      const target = page.locator('#specimens [data-id="' + pin + '"]');
      await target.hover();
      assert.equal(await read(() => hovered?.id), pin);
      assert((await page.locator("#trail .rung").count()) >= 2);
      await target.click();
      assert.equal(await read(() => selection?.id), pin);
      await page.keyboard.press("Escape");
      assert.deepEqual(await snapshot(), moved);
      await click("#whole");
      await click("#back");
      assert.deepEqual(await snapshot(), moved);
      for (let i = 0; i < 3; i++) await click("#less");
      assert(
        await read(
          () => cam.z === 0 && !fieldView && !fieldPins.size && $("collection").hidden && !$("pins").inert,
        ),
      );
      console.log(id, "at 8x", start.length - 2, "visible. Map, arrows, hover, notes and return passed.");
    }
    await link("frogs/craugastor-xucanebi", "frogs");
    await page.waitForFunction(() => fieldPins.has(names["craugastor-xucanebi"]));
    for (const [width, height] of [
      [390, 844],
      [320, 564],
      [844, 390],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction((width) => w === width && h === plot.clientHeight, width);
      const status = await read(() => {
        const p = fieldPins.get(names["craugastor-xucanebi"]);
        return {
          width: w,
          overflow: document.body.scrollWidth - w,
          hit: p && document.elementFromPoint(plotLeft + p.x, plotTop + p.y) === p.el,
          visible: ["indexMap", "more", "less", "whole", "back"].every((id) => {
            const r = $(id).getBoundingClientRect();
            return r.width > 0 && r.x >= 0 && r.right <= w && r.bottom <= innerHeight;
          }),
        };
      });
      console.log(status);
      assert(status.overflow === 0 && status.hit && status.visible);
    }
    await page.goto(site + "#craugastor-xucanebi");
    await click('#notes [data-do^="collection/"]');
    await page.waitForFunction(() => fieldPins.has(names["craugastor-xucanebi"]));
    assert(await read(() => fieldView.subject.id === "craugastor-xucanebi"));
    await click("#back");
    assert.equal(await read(() => selection?.id), "craugastor-xucanebi");
    await page.keyboard.press("Escape");
    await click("#guide");
    await click('[data-do="collection/mammals"]');
    assert(await read(() => scope === names.mammals && fieldRoot() === scope && cam.z > 3));
    // Check the edges of unequal columns and short final rows. Do this
    // offline to avoid fetching many sheets as the probe traverses them.
    if (site.startsWith("file:")) {
      let checks = 0;
      for (const [width, height] of [
        [1440, 900],
        [390, 844],
        [320, 564],
        [844, 390],
      ]) {
        await page.setViewportSize({ width, height });
        await page.waitForFunction((width) => w === width && h === plot.clientHeight, width);
        checks += await read(() => {
          let tested = 0;
          for (const id of ["life", "frogs", "mammals", "green", "bacteria", "insects"]) {
            travel(names[id], true);
            zoom(limit);
            const { map, start, middle, pitch } = fieldView;
            for (const x of [0, 0.3, 0.6, 1])
              for (const y of [0, 0.5, 1]) {
                cam = bound({
                  x: start.x + (x * map.width - middle.x) * pitch,
                  y: start.y + (y * map.height - middle.y) * pitch,
                  z: limit,
                });
                render();
                if (![...fieldPins.values()].some((p) => p.n.leaf))
                  throw Error("Empty viewport in " + id + " at " + x + "," + y);
                tested++;
              }
          }
          return tested;
        });
      }
      console.log("Checked", checks, "views at maximum magnification.");
    }
    assert.deepEqual(errors, []);
    console.log("Species links, related portraits and gallery shortcuts passed.");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

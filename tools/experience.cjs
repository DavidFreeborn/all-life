// Exercise user gestures and compare source and rendered identities.
const pw = require(process.env.PW_PATH || "playwright"),
  assert = require("node:assert/strict");
const base = process.argv[2] || require("node:url").pathToFileURL(process.cwd() + "/index.html").href;
(async () => {
  const engine = process.env.ENGINE || "chromium";
  const browser = await pw[engine].launch(
    process.env.EXE
      ? { executablePath: process.env.EXE }
      : engine === "chromium"
        ? { channel: "chrome" }
        : {},
  );
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.setDefaultTimeout(8500);
    await p.goto(base);
    await p.waitForSelector(".pin");
    await p.evaluate(() => document.fonts.ready);
    const report = await p.evaluate(() => [
      tips.length,
      taxa.length,
      extinct.length,
      active.size,
      new Set(tips.map((n) => n.sci)).size,
    ]);
    console.log(engine, report);
    assert(report[0] === report[4] && report[0] > 45500);
    const click = (s) => p.locator(s).first().click();
    const wait = () => p.waitForFunction(() => !flight);
    const snap = () => p.evaluate(() => JSON.stringify(cam));
    const testImage = () =>
      p.waitForFunction(() => {
        const i = document.querySelector("#notes img");
        return i && i.naturalWidth > 0;
      });
    const close = () => p.keyboard.press("Escape");
    assert(await p.locator("#notes").isHidden());
    const before = await snap();
    await click(".caption[data-id=insects]");
    assert(await p.locator("#notes").isVisible());
    assert.equal(await snap(), before);
    await click("#notes button.primary");
    await wait();
    assert(await p.evaluate(() => cam.z > 1 && active.size > 2));
    let current = await snap();
    await click("#browse");
    await p.locator("#query").fill("butterfly");
    await p.waitForSelector("#results .entry");
    await close();
    assert.equal(await snap(), current);
    await click("#back");
    await wait();
    assert.equal(await snap(), before);
    await click("#whole");
    await wait();
    await click(".pin[data-id=insects]");
    await wait();
    assert(await p.evaluate(() => scope === names.insects && notes.hidden && cam.z > 1));
    await click("#back");
    await wait();
    assert.equal(await snap(), before);
    await click("#find");
    await p.locator("#query").fill("Human");
    await p.keyboard.press("Enter");
    await wait();
    await testImage();
    assert.equal(await p.evaluate(() => selection.id), "homo-sapiens");
    await close();
    await click("#whole");
    await wait();
    await click("#browse");
    await p.locator("#filter").selectOption("living");
    assert.match(await p.locator("#count").textContent(), /^56,344 /);
    await p.locator("#filter").selectOption("extinct");
    assert.match(await p.locator("#count").textContent(), /^65 /);
    await click("#results .tile");
    await wait();
    assert(await p.evaluate(() => selection.extinct));
    await close();
    await click("#compareBtn");
    await click('[data-do^="duo/"]');
    assert.equal(await p.locator(".meet h2").textContent(), "Coelurosauria");
    await click("[data-do=trace]");
    assert((await p.locator(".rank-route button").count()) > 15);
    await click('[data-do^="both/"]');
    await wait();
    assert.equal(await p.locator(".pin.traced").count(), 2);
    await click("[data-do=clear]");
    const id = await p.evaluate(() => tips.find((n) => n.field > 2000 && n.im).id);
    const sci = await p.evaluate((id) => names[id].sci, id);
    await click("#find");
    await p.fill("#query", sci);
    await p.keyboard.press("Enter");
    await wait();
    await testImage();
    assert.equal(await p.evaluate(() => selection.id), id);
    await click("#notes .hero");
    await p.waitForSelector("#large img");
    assert(await p.locator("figcaption").isVisible());
    await p.waitForSelector("figcaption a");
    assert.equal(await p.locator("figcaption a").count(), 2);
    assert.equal(await p.locator("figcaption [href*=creativecommons]").count(), 1);
    await close();
    await click("#notes button.primary");
    await p.fill("#query", "Alcedo atthis");
    await p.keyboard.press("Enter");
    await p.waitForSelector(".meet");
    await close();
    await click("#whole");
    await wait();
    await click("#guide");
    await click("[data-do=methods]");
    assert.match(await p.locator("#num").textContent(), /56,409/);
    await close();
    await click("#treeView");
    await wait();
    assert.equal(await p.evaluate(() => circle), false);
    const r = await p.locator(".pin[data-id=mammals]").boundingBox();
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await p.mouse.wheel(0, -150);
    await p.waitForTimeout(400);
    const a = await p.evaluate(() => cam.z);
    await p.mouse.wheel(0, -150);
    await p.waitForTimeout(400);
    const b = await p.evaluate(() => cam.z);
    console.log("Scale", a, b);
    assert(a > 0 && b > a);
    await p.mouse.wheel(0, 150);
    await p.waitForTimeout(400);
    assert(await p.evaluate((z) => cam.z < z, b));
    await p.keyboard.press("Home");
    await wait();
    for (let [width, height] of [
      [1440, 900],
      [1280, 720],
      [1024, 768],
      [820, 1180],
      [390, 844],
      [320, 564],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height });
      for (let mode of ["tree", "ring"]) {
        await click("#" + mode + "View");
        await wait();
        await p.waitForTimeout(70);
        const checks = await p.evaluate(() => {
          const rects = [],
            bad = [];
          for (const pin of document.querySelectorAll(".pin")) {
            if (pin.closest("[inert]")) continue;
            for (const el of [pin, pin.parentNode.querySelector(".caption")]) {
              const r = el.getBoundingClientRect();
              if (
                r.x < -0.5 ||
                r.right > innerWidth + 0.5 ||
                r.y < plot.offsetTop - 1 ||
                r.bottom > plot.offsetTop + h + 1
              )
                bad.push("clipped " + pin.dataset.id);
              for (const [s, id] of rects)
                if (
                  id !== pin.dataset.id &&
                  r.x < s.right &&
                  r.right > s.left &&
                  r.y < s.bottom &&
                  r.bottom > s.top
                )
                  bad.push("overlap " + pin.dataset.id + "/" + id);
              rects.push([r, pin.dataset.id]);
            }
          }
          for (const n of landmarks) if (!active.has(n)) bad.push("missing " + n.id);
          return [document.body.scrollWidth, document.body.scrollHeight, active.size, bad];
        });
        console.log(width, mode, ...checks);
        assert.deepEqual(checks[3], []);
        assert(checks[2] >= 4);
        assert(checks[0] <= width && checks[1] <= height);
      }
    }
    assert.deepEqual(errors, []);
    console.log("Passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

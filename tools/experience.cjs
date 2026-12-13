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
    assert.equal(new URL(p.url()).hash, "#notes/insects?tree");
    assert.equal(await p.locator("#notes .copy").getAttribute("data-do"), "share/notes/insects");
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
    // Archaea includes Eukaryota. The row's own examples should open
    // the much smaller portion of the tree that the visitor pointed to.
    await click("#whole");
    await wait();
    await click(".pin[data-id=archaea]");
    await wait();
    assert(await p.evaluate(() => cam.z > 1 && navigationWindow?.size === 8 && scope === names.archaea));
    const section = new URL(p.url()).hash;
    assert.match(section, /^#archaea\?tree&from=/);
    await p.reload();
    await p.waitForFunction(() => typeof navigationWindow !== "undefined" && navigationWindow?.size === 8);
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
    assert.equal(await p.locator("#ringView, #treeView").count(), 0);
    assert(report[3] >= 60);
    const r = await p.locator('.pin[data-id="homo-sapiens"]').boundingBox();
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
      for (let mode of ["tree", "circle"]) {
        await p.goto(base + "#life?" + mode);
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
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.goto(base + "#life?tree");
    await p.waitForFunction(() => !flight && w === 1280 && cam.z === 0);
    const mammal = p.locator(".caption[data-id=synapsids]");
    await mammal.focus();
    await p.keyboard.press("Enter");
    assert(await p.locator("#notes:focus").count());
    // WebKit can deliver the previous fragment event after the key press.
    // The newer selection must keep the chart and the focused notes intact.
    assert(
      await p.evaluate(() => {
        window.dispatchEvent(new HashChangeEvent("hashchange", { newURL: here() + "#life?tree" }));
        return cam.z === 0 && selection === names.synapsids && document.activeElement === notes;
      }),
    );
    await p.keyboard.press("Tab");
    assert(await p.locator("#notes .copy:focus").count());
    await close();
    assert(await mammal.evaluate((el) => document.activeElement === el));
    await p.goto(base + "#notes/dogsplus?tree");
    await p.waitForSelector("#notes h2");
    assert.equal(await p.locator("#notes h2").textContent(), "Caniformia");
    assert.equal(await p.locator("#notes .naming small").textContent(), "Dog-like carnivorans");
    const positions = () => p.evaluate(() => [...active.values()].map((p) => p.el.getBoundingClientRect().x));
    const pins = await positions();
    const clear = await p.evaluate(() => {
      const box = notes.getBoundingClientRect();
      return [...active.values()]
        .filter((p) => p.n.leaf)
        .every((p) => p.el.getBoundingClientRect().left >= box.right);
    });
    assert(pins.length > 1 && clear);
    await close();
    assert.deepEqual(await positions(), pins);
    await p.goto(base + "#notes/insects?tree");
    await p.waitForSelector("#notes .copy");
    assert.equal(await p.locator("#notes h2").innerText(), "Insecta");
    await click("#browse");
    await p.selectOption("#filter", "living");
    await p.locator("#query").fill("butterfly");
    await click("[data-do=after]");
    const gallery = p.url();
    assert.equal(new URL(gallery).hash, "#list/insects/12/living?tree&q=butterfly");
    const results = () => p.locator("#results .entry b").allTextContents();
    const pageTwo = await results();
    assert.equal(pageTwo.length, 12);
    await p.reload();
    await p.waitForSelector("#results .entry");
    assert.deepEqual(await results(), pageTwo);
    assert.equal(await p.locator("#filter").inputValue(), "living");
    assert.equal(await p.locator("#pageNum").inputValue(), "2");
    await click("#results .entry");
    await click("#back");
    assert.equal(p.url(), gallery);
    assert.deepEqual(await results(), pageTwo);
    await close();
    assert(!p.url().includes("#list/"));
    await p.goto(base + "#list/life/24/1");
    await p.waitForSelector("#pageNum");
    assert.equal(await p.locator("#filter").inputValue(), "extinct");
    assert.equal(await p.locator("#pageNum").inputValue(), "2");
    await p.goto(base + "#compare/tyrannosaurus-rex/alcedo-atthis");
    await click('[data-do^="both/"]');
    const traced = () => p.locator(".pin.traced").evaluateAll((es) => es.map((e) => e.dataset.id).sort());
    const pair = ["alcedo-atthis", "tyrannosaurus-rex"];
    assert.deepEqual(await traced(), pair);
    await click("#whole");
    await click("#back");
    assert.deepEqual(await traced(), pair);
    await click("#whole");
    await click("#find");
    await p.fill("#query", "Craugastor xuacanebi");
    await p.keyboard.press("Enter");
    await wait();
    await testImage();
    assert.equal(await p.evaluate(() => selection.id), "craugastor-xucanebi");
    const parent = await p.evaluate(() => active.get(selection.up).cap.textContent);
    assert.match(parent, /Craugastoridae/);
    const track = await p.locator("#trail").innerText();
    assert.match(track, /Craugastoridae[^]*Craugastorinae[^]*Craugastor[^]*xucanebi/);
    assert.deepEqual(errors, []);
    console.log("Passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

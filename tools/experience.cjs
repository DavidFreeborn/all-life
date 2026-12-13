// Exercise user gestures and compare source and rendered identities.
const pw = require(process.env.PW_PATH || "playwright"),
  assert = require("node:assert/strict");
const base = process.argv[2] || require("node:url").pathToFileURL(process.cwd() + "/index.html").href;

// Buttons are round. Their rectangular corners can overlap even when the
// actual portraits have plenty of clearance. Measure the visible text of
// each caption independently of any hidden scientific name.
function inspectPoster() {
  const marks = [],
    bad = [];
  const plotBox = plot.getBoundingClientRect();
  function measure(key, rect, isCircle = false) {
    if (rect.width < 1 || rect.height < 1) return;
    const item = {
      key,
      l: rect.left,
      r: rect.right,
      t: rect.top,
      b: rect.bottom,
      x: rect.x + rect.width / 2,
      y: rect.y + rect.height / 2,
      radius: isCircle ? rect.width / 2 : 0,
    };
    if (
      item.l < plotBox.left - 1 ||
      item.r > plotBox.right + 1 ||
      item.t < plotBox.top - 1 ||
      item.b > plotBox.bottom + 1
    )
      bad.push("clip " + key);
    marks.push(item);
  }
  for (const [n, p] of active) {
    if (p.el.inert) continue;
    measure(n.id, p.el.getBoundingClientRect(), true);
    if (
      !n.leaf ||
      !p.cap.firstChild ||
      !p.cap.getBoundingClientRect().width ||
      getComputedStyle(p.cap).visibility === "hidden" ||
      +getComputedStyle(p.cap).opacity < 0.3
    )
      continue;
    const range = document.createRange();
    range.selectNodeContents(p.cap.firstChild);
    for (const rect of range.getClientRects()) measure(n.id + " caption", rect);
  }
  for (let i = 0; i < marks.length; i++)
    for (let j = i + 1; j < marks.length; j++) {
      let a = marks[i],
        b = marks[j];
      if (a.key.split(" ")[0] === b.key.split(" ")[0]) continue;
      if (b.radius) [a, b] = [b, a];
      const overlap = b.radius
        ? a.radius + b.radius - Math.hypot(a.x - b.x, a.y - b.y)
        : a.radius
          ? a.radius - Math.hypot(Math.max(0, b.l - a.x, a.x - b.r), Math.max(0, b.t - a.y, a.y - b.b))
          : Math.min(a.r - b.l, b.r - a.l, a.b - b.t, b.b - a.t);
      if (overlap > 1) bad.push(a.key + " vs " + b.key + " " + overlap.toFixed(1));
    }
  return { w, h, id: scope.id, total: active.size, bad };
}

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
    const wait = () => p.waitForFunction(() => !flight && !$("pins").getAnimations().length);
    const snap = () => p.evaluate(() => JSON.stringify([scope.id, cam.x, cam.y, cam.z]));
    const pin = (id) => p.locator('.pin[data-id="' + id + '"]');
    const into = async (id) => {
      await pin(id).click();
      await wait();
      assert(await p.evaluate((id) => scope === names[id] && chart.root === scope && notes.hidden, id));
    };
    const testImage = () =>
      p.waitForFunction(() => {
        const i = document.querySelector("#notes img");
        return i && i.naturalWidth > 0;
      });
    const close = () => p.keyboard.press("Escape");
    assert(await p.locator("#notes").isHidden());
    const before = await snap();
    await into("insects");
    const insectView = await snap();
    await pin("insects").click();
    assert(await p.locator("#notes").isVisible());
    assert.equal(new URL(p.url()).hash, "#notes/insects?tree");
    assert.equal(await p.locator("#notes .copy").getAttribute("data-do"), "share/notes/insects");
    assert.equal(await snap(), insectView);
    await click("#notes button.primary");
    await wait();
    assert(await p.evaluate(() => scope === names.insects && notes.hidden && active.size > 2));
    let current = await snap();
    await click("#browse");
    await p.locator("#query").fill("butterfly");
    await p.waitForSelector("#results .entry");
    await close();
    assert.equal(await snap(), current);
    await click("#back");
    await wait();
    assert.equal(await snap(), insectView);
    await click("#whole");
    await wait();
    await into("archaea");
    assert.equal(new URL(p.url()).hash, "#archaea?tree");
    await p.reload();
    await p.waitForFunction(() => scope?.id === "archaea" && chart.root === scope);
    // The former chart used a section offset. An old link must still
    // resolve to the named branch, even after the layout was replaced.
    await p.goto(base + "#archaea?tree&from=19");
    await p.waitForFunction(() => scope.id === "archaea");
    await click("#whole");
    await wait();
    await into("mammals");
    assert((await p.locator("#pins .portrait").count()) >= 40);
    const mammals = await snap();
    await into("primates");
    await click("#back");
    await wait();
    assert.equal(await snap(), mammals);
    await click("#back");
    await wait();
    assert.equal(await snap(), before);
    await p.keyboard.press("/");
    await p.waitForSelector("#query:focus");
    await p.locator("#query").fill("Human");
    await p.keyboard.press("ArrowDown");
    assert.equal(await p.locator("#results .entry:focus").getAttribute("data-do"), "find/homo-sapiens");
    await p.keyboard.press("ArrowUp");
    assert(await p.locator("#query").evaluate((q) => document.activeElement === q));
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
    assert(await p.evaluate(() => scope === shared(...highlight) && chart.pair.length === 2));
    await click("[data-do=clear]");
    await wait();
    assert.equal(await p.locator(".pin.traced").count(), 0);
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
    await click('[data-do="travel/birds"]');
    await wait();
    assert(await p.evaluate(() => scope === names.birds && notes.hidden));
    await pin("birds").click();
    assert.equal(await p.locator("#noteName").innerText(), "Aves");
    await close();
    await click("#whole");
    await wait();
    await click("#guide");
    const pairs = p.locator(".guideExamples .example");
    assert.equal(await pairs.count(), 3);
    await pairs.first().click();
    assert.equal(await p.locator(".meet h2").innerText(), "Coelurosauria");
    await close();
    await click("#guide");
    await click("[data-do=methods]");
    assert.match(await p.locator("#num").textContent(), /56,409/);
    assert.equal(await p.locator("#extinctTotal").textContent(), "65");
    await click('[data-do="return"]');
    assert.equal(await pairs.count(), 3);
    await close();
    assert.equal(await p.locator("#ringView, #treeView").count(), 0);
    assert(report[3] >= 60);
    const r = await p.locator('.pin[data-id="homo-sapiens"]').boundingBox();
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await p.mouse.wheel(0, -150);
    await p.waitForFunction(() => cam.z > 0 && !flight);
    const a = await p.evaluate(() => cam.z);
    await p.mouse.wheel(0, -150);
    await p.waitForFunction((a) => cam.z > a && !flight, a);
    const b = await p.evaluate(() => cam.z);
    console.log("Scale", a, b);
    assert(a > 0 && b > a);
    await p.mouse.wheel(0, 150);
    await p.waitForFunction((b) => cam.z < b && !flight, b);
    await p.keyboard.press("Home");
    await wait();
    const layoutProblems = [];
    await p.emulateMedia({ reducedMotion: "reduce" });
    for (const [width, height] of [
      [1440, 900],
      [1280, 720],
      [1024, 768],
      [820, 1180],
      [390, 844],
      [320, 564],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForFunction(
        ([x, y]) => w === x && h === plot.clientHeight && innerHeight === y,
        [width, height],
      );
      for (const id of ["life", "mammals"]) {
        await p.goto(base + "#" + id + "?tree");
        await p.waitForFunction((id) => scope.id === id && cam.z === 0 && !flight, id);
        const checks = await p.evaluate(inspectPoster);
        console.log(width, height, id, checks.total, checks.bad.length);
        if (checks.bad.length) layoutProblems.push([width, height, id, checks.bad.slice(0, 6)]);
        assert(checks.total >= 4);
        assert(
          await p.evaluate(
            () =>
              document.body.scrollWidth <= innerWidth &&
              document.body.scrollHeight <= innerHeight &&
              active.has(scope) &&
              [...chart.points].every(([n, p]) => p.reveal !== undefined || active.has(n)),
          ),
        );
      }
    }
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.goto(base + "#life?tree");
    await p.waitForFunction(() => !flight && w === 1280 && cam.z === 0 && scope === life);
    const mammal = pin("mammals");
    await mammal.hover();
    await pin("escherichia-coli").focus();
    await p.keyboard.press("Enter");
    assert.match(await p.locator("#trail").innerText(), /Escherichia coli/);
    await close();
    await mammal.focus();
    await p.keyboard.press("Enter");
    await p.waitForFunction(() => scope === names.mammals);
    assert(await mammal.evaluate((el) => document.activeElement === el));
    await mammal.focus();
    await p.keyboard.press("Enter");
    assert(await p.locator("#notes:focus").count());
    // WebKit can deliver the previous fragment event after the key press.
    // The newer selection must keep the chart and the focused notes intact.
    assert(
      await p.evaluate(() => {
        window.dispatchEvent(new HashChangeEvent("hashchange", { newURL: here() + "#life?tree" }));
        return cam.z === 0 && selection === names.mammals && document.activeElement === notes;
      }),
    );
    await p.keyboard.press("Tab");
    assert(await p.locator("#notes .copy:focus").count());
    await close();
    assert(await mammal.evaluate((el) => document.activeElement === el));
    await p.keyboard.press("=");
    assert(await p.evaluate(() => cam.z > 0 && !flight));
    const centre = await p.evaluate(() => ({ ...cam }));
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("ArrowDown");
    assert(await p.evaluate((c) => cam.x > c.x && cam.y > c.y, centre));
    await p.keyboard.press("Home");
    assert(await p.evaluate(() => scope === life && cam.z === 0));
    await p.goto(base + "#notes/dogsplus?tree");
    await p.waitForSelector("#notes h2");
    assert.equal(await p.locator("#notes h2").textContent(), "Caniformia");
    assert.equal(await p.locator("#notes .naming small").textContent(), "Dog-like carnivorans");
    const positions = () => p.evaluate(() => [...active.values()].map((p) => [p.n.id, p.x, p.y]));
    const pins = await positions();
    const clear = await p.evaluate(() => {
      const box = notes.getBoundingClientRect();
      const node = active.get(selection).el.getBoundingClientRect();
      return (
        node.left >= box.right || node.right <= box.left || node.top >= box.bottom || node.bottom <= box.top
      );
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
    assert(await p.evaluate(() => scope === selection.up && active.has(selection) && active.has(scope)));
    assert.match(await p.evaluate(() => scope.sci), /^Craugastor$/);
    const track = await p.locator("#trail").innerText();
    assert.match(track, /Craugastoridae[^]*Craugastorinae[^]*Craugastor[^]*xucanebi/);
    await close();
    await p.goto(base + "#notes/missing-clade?circle");
    await p.waitForSelector("#dialogTitle");
    assert.equal(await p.locator("#dialogTitle").innerText(), "Entry unavailable");
    await close();
    assert.deepEqual(errors, []);
    assert.deepEqual(layoutProblems, [], "Visible portraits and labels should fit the poster");
    console.log("Passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

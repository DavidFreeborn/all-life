// Run "node tools/check.cjs" with Playwright installed. An optional URL checks a hosted copy.
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const assert = require("node:assert/strict");
const pw = require(process.env.PW_PATH || "playwright");
const engine = process.env.ENGINE || "chromium";
const target = process.argv[2] || pathToFileURL(path.resolve(__dirname, "../index.html")).href;
(async () => {
  const b = await pw[engine].launch(process.env.CHANNEL ? { channel: process.env.CHANNEL } : {});
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    p.setDefaultTimeout(5500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url() + " " + r.status());
    });
    const find = (s) => p.locator(s);
    const tap = (s) => find(s).first().click();
    const shot = async (n) => {
      if (process.env.SHOTS) {
        await p.waitForTimeout(160);
        await p.screenshot({ path: path.join(process.env.SHOTS, engine + "-" + n + ".png") });
      }
    };
    const ready = async () => {
      await p.waitForSelector("#labels .tag");
      await p.evaluate(async () => {
        await document.fonts.load('400 20px "EB Garamond"');
        await document.fonts.ready;
        await Promise.all(
          [...document.images].filter((i) => i.loading !== "lazy").map((i) => i.decode()),
        );
      });
    };
    await p.goto(target);
    await ready();
    assert.equal(await find("h1").innerText(), "The Tree of Life");
    assert.equal(await find("#labels .tag").count(), 16);
    assert.equal(await find("#drawing .twig").count(), 808);
    assert.equal(await p.evaluate(() => document.fonts.check('400 20px "EB Garamond"')), true);
    await shot("home");
    await tap('[data-node="birds"]');
    assert.equal(await find("#notes h2").innerText(), "Birds");
    assert.equal(await find("#crumbs .count").innerText(), "42 species");
    await tap("#notes .picture");
    assert.match(await find("#modal figcaption").innerText(), /Andreas Trepte/);
    await p.keyboard.press("Escape");
    await tap('#notes [data-open="alcedo-atthis"]');
    assert.equal(await find("#notes h2").innerText(), "Common kingfisher");
    assert.equal(await find(".tag.chosen").count(), 1);
    await tap("#notes [data-line]");
    assert.equal(
      await find("#modal .lines button")
        .last()
        .innerText()
        .then((x) => x.includes("Common kingfisher")),
      true,
    );
    await tap('#modal [data-open="archosaurs"]');
    assert.equal(await find("#notes h2").innerText(), "Archosaurs");
    await p.goBack();
    await p.waitForFunction(
      () => document.querySelector("#notes h2").textContent === "Common kingfisher",
    );
    await p.keyboard.press("/");
    await find("#query").fill("Homo sapiens");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    assert.equal(await find("#notes h2").innerText(), "Human");
    const before = p.url();
    await p.reload();
    await ready();
    assert.equal(await find("#notes h2").innerText(), "Human");
    await tap("#notes [data-comp]");
    await find("#filter").fill("fly agaric");
    await p.keyboard.press("Enter");
    assert.equal(await find("#modal .common button").innerText(), "Animals, fungi and kin");
    const shared = p.url();
    assert.match(shared, /#compare\/homo-sapiens\/amanita-muscaria/);
    await tap("#modal summary");
    assert.equal(await find("#modal details .lines").count(), 2);
    await tap("#modal [data-change]");
    await tap('#modal [data-slot="0"]');
    await find("#filter").fill("yeast");
    await p.keyboard.press("Enter");
    assert.equal(await find("#modal .common button").innerText(), "Sac and club fungi");
    await p.keyboard.press("Escape");
    await p.goto(shared);
    await p.reload();
    await p.waitForSelector("#modal .common");
    await shot("compared");
    assert.equal(await find("#modal .common button").innerText(), "Animals, fungi and kin");
    await tap("#modal [data-dismiss]");
    await tap("#brand");
    await tap("#browse");
    assert.match(await find("#totals").innerText(), /600/);
    await find("#scope").selectOption("spp");
    assert.match(await find("#totals").innerText(), /390/);
    await find("#filter").fill("kakapo");
    await p.keyboard.press("Enter");
    assert.equal(await find("#notes h2").innerText(), "Kākāpō");
    await tap('#crumbs [data-open="life"]');
    await tap('#notes [data-step="1"]');
    assert.equal(await find("#notes h2").innerText(), "Tiger");
    await tap("#notes .primary");
    assert.equal(await find(".tag.chosen").getAttribute("data-node"), "panthera-tigris");
    await tap('#crumbs [data-open="life"]');
    await find("#plot").focus();
    await p.keyboard.press("+");
    assert.equal(await find("#scale").innerText(), "150%");
    await p.keyboard.press("ArrowLeft");
    await p.keyboard.press("Home");
    assert.equal(await find("#scale").innerText(), "100%");
    await p.mouse.move(310, 250);
    await p.mouse.wheel(0, -410);
    await p.waitForFunction(() => document.querySelector("#scale").textContent !== "100%");
    await shot("zoom");
    const start = await find("#world").getAttribute("transform");
    await p.mouse.down();
    await p.mouse.move(410, 300, { steps: 6 });
    await p.mouse.up();
    assert.notEqual(await find("#world").getAttribute("transform"), start);
    await tap("#fitTree");
    assert.equal(await find("#scale").innerText(), "100%");
    await tap("#guide");
    await tap("#modal [data-methods]");
    await tap("#credits");
    assert.equal(await find("#modal .credit").count(), 390);
    await p.keyboard.press("Escape");
    await p.evaluate(() => {
      document.querySelector("details").open = false;
      window.scrollTo(0, 0);
    });
    const counts = await p.evaluate(() => {
      const keys = Object.keys(names);
      const bad = connections.filter(([a, b]) => !keys.includes(a) || !keys.includes(b));
      const missing = life.leaves.filter(
        (n) => !n.rep || !n.source.source.startsWith("https://commons.wikimedia.org/wiki/File:"),
      );
      return [keys.length, bad.length, missing.length, new Set(life.leaves.map((n) => n.img)).size];
    });
    assert.deepEqual(counts, [600, 0, 0, 390]);
    if (!process.argv[2]) {
      const loaded = await p.evaluate(async () => {
        let ok = 0;
        for (let i = 0; i < photos.length; i += 12)
          await Promise.all(
            photos.slice(i, i + 12).map(async (n) => {
              const img = new Image();
              img.src = n.img;
              await img.decode();
              if (img.naturalWidth > 0) ok++;
            }),
          );
        return ok;
      });
      assert.equal(loaded, 390);
    }
    for (const [width, height] of [
      [1280, 680],
      [820, 1180],
      [390, 844],
      [320, 650],
    ]) {
      await p.setViewportSize({ width, height });
      await p.reload();
      await ready();
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await tap("#compareBtn");
      await tap("#modal [data-pair]");
      assert.equal(await find("#modal .common button").innerText(), "Archosaurs");
      await p.keyboard.press("Escape");
      await tap('[data-node="mammals"]');
      assert.equal(await find("#notes h2").innerText(), "Mammals");
      await tap('#crumbs [data-open="life"]');
      await shot("width" + width);
    }
    assert.deepEqual(errors, []);
    console.log(
      engine,
      "passed",
      process.argv[2] ? "hosted" : "local",
      "search, image credits, lineage, history, compare, index, focus, zoom, drag and reflow",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

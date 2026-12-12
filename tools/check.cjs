// Run node tools/check.cjs [URL] with Playwright installed.
const { pathToFileURL } = require("node:url"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const pw = require(process.env.PW_PATH || "playwright"),
  engine = process.env.ENGINE || "chromium";
const target = process.argv[2] || pathToFileURL(path.resolve(__dirname, "../index.html")).href;
(async () => {
  const b = await pw[engine].launch(process.env.CHANNEL ? { channel: process.env.CHANNEL } : {});
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    const errs = [];
    p.on("pageerror", (e) => {
      console.log(e.message);
      errs.push(e.message);
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errs.push(r.url() + " " + r.status());
    });
    p.on("console", (r) => {
      if (["error", "warning"].includes(r.type())) console.log(r.text().slice(0, 180));
    });
    const tap = (s) => p.locator(s).first().click(),
      wait = (s) => p.waitForSelector(s),
      until = (f) => p.waitForFunction(f);
    const shot = async (n) => {
      if (process.env.SHOTS) {
        await p.waitForTimeout(200);
        await p.screenshot({ path: path.join(process.env.SHOTS, engine + "-" + n + ".png") });
      }
    };
    const search = async (term, id, q = "#query") => {
      await p.fill(q, term);
      const token = q === "#query" ? "open" : "pick";
      await tap((q === "#query" ? "#options" : "#pickList") + " [data-" + token + '="' + id + '"]');
    };
    p.setDefaultTimeout(13000);
    await p.goto(target, { waitUntil: "load" });
    await wait(".tag");
    await p.evaluate(() => document.fonts.ready);
    await until(() => document.querySelectorAll(".tag").length > 5);
    console.log(engine, await p.evaluate(() => [life.total, life.dead, photos.length, nodes.length]));
    await shot("main");
    await p.evaluate(() => {
      window.firstLabel = scene.querySelector(".tag");
      window.mutations = 0;
      new MutationObserver((changes) => (window.mutations += changes.length)).observe(scene, {
        childList: true,
        subtree: true,
      });
    });
    await tap("#in");
    await tap("#in");
    await tap("#in");
    await until(() => !raf);
    assert.equal(
      await p.evaluate(() => firstLabel === scene.querySelector(".tag") && mutations === 0),
      true,
    );
    await p.evaluate(() => {
      setView(2.65, -plot.clientWidth * 1.67, -plot.clientHeight * 0.85, true);
    });
    await shot("zoom");
    await tap("#fitTree");
    await until(() => !raf);
    await tap("#circleMode");
    await wait(".circular");
    await shot("ring");
    await tap(".tag[data-node=birds]");
    await until(() => root.id === "birds");
    await tap("#treeMode");
    await shot("birds");
    await tap("#brand");
    await search("T. rex", "tyrannosaurus-rex");
    await until(() => chosen?.id === "tyrannosaurus-rex");
    await tap("#notes .picture");
    await wait("dialog figcaption");
    await tap("[data-dismiss]");
    await tap("[data-comp]");
    await search("chicken", "gallus-gallus", "#pickQuery");
    await until(() => pair && lca(...pair).id === "coelurosaurs");
    await wait(".edge.first");
    await wait(".edge.second");
    await wait(".fork.mrca");
    await shot("comparison");
    await tap("[data-routes]");
    await wait(".routes .lines");
    await tap("[data-dismiss]");
    await tap('[data-change="1"]');
    await search("Triceratops", "triceratops-horridus", "#pickQuery");
    await until(() => pair && lca(...pair).id === "dinosaurs");
    await tap("#circleMode");
    await wait(".circular .mrca");
    await shot("comparison-ring");
    await p.reload();
    await wait(".circular .mrca");
    await until(() => pair && lca(...pair).id === "dinosaurs");
    await tap("[data-end]");
    await tap("#treeMode");
    await tap("#extinct");
    await wait('#bookRows [data-open="raphus-cucullatus"]');
    await shot("extinct");
    await tap("#browseAll");
    await wait("#pageTree");
    await tap("#nextBook");
    await wait("#pageTree");
    await tap("#pageTree");
    await until(() => sheet?.onlyDead && sheet.offset === 40);
    await tap('#hint [data-page="1"]');
    await until(() => sheet.offset === 48);
    await tap("#brand");
    await p.fill("#query", "Carcharhinus limbatus");
    await tap("#options [data-slot]");
    await until(() => chosen?.sci === "Carcharhinus limbatus");
    await shot("extended");
    assert.ok(await p.evaluate(() => chosen.path.some((n) => n.id === "sharks")));
    await p.reload();
    await until(() => chosen?.sci === "Carcharhinus limbatus");
    await tap("[data-comp]");
    await p.fill("#pickQuery", "Carcharhinus leucas");
    await tap("#pickList [data-slot]");
    await until(() => pair && lca(...pair).sci === "Carcharhinus");
    await shot("two-sharks");
    await tap(".answer .secondary");
    await until(() => root.sci === "Carcharhinus");
    await tap("#brand");
    await p.fill("#query", "Apatosaurus ajax");
    await tap("#options [data-slot]");
    await until(() => chosen?.sci === "Apatosaurus ajax");
    assert.equal(await p.evaluate(() => chosen.extinct && chosen.anchor.id === "sauropods"), true);
    await shot("apatosaurus");
    await tap("#brand");
    await p.fill("#query", "Tapanuli orangutan");
    await tap("#options [data-slot]");
    await until(() => chosen?.sci === "Pongo tapanuliensis");
    await tap("#brand");
    await tap("#compareBtn");
    await tap("[data-ontree]");
    await wait("#pickBanner");
    await tap(".tag[data-node=triceratops-horridus]");
    await tap(".tag[data-node=birds]");
    await tap("#pickBanner [data-change-pick]");
    await search("Kingfisher", "alcedo-atthis", "#pickQuery");
    await until(() => pair && lca(...pair).id === "dinosaurs");
    await tap("#brand");
    await tap("#browse");
    await tap("[data-browse=all]");
    await wait("#nextBook");
    await tap("[data-dismiss]");
    await tap("#guide");
    await tap("[data-methods]");
    await wait("#methods[open]");
    await tap("#credits");
    await wait(".credit");
    assert.equal(await p.locator(".credit").count(), 455);
    await tap("[data-dismiss]");
    await p.evaluate(() => window.scrollTo(0, 0));
    await tap("#brand");
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("phone");
    await tap("#compareBtn");
    await tap('#modal [data-pair="homo-sapiens/homo-neanderthalensis"]');
    await until(() => pair && lca(...pair).id === "neanderkin");
    await shot("phone-compare");
    await tap("#circleMode");
    await shot("phone-ring");
    await p.setViewportSize({ width: 1280, height: 720 });
    await tap("#treeMode");
    await tap("#brand");
    await p.keyboard.press("/");
    await p.keyboard.type("Birds");
    await p.keyboard.press("Enter");
    await until(() => root.id === "birds");
    await p.keyboard.press("Escape");
    await until(() => root.id === "paraves");
    await p.goBack();
    await until(() => root.id === "birds");
    assert.deepEqual(errs, []);
    console.log("Passed", engine, target.startsWith("file:") ? "local file" : "web");
  } finally {
    await b.close();
  }
})();

// Check the camera trajectory, touch, branch visibility and reduced motion.
const { chromium } = require(process.env.PW_PATH || "playwright"),
  assert = require("node:assert/strict");
const site = process.argv[2] || require("url").pathToFileURL(process.cwd() + "/index.html").href;
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(site);
    await p.waitForSelector(".pin");
    await p.evaluate(() => document.fonts.ready);
    const c = await p.context().newCDPSession(p);
    const send = (type, touchPoints) => c.send("Input.dispatchTouchEvent", { type, touchPoints });
    const pts = (span) => [
      { x: 184 - span, y: 318, id: 1 },
      { x: 184 + span, y: 318, id: 2 },
    ];
    await send("touchStart", pts(39));
    for (let j = 42; j <= 99; j += 5) await send("touchMove", pts(j));
    await send("touchEnd", []);
    const pinch = await p.evaluate(() => cam.z);
    console.log("Pinch scale", pinch);
    assert(pinch > 0.9);
    await p.locator("#whole").tap();
    await p.waitForFunction(() => !flight);
    await p.locator(".caption[data-id=birds]").tap();
    assert.equal(await p.locator("#notes h2").innerText(), "Aves");
    await p.locator("#notes .close").tap();
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.locator("#more").tap();
    assert(await p.evaluate(() => cam.z > 0 && !flight));
    await p.locator("#whole").tap();
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.locator("#ringView").tap();
    await p.emulateMedia({ reducedMotion: "no-preference" });
    const track = await p.evaluate(async () => {
      const node = names.insects,
        el = active.get(node).el;
      let frames = [],
        ids = new Set(),
        same = true;
      const rect = el.getBoundingClientRect();
      zoom(0.85, rect.left + rect.width / 2, rect.top + rect.height / 2 - plot.offsetTop);
      do {
        await new Promise(requestAnimationFrame);
        frames.push(cam.z);
        for (let n of active.keys()) ids.add(n.id);
        if (active.get(node)?.el !== el) same = false;
      } while (flight);
      return { frames, visible: ids.size, same };
    });
    console.log("Zoom samples", track);
    assert(track.frames.length > 2 && track.same);
    assert(track.frames.slice(1).every((v, i) => v >= track.frames[i]));
    await p.emulateMedia({ reducedMotion: "reduce" });
    const results = await p.evaluate(() => {
      const failed = [];
      for (let view of [true, false]) {
        circle = view;
        cam = homeCamera();
        setup();
        for (let k of [
          "insects",
          "mammals",
          "birds",
          "flowers",
          "dogs",
          "fungi",
          "panthera",
          "ducks",
          "dinosaurs",
          "primates",
          "tyrannosaurus-rex",
          "alcedo-atthis",
          "homo-sapiens",
        ]) {
          const n = names[k];
          go(n, true);
          if (!active.size || scope !== (n.leaf ? n.up : n)) failed.push([view, k, scope.id]);
        }
      }
      // Even at overview scale, both comparison endpoints must survive
      // the removal of unlabelled branches.
      for (const [a, b] of examples) {
        showBoth(names[a], names[b]);
        if (!active.has(names[a]) || !active.has(names[b])) failed.push([a, b]);
      }
      return failed;
    });
    console.log("Unexpected positions", results);
    assert.deepEqual(results, []);
    await p.setViewportSize({ width: 844, height: 390 });
    const landscape = await p.evaluate(() => {
      clearHighlight();
      const ranges = [];
      for (const view of [true, false]) {
        circle = view;
        cam = homeCamera();
        setup();
        for (const key of ["homo-erectus", "strophiona-nitens", "lactobacillus-acidophilus"]) {
          const n = names[key];
          go(n, true);
          if (!active.has(n) || active.size < 2) ranges.push([view, key, active.size]);
        }
      }
      return ranges;
    });
    assert.deepEqual(landscape, []);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

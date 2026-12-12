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
    // Interrupt a new portrait early in its entrance. On reversal it must
    // continue at the same opacity, even before the next animation frame.
    const fade = await p.evaluate(() => {
      halt();
      cam = homeCamera();
      render(true);
      const initial = new Set(active.keys());
      aim = pivot(null, null, names.insects);
      applyZoom(2);
      render();
      const [n, entry] = [...active].find(([n, p]) => !initial.has(n) && p.alpha > 0.9);
      const opacity = () => Number(getComputedStyle(entry.wrap).opacity);
      entry.wrap.getAnimations()[0].currentTime = 20;
      const before = opacity();
      cam = homeCamera();
      render();
      return { before, after: opacity(), retiring: leaving.has(n) };
    });
    assert(fade.retiring && fade.before > 0 && fade.before < 0.4);
    assert(Math.abs(fade.after - fade.before) < 0.01);
    await p.waitForFunction(
      () => !leaving.size && active.size === document.querySelectorAll(".marker").length,
    );
    await p.emulateMedia({ reducedMotion: "reduce" });
    // A freely chosen focus is a fractional position, not a request to
    // magnify the closest species. Test near the overview and at depth.
    const switches = await p.evaluate(() => {
      const pairs = [];
      for (const ring of [true, false]) {
        whole(false);
        layout(ring);
        for (const level of [0.552, 4, 10]) {
          whole(false);
          const node = ring ? names.insects : names.arthropods;
          const [x, y] = point(place(node));
          zoom(level, x, y, false, node);
          const before = { ...cam };
          layout(!ring);
          const other = { ...cam, visible: active.size };
          layout(ring);
          pairs.push({ before, other, after: { ...cam } });
        }
      }
      return pairs;
    });
    for (const { before, other, after } of switches) {
      assert(other.visible > 1);
      assert.equal(other.i, before.i);
      assert(Math.abs(other.z - before.z) < 2);
      assert.equal(after.i, before.i);
      assert(Math.abs(after.z - before.z) < 0.001);
    }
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
    for (const [width, height] of [
      [390, 844],
      [320, 564],
      [844, 390],
      [820, 1180],
      [1440, 900],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForFunction(() => w === innerWidth && h === plot.clientHeight);
      const failures = await p.evaluate(() => {
        const failed = [];
        for (const [a, b] of examples) {
          showBoth(names[a], names[b]);
          const fork = forks.get(shared(names[a], names[b]));
          if (
            !fork?.classList.contains("meeting") ||
            !active.has(names[a]) ||
            !active.has(names[b]) ||
            document.body.scrollWidth > innerWidth ||
            $("more").getBoundingClientRect().right > innerWidth
          )
            failed.push([a, b]);
        }
        return failed;
      });
      assert.deepEqual(failures, [], "Shared fork and endpoints at " + width + "px");
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

// Check navigation, stable portrait identity, reversible emergence of new
// species, legacy links, touch operation and comparison layouts.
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
    const viewport = async (width, height) => {
      await p.setViewportSize({ width, height });
      await p.waitForFunction(
        ([x, y]) => w === x && innerWidth === x && innerHeight === y && h === plot.clientHeight,
        [width, height],
      );
    };
    await viewport(1440, 900);
    await p.emulateMedia({ reducedMotion: "no-preference" });
    const track = await p.evaluate(async () => {
      const node = names["danaus-plexippus"],
        el = active.get(node).el;
      let frames = [],
        ids = new Set(),
        same = true;
      const rect = el.getBoundingClientRect();
      zoom(0.85, rect.left + rect.width / 2 - plotLeft, rect.top + rect.height / 2 - plotTop, false, node);
      do {
        await new Promise(requestAnimationFrame);
        frames.push(cam.z);
        for (const pin of active.values()) ids.add(pin.el.dataset.id);
        if (active.get(node)?.el !== el) same = false;
      } while (flight);
      return { frames, visible: ids.size, same };
    });
    console.log("Zoom samples", track);
    assert(track.frames.length > 2 && track.same);
    assert(track.frames.slice(1).every((v, i) => v >= track.frames[i]));
    // Interrupt an entering portrait and return to the same fractional
    // scale. Opacity and position should be identical on both approaches.
    const fade = await p.evaluate(() => {
      restore(homeCamera(), 0);
      const initial = new Set(active.keys());
      const focus = names["danaus-plexippus"];
      aim = pivot(w / 2, active.get(focus).y, focus);
      const step = (z) => {
        applyZoom(z);
        render();
      };
      for (let i = 1; i <= 40; i++) {
        const z = i / 20;
        step(z);
        const item = [...active].find(
          ([n, p]) => n.leaf && !initial.has(n) && p.y > 40 && p.y < h - 40 && p.alpha > 0.2 && p.alpha < 0.8,
        );
        if (!item) continue;
        const [n, entry] = item;
        const snapshot = () => {
          const pin = active.get(n);
          return [
            pin.el === entry.el,
            pin.el.getBoundingClientRect().top,
            Number(getComputedStyle(pin.wrap).opacity),
          ];
        };
        const before = snapshot();
        step(z + 0.04);
        const during = snapshot();
        step(z);
        const after = snapshot();
        return { id: n.id, before, during, after };
      }
      return null;
    });
    console.log("Reversing a partial reveal", fade);
    assert(fade && fade.before[2] > 0 && fade.before[2] < 1 && fade.during[2] > fade.before[2]);
    assert.deepEqual(fade.after, fade.before);
    assert(await p.evaluate(() => active.size === document.querySelectorAll(".marker").length));
    await p.emulateMedia({ reducedMotion: "reduce" });
    const legacy = async (id, mode) => {
      // Start each navigation from a different group so a stale camera
      // cannot make a broken hash look equivalent to a valid one.
      await p.evaluate(() => travel(names.fungi, true));
      await p.goto(site + "#" + id + "?" + mode);
      await p.waitForFunction(
        (id) => !flight && (id === "life" ? cam.z === 0 : navigationTarget?.id === id),
        id,
      );
      return p.evaluate(() => ({
        cam,
        scope: scope.id,
        selected: selection?.id,
        pins: [...active.values()].map((p) => [p.el.dataset.id, p.x, p.y]).sort(),
      }));
    };
    for (const id of ["life", "insects", "craugastor-xucanebi"]) {
      const old = await legacy(id, "circle");
      const current = await legacy(id, "tree");
      assert.deepEqual(old, current, "Both old layout links resolve to the same poster for " + id);
      if (id === "craugastor-xucanebi") assert.equal(current.selected, id);
    }
    await p.evaluate(() => whole(false));
    const results = await p.evaluate(() => {
      const failed = [];
      for (const k of [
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
        "amphibians",
        "frogs",
        "tyrannosaurus-rex",
        "alcedo-atthis",
        "homo-sapiens",
        "craugastor-xucanebi",
      ]) {
        const n = names[k];
        go(n, true);
        if (!active.size || scope !== (n.leaf ? n.up : n)) failed.push([k, scope.id]);
        const visible = [...active].some(
          ([m, p]) => m.leaf && contains(n, m) && p.y > 0 && p.y < h && !p.wrap.inert,
        );
        if (!visible) failed.push([k, "no visible species"]);
      }
      return failed;
    });
    assert.deepEqual(results, []);
    // An explicitly selected species should remain present after rotation.
    await viewport(844, 390);
    const landscape = await p.evaluate(() => {
      const ranges = [];
      if (!active.has(names["craugastor-xucanebi"])) ranges.push(["rotation", scope.id]);
      for (const key of ["homo-erectus", "strophiona-nitens", "lactobacillus-acidophilus"]) {
        const n = names[key];
        go(n, true);
        if (!active.has(n) || active.size < 2) ranges.push([key, active.size]);
      }
      return ranges;
    });
    assert.deepEqual(landscape, []);
    const problems = [];
    for (const [width, height] of [
      [390, 844],
      [320, 564],
      [844, 390],
      [820, 1180],
      [1440, 900],
    ]) {
      await viewport(width, height);
      const failures = await p.evaluate(() => {
        const failed = [];
        const visible = (n) => {
          const mark = active.get(n);
          if (!mark || mark.wrap.inert || !mark.el.classList.contains("traced")) return false;
          const box = mark.el.getBoundingClientRect();
          return (
            box.top >= plotTop - 1 && box.bottom <= plotTop + h + 1 && box.left >= -1 && box.right <= w + 1
          );
        };
        const frog = names["craugastor-xucanebi"];
        const pairs = [...examples, [frog.id, order[frog.start - 1].id], [order[0].id, order.at(-1).id]];
        for (const [a, b] of pairs) {
          showBoth(names[a], names[b]);
          const fork = forks.get(shared(names[a], names[b]));
          if (
            !fork?.classList.contains("meeting") ||
            !visible(names[a]) ||
            !visible(names[b]) ||
            document.body.scrollWidth > innerWidth ||
            $("more").getBoundingClientRect().right > innerWidth
          )
            failed.push([a, b, { fork: !!fork, a: visible(names[a]), b: visible(names[b]) }]);
        }
        return failed;
      });
      if (failures.length) problems.push({ width, height, failures });
    }
    assert.deepEqual(problems, [], "Both portraits and the shared branch must be visible");
    assert.deepEqual(errors, []);
    console.log("Destinations, rotated displays, legacy links and comparisons passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

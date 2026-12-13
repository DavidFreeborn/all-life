// Check navigation, stable portrait identity, reversible emergence of
// detail, legacy links, touch operation and comparison layouts.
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
    p.setDefaultTimeout(8500);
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
    const wait = () => p.waitForFunction(() => !flight && !$("pins").getAnimations().length);
    const tap = async (s) => {
      await p.locator(s).tap();
      await wait();
    };
    await tap("#whole");
    assert(await p.evaluate(() => scope === life && cam.z === 0));
    await tap(".pin[data-id=birds]");
    assert(await p.evaluate(() => scope === names.birds && notes.hidden && active.has(scope)));
    await tap(".pin[data-id=birds]");
    assert.equal(await p.locator("#notes h2").innerText(), "Aves");
    await tap("#notes .close");
    const birdId = await p.evaluate(() => [...active].find(([n, p]) => n.leaf && !p.el.inert)[0].id);
    await tap('.pin[data-id="' + birdId + '"]');
    assert.equal(await p.evaluate(() => selection.id), birdId);
    await tap("#notes .close");
    await tap("#whole");
    await p.emulateMedia({ reducedMotion: "reduce" });
    // The prompt must leave every portrait available for selection.
    await tap("#compareBtn");
    await tap("[data-do=pick]");
    assert(
      await p.evaluate(() => {
        const prompt = $("pick").getBoundingClientRect();
        return (
          picking &&
          prompt.top >= plotTop + h - 1 &&
          [...active.values()]
            .filter((p) => p.n.leaf)
            .every((p) => document.elementFromPoint(plotLeft + p.x, plotTop + p.y)?.closest(".pin") === p.el)
        );
      }),
    );
    await tap("#pick .close");
    await tap("#more");
    assert(await p.evaluate(() => cam.z > 0 && !flight));
    await tap("#whole");
    const viewport = async (width, height) => {
      await p.setViewportSize({ width, height });
      await p.waitForFunction(
        ([x, y]) => w === x && innerWidth === x && innerHeight === y && h === plot.clientHeight,
        [width, height],
      );
    };
    await viewport(1440, 900);
    await p.evaluate(() => {
      travel(names.mammals, true);
      select(names["pongo-pygmaeus"]);
    });
    await viewport(390, 844);
    assert(
      await p.evaluate(
        () => selection === names["pongo-pygmaeus"] && active.has(selection) && scope === names.mammals,
      ),
    );
    await p.evaluate(() => whole(false));
    await viewport(1440, 900);
    await p.emulateMedia({ reducedMotion: "no-preference" });
    const track = await p.evaluate(async () => {
      const node = names["danaus-plexippus"],
        el = active.get(node).el;
      let frames = [],
        ids = new Set(),
        same = true;
      const rect = el.getBoundingClientRect();
      zoom(0.85, rect.left + rect.width / 2 - plotLeft, rect.top + rect.height / 2 - plotTop);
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
    // Reverse while a scientific name is emerging. The same portrait
    // should occupy the same position with the same text opacity.
    const fade = await p.evaluate(() => {
      restore(homeCamera(), 0);
      const focus = names["danaus-plexippus"];
      const start = active.get(focus);
      const origin = anchor(cam, start.x, start.y);
      const step = (z) => {
        cam = anchored(z, origin);
        render();
      };
      for (let i = 1; i <= 60; i++) {
        const z = i / 20;
        step(z);
        const alpha = Number(getComputedStyle(start.formal).opacity);
        if (!(alpha > 0.2 && alpha < 0.8)) continue;
        const snapshot = () => {
          const pin = active.get(focus);
          return [
            pin.el === start.el,
            pin.el.getBoundingClientRect().top,
            Number(getComputedStyle(pin.formal).opacity),
            pin.el.getBoundingClientRect().left,
          ];
        };
        const before = snapshot();
        step(z + 0.04);
        const during = snapshot();
        step(z);
        const after = snapshot();
        return { id: focus.id, before, during, after };
      }
      return null;
    });
    console.log("Reversing a partial reveal", fade);
    assert(
      fade &&
        fade.before[0] &&
        fade.during[0] &&
        fade.before[2] > 0 &&
        fade.before[2] < 1 &&
        fade.during[2] > fade.before[2],
    );
    assert.deepEqual(fade.after, fade.before);
    // Stop between two levels. Every partially exposed portrait and
    // secondary label must finish fading while position stays fixed.
    for (const z of [1.04, 1.69, 1.04]) {
      const before = await p.evaluate((z) => {
        const m = chart.points.get(names.mammals);
        cam = { x: m.x, y: m.y, z };
        render();
        return { ...cam };
      }, z);
      await p.waitForFunction(() => !fadeFrame && !flight);
      const settled = await p.evaluate(() => ({
        cam,
        partial: [...active.values()]
          .filter(
            (p) =>
              p.alpha !== 1 || Object.values(p.point.fades || {}).some((s) => s.value !== 0 && s.value !== 1),
          )
          .map((p) => p.n.id),
        visible: [...active.keys()].map((n) => n.id).sort(),
      }));
      assert.deepEqual(settled.cam, before);
      assert.deepEqual(settled.partial, []);
      if (z === 1.04) {
        if (fade.visible) assert.deepEqual(fade.visible, settled.visible);
        fade.visible = settled.visible;
      }
    }
    assert(await p.evaluate(() => active.size === document.querySelectorAll("#plot .pin").length));
    await p.emulateMedia({ reducedMotion: "reduce" });
    const legacy = async (id, mode) => {
      // Start each navigation from a different group so a stale camera
      // cannot make a broken hash look equivalent to a valid one.
      await p.evaluate(() => travel(names.fungi, true));
      await p.goto(site + "#" + id + "?" + mode);
      await p.waitForFunction(
        (id) => !flight && (names[id].leaf ? selection === names[id] : scope === names[id]),
        id,
      );
      return p.evaluate(() => ({
        cam,
        scope: scope.id,
        selected: selection?.id,
        pins: [...active.values()].map((p) => [p.el.dataset.id, p.x, p.y]).sort(),
      }));
    };
    for (const id of ["life", "insects", "mammals", "craugastor-xucanebi"]) {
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
        travel(n, true);
        if (!active.size || scope !== (n.leaf ? n.up : n)) failed.push([k, scope.id]);
        const visible = [...active].some(
          ([m, p]) => m.leaf && contains(n, m) && p.y > 0 && p.y < h && !p.el.inert,
        );
        if (!visible) failed.push([k, "no visible species"]);
        for (const [taxon, point] of chart.points) {
          if (taxon === chart.root) continue;
          let parent = taxon.up;
          while (parent && !chart.points.has(parent)) parent = parent.up;
          if (!parent || point.parent?.n !== parent) failed.push([k, "incorrect connection", taxon.id]);
        }
      }
      return failed;
    });
    assert.deepEqual(results, []);
    // An explicitly selected species should remain present after rotation.
    await viewport(390, 844);
    assert(await p.evaluate(() => selection === names["craugastor-xucanebi"] && active.has(selection)));
    await viewport(844, 390);
    const landscape = await p.evaluate(() => {
      const ranges = [];
      if (selection !== names["craugastor-xucanebi"] || !active.has(selection))
        ranges.push(["rotation", scope.id]);
      for (const key of ["homo-erectus", "strophiona-nitens", "lactobacillus-acidophilus"]) {
        const n = names[key];
        travel(n, true);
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
        const visible = (n, traced) => {
          const mark = active.get(n);
          if (!mark || mark.el.inert || (traced && !mark.el.classList.contains("traced"))) return false;
          const box = mark.el.getBoundingClientRect();
          return (
            box.top >= plotTop - 1 && box.bottom <= plotTop + h + 1 && box.left >= -1 && box.right <= w + 1
          );
        };
        const frog = names["craugastor-xucanebi"];
        const pairs = [...examples, [frog.id, tips[frog.lo - 1].id], [tips[0].id, tips.at(-1).id]];
        for (const [a, b] of pairs) {
          showBoth(names[a], names[b]);
          const fork = shared(names[a], names[b]);
          function connected(n) {
            let p = chart.points.get(n);
            while (p?.parent) p = p.parent;
            return p?.n === fork;
          }
          if (
            scope !== fork ||
            !visible(fork, false) ||
            !connected(names[a]) ||
            !connected(names[b]) ||
            !visible(names[a], true) ||
            !visible(names[b], true) ||
            document.querySelectorAll(".pin.traced").length !== 2 ||
            document.body.scrollWidth > innerWidth ||
            $("more").getBoundingClientRect().right > innerWidth
          )
            failed.push([
              a,
              b,
              { fork: visible(fork, false), a: visible(names[a], true), b: visible(names[b], true) },
            ]);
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

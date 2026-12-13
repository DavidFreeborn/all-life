// Follow actual tree coordinates through off-centre zoom, dragging,
// keyboard shortcuts and pinches with moving or stationary midpoints.
const { chromium } = require(process.env.PW_PATH || "playwright");
const assert = require("node:assert/strict");
const site = process.argv[2] || require("node:url").pathToFileURL(process.cwd() + "/index.html").href;

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(site);
    await p.waitForSelector(".pin");
    await p.evaluate(() => document.fonts.ready);
    const sweeps = await p.evaluate(() => {
      const results = [];
      for (const start of [-1.5, 1.5, -0.3, 0.3]) {
        const dir = Math.sign(start);
        restore(homeCamera(), 0);
        aim = pivot(w / 2, h / 2);
        applyZoom(Math.abs(start));
        render();
        // Start at the edge of the document. The camera eventually has to
        // move the pivot to fit the opposite edge as it approaches home.
        pan(dir * total);
        const y = h * (dir === 1 ? 0.15 : 0.85);
        aim = pivot(w / 2, y);
        const i = aim.i;
        let prev = oy + pos(i),
          jump = 0;
        for (let j = 149; j >= 0; j--) {
          applyZoom((j / 150) * Math.abs(start));
          geometry();
          const pt = oy + pos(i);
          jump = Math.max(jump, Math.abs(pt - prev));
          prev = pt;
        }
        results.push({ start, jump, home: JSON.stringify(cam) === JSON.stringify(homeCamera()) });
      }
      restore(homeCamera(), 0);
      return results;
    });
    console.log("Zoom-out sweeps", sweeps);
    for (const { jump, home } of sweeps) {
      assert(jump < 10, "An off-centre zoom must return smoothly to the whole tree");
      assert(home);
    }
    const slip = await p.evaluate(() => {
      const x = w / 2,
        y = h * 0.37;
      restore({ i: names.insects.centre, a: 0.5, z: 4 }, 0);
      const i = pointerIndex(x, y);
      let drift = 0;
      for (const delta of [0.1, 0.1, 0.1, 0.1, -0.1, -0.1, -0.1, -0.1]) {
        zoom(delta, x, y, true);
        drift = Math.max(drift, Math.abs(y - (oy + pos(i))));
      }
      restore(homeCamera(), 0);
      return drift;
    });
    assert(slip < 1, "A reversed pinch must keep the same world point under the pointer");
    const centre = await p.evaluate(() => coord(h / 2 - oy));
    const settle = () => p.waitForFunction(() => !flight && !settleFrame);
    await p.locator("#more").click();
    await settle();
    const drift = await p.evaluate((i) => oy + pos(i) - h / 2, centre);
    assert(Math.abs(drift) < 1, "The first + press should keep the central branch in place");
    const delta = () => p.evaluate((i) => oy + pos(i) - h / 2, centre);
    await p.keyboard.press("ArrowDown");
    assert(Math.abs((await delta()) + 104) < 1, "Arrow down must pan the tree");
    await p.keyboard.press("ArrowUp");
    assert(Math.abs(await delta()) < 1, "Arrow up must retrace the pan");
    const box = await p.locator("#plot").boundingBox();
    await p.mouse.move(box.x + 15, box.y + box.height / 2);
    await p.mouse.down();
    await p.mouse.move(box.x + 15, box.y + box.height / 2 + 80, { steps: 8 });
    await p.mouse.up();
    assert(Math.abs((await delta()) - 80) < 1, "Dragging must move the projected branch with the pointer");
    await p.keyboard.press("Home");
    await settle();
    assert(await p.evaluate(() => cam.z === 0));
    // Native wheel events over a named portrait exercise hit-testing and
    // coordinate conversion through the page header and column labels.
    const bird = p.locator(".pin[data-id='alcedo-atthis']");
    const start = await bird.boundingBox();
    await p.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    for (const sign of [-1, -1, -1, 1, 1, 1]) {
      const previous = await p.evaluate(() => cam.z);
      await p.mouse.wheel(0, sign * 120);
      await p.waitForFunction((z) => cam.z !== z, previous);
      await settle();
      assert(
        await p.evaluate(() => [...active.values()].every((p) => p.alpha > 0.99)),
        "Stopping between wheel inputs left a faded portrait on the chart",
      );
      const rect = await bird.boundingBox();
      assert(
        rect && Math.abs(rect.y + rect.height / 2 - start.y - start.height / 2) < 1,
        "The bird moved away from the original pointer",
      );
    }
    assert(await p.evaluate(() => cam.z < 0.001));
    const amphibians = await p.locator(".pin[data-id='amphibians']").boundingBox();
    const cursor = { x: amphibians.x + 15, y: amphibians.y + 15 };
    await p.mouse.move(cursor.x, cursor.y);
    let hits = 0;
    for (let i = 0; i < 5; i++) {
      const previous = await p.evaluate(() => cam.z);
      await p.mouse.wheel(0, -100);
      await p.waitForFunction((z) => cam.z !== z, previous);
      await settle();
      const [id, focus, name, trail] = await p.evaluate(({ x, y }) => {
        const id = document.elementFromPoint(x, y)?.closest("[data-id]")?.dataset.id;
        return [id, hovered?.id, names[id]?.sci, $("trail").innerText];
      }, cursor);
      if (id) {
        hits++;
        assert.equal(focus, id, "Stationary pointer lost the current group");
        assert(trail.includes(name), "Lineage does not include the group beneath the pointer");
      }
    }
    assert(hits >= 2, "Too few wheel stops over groups to verify the lineage");
    await p.keyboard.press("Home");
    await settle();
    const cdp = await p.context().newCDPSession(p);
    const send = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    const translations = [];
    for (const id of ["insects", "birds"]) {
      const origin = await p.evaluate((id) => {
        const i = names[id].centre;
        restore({ i, a: 0.5, z: 4 }, 0);
        // This gesture starts on the branch side of the poster. The next
        // test exercises a specific portrait on the species side.
        return { x: graph / 2 + plotLeft, y: oy + pos(i) + plotTop, i };
      }, id);
      const contacts = (shift, span) =>
        [-1, 1].map((sign, j) => ({
          id: j + 1,
          x: origin.x + sign * span,
          y: origin.y + shift,
        }));
      const measure = async () =>
        p.evaluate(async ({ i, y }) => {
          // Chromium can deliver the last touchmove on the next frame.
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          return { shift: oy + pos(i) + plotTop - y, z: cam.z };
        }, origin);
      await send("touchStart", contacts(0, 36));
      for (let j = 1; j <= 6; j++) await send("touchMove", contacts(j * 10, 36));
      const slide = await measure();
      for (let j = 1; j <= 6; j++) await send("touchMove", contacts(60 + j * 8, 36 + 6 * j));
      await send("touchEnd", []);
      const pinch = await measure();
      translations.push({ id, slide, pinch });
    }
    console.log("Two-finger gestures", translations);
    for (const { slide, pinch } of translations) {
      assert(Math.abs(slide.shift - 60) < 2);
      assert(Math.abs(slide.z - 4) < 0.01);
      assert(Math.abs(pinch.shift - 108) < 2);
      assert(Math.abs(pinch.z - 5) < 0.01);
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForFunction(() => w === 390 && h === plot.clientHeight);
    for (const [id, dy] of [
      ["alcedo-atthis", 0],
      ["danaus-plexippus", 4],
    ]) {
      await p.evaluate(() => restore(homeCamera(), 0));
      const portrait = p.locator(".pin[data-id='" + id + "']");
      const box = await portrait.boundingBox();
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      const contacts = (i) =>
        [-1, 1].map((sign, j) => ({
          id: j + 1,
          x: x + sign * (18 + 8 * i),
          y: y + dy * i,
        }));
      let drift = 0;
      await send("touchStart", contacts(0));
      for (let i = 1; i <= 13; i++) {
        await send("touchMove", contacts(i));
        if (i % 3 === 0 || i === 13) {
          await p.evaluate(async () => {
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
          });
          const rect = await portrait.boundingBox();
          assert(rect, "The specimen must remain visible while the row unfolds");
          drift = Math.max(drift, Math.abs(rect.y + rect.height / 2 - y - dy * i));
        }
      }
      await send("touchEnd", []);
      const z = await p.evaluate(() => cam.z);
      console.log("Mobile portrait pinch", { id, drift, z });
      assert(Math.abs(z - Math.log2(122 / 18)) < 0.01);
      assert(drift < 1, "The portrait moved away from the pinch midpoint");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

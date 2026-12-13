// Exercise the real input paths. Every measurement is in CSS pixels,
// including the touch checks at double device pixel ratio.
const { chromium } = require(process.env.PW_PATH || "playwright");
const assert = require("node:assert/strict");
const { installPortraitProbe } = require("./motion.cjs");
const site = process.argv[2] || require("node:url").pathToFileURL(process.cwd() + "/index.html").href;

const project = (view, point) => ({
  x: view.cx + (point.x - view.x) * view.scale,
  y: view.cy + (point.y - view.y) * view.scale,
});
const unproject = (view, point) => ({
  x: view.x + (point.x - view.cx) / view.scale,
  y: view.y + (point.y - view.cy) / view.scale,
});
function checkPoint(actual, expected, label, tolerance = 1) {
  const miss = Math.hypot(actual.x - expected.x, actual.y - expected.y);
  assert(
    miss < tolerance,
    label + " missed by " + miss.toFixed(3) + " px. " + JSON.stringify({ actual, expected }),
  );
  return miss;
}
function sameView(before, after, label) {
  assert(Math.abs(before.z - after.z) < 0.0001, label + " changed magnification");
  checkPoint(project(after, before), { x: before.cx, y: before.cy }, label);
}

async function open(browser, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
    reducedMotion: mobile ? "reduce" : "no-preference",
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(site);
  await page.waitForSelector("#plot .pin");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => !flight);
  await page.evaluate(installPortraitProbe);
  await page.evaluate(() => {
    // Use the measured plot centre so a shifted header or stale input
    // offset cannot accidentally pass both sides of the same calculation.
    const snapshot = (pin) => {
      const rect = document.getElementById("plot").getBoundingClientRect();
      return {
        x: cam.x,
        y: cam.y,
        z: cam.z,
        scale: unit * 2 ** cam.z,
        width: rect.width,
        height: rect.height,
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
        animating: !!flight,
        pin: pin?.isConnected ? window.drawnCentre(pin) : null,
      };
    };
    const probe = (window.posterGestureProbe = { snapshot, wheels: [] });
    window.addEventListener(
      "wheel",
      (e) => {
        const pin = e.target.closest(".pin, .specimen");
        const trace = {
          x: e.clientX,
          y: e.clientY,
          trusted: e.isTrusted,
          id: pin?.dataset.id,
          start: snapshot(pin),
          frames: [],
        };
        probe.wheels.push(trace);
        requestAnimationFrame(function sample() {
          const frame = snapshot(pin);
          trace.frames.push(frame);
          if (frame.animating || trace.frames.length < 2) requestAnimationFrame(sample);
          else trace.done = true;
        });
      },
      { capture: true, passive: true },
    );
  });
  const view = async () => page.evaluate(() => window.posterGestureProbe.snapshot());
  const settle = async () => {
    await page.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    });
    await page.waitForFunction(() => !flight);
    return view();
  };
  const close = async () => {
    assert.deepEqual(errors, []);
    const pagePosition = await page.evaluate(() => [scrollX, scrollY, visualViewport.scale]);
    assert.deepEqual(pagePosition, [0, 0, 1], "The page itself scrolled or zoomed");
    await page.close();
  };
  return { page, view, settle, close };
}

async function desktop(browser) {
  const { page, view, settle, close } = await open(browser, false);
  const home = await view();
  assert.equal(home.z, 0);
  const mouse = page.mouse;
  const drag = async (a, b) => {
    await mouse.move(a.x, a.y);
    await mouse.down();
    await mouse.move(b.x, b.y, { steps: 8 });
    await mouse.up();
    return settle();
  };
  const from = { x: 530, y: 355 },
    to = { x: 624, y: 288 };
  sameView(home, await drag(from, to), "Dragging the fitted poster");
  // Choose an actual named vertex while keeping the pointer off both
  // centre axes. This catches accidental centre zoom along either axis.
  const pickVertex = (frogs = false) =>
    page.evaluate((frogs) => {
      const { cx, cy } = window.posterGestureProbe.snapshot();
      const ids = ["mammals", "birds", "fungi", "insects"];
      for (const el of document.querySelectorAll("#plot .pin[data-id]")) {
        const { id } = el.dataset;
        if (frogs ? !names[id]?.leaf || !contains(names.frogs, names[id]) : !ids.includes(id)) continue;
        const r = el.getBoundingClientRect();
        const x = Math.round(r.x + r.width / 2),
          y = Math.round(r.y + r.height / 2);
        if (Math.abs(x - cx) < 55 || Math.abs(y - cy) < 40) continue;
        if (document.elementFromPoint(x, y)?.closest(".pin") === el) return { x, y, id };
      }
    }, frogs);
  const target = await pickVertex();
  assert(target, "Expected a visible off-centre vertex");
  let events = 0,
    checks = 0,
    worst = 0,
    visibleChecks = 0,
    worstPin = 0;
  const wheel = async (point, delta, reduced = false) => {
    await mouse.move(point.x, point.y);
    await mouse.wheel(0, delta);
    await page.waitForFunction((i) => window.posterGestureProbe.wheels[i]?.done, events);
    const trace = await page.evaluate((i) => window.posterGestureProbe.wheels[i], events++);
    assert(trace.trusted);
    checkPoint(trace, point, "Trusted wheel input");
    const anchor = unproject(trace.start, trace);
    const vertex = point.id && trace.start.pin && unproject(trace.start, trace.start.pin);
    const last = trace.frames.at(-1);
    const sign = -Math.sign(delta);
    assert((last.z - trace.start.z) * sign > 0.01, "Wheel did not zoom in the expected direction");
    if (reduced) assert(!trace.frames.some((frame) => frame.animating), "Reduced motion still animated");
    else
      assert(
        trace.frames.some((frame) => frame.animating),
        "Expected intermediate zoom frames",
      );
    let previous = trace.start.z;
    for (const frame of trace.frames) {
      assert((frame.z - previous) * sign >= -1e-6, "Wheel zoom reversed direction during one event");
      previous = frame.z;
      // Each zoom-out here retraces its matching zoom-in, keeping the
      // pivot within the permitted range even near the fitted view.
      worst = Math.max(worst, checkPoint(project(frame, anchor), point, "Wheel pivot"));
      checks++;
      if (vertex && frame.pin) {
        // A centre may fall between physical pixels while Chrome reports
        // an integer wheel location. Follow the actual centre separately.
        visibleChecks++;
        worstPin = Math.max(worstPin, checkPoint(frame.pin, project(frame, vertex), "Drawn " + trace.id, 2));
      }
    }
    return last;
  };
  for (let step = 0; step < 3; step++) await wheel(target, -120);
  // Check a diagonal drag and its exact inverse away from the fitted limit.
  const before = await view();
  const anchor = unproject(before, from);
  const moved = await drag(from, to);
  assert(Math.abs(moved.z - before.z) < 1e-9, "Mouse drag changed magnification");
  checkPoint(project(moved, anchor), to, "Diagonal mouse drag");
  sameView(before, await drag(to, from), "Inverse mouse drag");
  for (let step = 0; step < 3; step++) await wheel(target, 120);
  sameView(home, await view(), "Inverse wheel zoom");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("#more").click();
  const enlarged = await view();
  assert(!enlarged.animating && enlarged.z > 0, "Zoom control ignored reduced motion");
  checkPoint(project(enlarged, home), { x: home.cx, y: home.cy }, "Zoom control centre");
  const keys = page.keyboard;
  await keys.press("ArrowRight");
  const right = await view();
  assert(right.x > enlarged.x && right.y === enlarged.y, "Right must pan only along the horizontal axis");
  await keys.press("ArrowDown");
  const down = await view();
  assert(down.y > right.y && down.x === right.x, "Down must pan only along the vertical axis");
  await keys.press("ArrowLeft");
  await keys.press("ArrowUp");
  sameView(enlarged, await view(), "Inverse arrow keys");
  const secondary = { x: Math.round(home.cx + 146), y: Math.round(home.cy - 83) };
  await wheel(secondary, -110, true);
  await wheel(secondary, 110, true);
  sameView(enlarged, await view(), "Reduced-motion inverse zoom");
  await page.locator("#less").click();
  sameView(home, await settle(), "Zoom out control");
  // At low magnification a long diagonal pull must stop at the boundary.
  // The extra room on each side is half the increase in viewport size
  // measured at the new magnification.
  const near = await wheel({ x: Math.round(home.cx), y: Math.round(home.cy) }, -95, true);
  const outer = await drag({ x: 330, y: 275 }, { x: 1070, y: 658 });
  const radius = (2 ** near.z - 1) / 2;
  checkPoint(
    project(outer, home),
    { x: home.cx + radius * home.width, y: home.cy + radius * home.height },
    "Near-fit bounds",
  );
  sameView(outer, await drag(from, { x: from.x + 85, y: from.y + 80 }), "Repeated pull against the edge");
  await page.locator("#whole").click();
  sameView(home, await settle(), "Fit after reaching the bounds");
  // Go through the poster into a full photographic collection. Even
  // between cells, a click must never reach a covered poster button.
  const kingfisher = await page.locator(".pin[data-id='alcedo-atthis']").evaluate((el) => {
    const box = el.getBoundingClientRect();
    return { id: el.dataset.id, x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
  });
  for (let i = 0; i < 3; i++) await wheel(kingfisher, -300, true);
  const collection = await page.evaluate(({ x, y }) => {
    const specimen = document.elementFromPoint(x, y)?.closest(".specimen")?.dataset.id;
    const plot = document.querySelector("#plot").getBoundingClientRect();
    const leaks = new Set();
    for (let y = plot.top + 12; y < plot.bottom; y += 24) {
      for (let x = plot.left + 12; x < plot.right; x += 24) {
        const covered = document.elementFromPoint(x, y)?.closest(".pin");
        if (covered) leaks.add(covered.dataset.id);
      }
    }
    return { specimen, leaks: [...leaks] };
  }, kingfisher);
  assert.equal(collection.specimen, kingfisher.id, "The full collection lost the focal species");
  assert.deepEqual(collection.leaks, [], "A click on the collection can reach the covered poster");
  for (let i = 0; i < 3; i++) await wheel(kingfisher, 300, true);
  sameView(home, await view(), "Reverse zoom through the collection");
  // The frog poster shows one subtree. Repeat the checks on a
  // species portrait there so the authored overview cannot mask a bug in
  // the placement of smaller groups.
  await page.goto(site + "#frogs");
  await page.waitForSelector("#plot .pin[data-id='frogs']");
  const frogs = await settle();
  const frog = await pickVertex(true);
  assert(frog, "Expected a visible off-centre frog");
  const zoomed = await wheel(frog, -180, true);
  // Move toward the centre of the camera's allowed range. A drag
  // at the outer limit can legitimately move less than the pointer.
  const across = {
    x: from.x + 74 * Math.sign(frog.x - frogs.cx),
    y: from.y + 56 * Math.sign(frog.y - frogs.cy),
  };
  const pulled = await drag(from, across);
  checkPoint(project(pulled, unproject(zoomed, from)), across, "Drag on the frog poster");
  sameView(zoomed, await drag(across, from), "Reverse drag on the frog poster");
  await wheel(frog, 180, true);
  sameView(frogs, await view(), "Reverse zoom on the frog poster");
  await keys.press("Home");
  sameView(home, await settle(), "Home from a smaller poster");
  assert(await page.locator("#plot .pin[data-id='mammals']").count(), "Home must return to the main poster");
  assert(checks >= 8, "Not enough nontrivial frames");
  assert(visibleChecks > 2, "Expected screen measurements of a visible vertex");
  console.log("Desktop wheel and drag", {
    vertex: target.id,
    species: frog.id,
    events,
    checks,
    maxDrift: worst,
    visibleChecks,
    worstPin,
  });
  await close();
}

async function mobile(browser) {
  const { page, view, settle, close } = await open(browser, true);
  const cdp = await page.context().newCDPSession(page);
  const send = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const initial = await view();
  // Start inside the poster, clear of low-zoom bounds on either axis.
  await page.locator("#more").tap();
  const before = await settle();
  assert(before.z > initial.z && !before.animating);
  const midpoint = { x: Math.round(before.cx - 44), y: Math.round(before.cy + 62) };
  const anchor = unproject(before, midpoint);
  for (const move of [false, true]) {
    const centre = (i) => ({ x: midpoint.x + (move ? 5 * i : 0), y: midpoint.y - (move ? 3 * i : 0) });
    const contacts = (i) =>
      [-1, 1].map((sign, j) => ({
        id: j + 1,
        x: centre(i).x + sign * (36 + 3 * i),
        y: centre(i).y,
      }));
    let worst = 0;
    await send("touchStart", contacts(0));
    for (let step = 1; step <= 24; step++) {
      const i = 12 - Math.abs(12 - step);
      await send("touchMove", contacts(i));
      if (i % 3) continue;
      const state = await settle();
      assert(
        Math.abs(state.z - before.z - Math.log2((36 + 3 * i) / 36)) < 0.01,
        "Zoom must match finger separation",
      );
      worst = Math.max(worst, checkPoint(project(state, anchor), centre(i), "Pinch midpoint"));
    }
    await send("touchEnd", []);
    sameView(before, await settle(), "Reversed pinch");
    console.log("Native mobile pinch", { moving: move, maxDrift: worst });
  }
  const one = (i) => [{ id: 1, x: midpoint.x + 7 * i, y: midpoint.y - 6 * i }];
  await send("touchStart", one(0));
  for (let i = 1; i <= 9; i++) await send("touchMove", one(i));
  await send("touchEnd", []);
  const after = await settle();
  assert(Math.abs(after.z - before.z) < 1e-9, "Single-finger pan changed magnification");
  checkPoint(project(after, anchor), one(9)[0], "Single-finger pan");
  // Chromium suppresses taps immediately following a drag, even when
  // the second gesture starts on a different element outside the plot.
  await page.waitForTimeout(200);
  await page.locator("#whole").tap();
  sameView(initial, await settle(), "Mobile return to the complete poster");
  // Pinching past the magnification limit and then back should not
  // change either the focal point or the final magnification.
  await page.locator("#more").tap();
  await page.locator("#more").tap();
  await page.locator("#more").tap();
  const nearLimit = await settle();
  const maximum = await page.evaluate(() => limit);
  assert(nearLimit.z < maximum && nearLimit.z + Math.log2(100 / 30) > maximum, "Pinch must cross the limit");
  const span = (d) => [-1, 1].map((s, i) => ({ id: i + 1, x: midpoint.x + s * d, y: midpoint.y }));
  await send("touchStart", span(30));
  for (const d of [40, 60, 80, 100, 80, 60, 40, 30]) {
    await send("touchMove", span(d));
    const expected = Math.min(maximum, nearLimit.z + Math.log2(d / 30));
    assert(Math.abs((await settle()).z - expected) < 0.001, "Pinch failed to track the limit at " + d);
  }
  await send("touchEnd", []);
  sameView(nearLimit, await settle(), "Reversal past the zoom limit");
  await close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await desktop(browser);
    await mobile(browser);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

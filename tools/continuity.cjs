// Follow the same tree addresses in both directions. A steady frame rate
// alone cannot tell us whether an organism disappeared or changed branches.
const { chromium } = require(process.env.PW_PATH || "playwright");
const assert = require("node:assert/strict");
const url = process.argv[2] || require("node:url").pathToFileURL(process.cwd() + "/index.html").href;
const frog = "craugastor-xucanebi";

// BASELINE=1 runs the identical frog sweep against the previous release
// without touching the checkout. The taxon data and image sheets are shared.
async function previousRelease(page) {
  const types = { html: "text/html", css: "text/css", js: "application/javascript" };
  for (const name of ["index.html", "map.js", "motion.js", "app.js", "style.css"]) {
    const body = require("node:child_process").execFileSync("git", ["show", "146c10d:" + name]);
    const contentType = types[name.split(".").at(-1)] + ";charset=utf-8";
    const path = new URL(name, url).pathname;
    await page.route(
      (u) => u.pathname === path,
      (route) => route.fulfill({ body, contentType }),
    );
  }
}

// Check all ranges, including those outside every camera path below. Work
// from the original child links and ordered tips, independently of the DOM.
function inspectTree() {
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  check(order.length === tips.length && new Set(order).size === tips.length, "Duplicate or missing tip");
  for (const n of taxa) {
    check(n.end - n.start === n.size, "Size of " + n.id);
    if (n.leaf) check(order[n.start] === n, "Address of " + n.id);
    else {
      let at = n.start;
      for (const child of n.kids.slice().sort((a, b) => a.start - b.start)) {
        check(child.start === at && child.up === n, "Gap or overlap under " + n.id);
        at = child.end;
      }
      check(at === n.end, "Incomplete children of " + n.id);
    }
  }
  let rows = 0,
    terminal = 0,
    inherited = 0;
  function visit(row, prev) {
    const { lo, hi, n } = row;
    rows++;
    if (!row.samples) fillRow(row, prev);
    const picks = row.samples.filter(Boolean);
    check(
      picks.length === Math.min(columns, hi - lo) && new Set(picks).size === picks.length,
      "Unfilled or duplicate specimen in " + n.id,
    );
    const ancestor = hi - lo === 1 ? order[lo].up : shared(order[lo], order[hi - 1]);
    check(ancestor === n, "Unexpected heading for " + lo + " to " + hi);
    for (const tip of picks) {
      check(
        tip.leaf && tip.start >= lo && tip.start < hi && contains(n, tip),
        "Unrelated specimen " + tip.id + " under " + n.id,
      );
    }
    for (const tip of prev || []) {
      if (tip && tip.start >= lo && tip.start < hi) {
        check(picks.includes(tip), "Lost during subdivision " + tip.id);
        inherited++;
      }
    }
    if (hi - lo === 1) {
      terminal++;
      return;
    }
    const [first, last] = divide(row);
    check(
      first.lo === lo && last.hi === hi && first.hi === last.lo && first.hi > lo && first.hi < hi,
      "Broken split at " + lo + " to " + hi,
    );
    visit(first, row.samples);
    visit(last, row.samples);
  }
  let end = 0;
  for (const b of bands) {
    check(b.lo === end && b.row.lo === end && b.row.hi === b.hi, "Broken overview at " + end);
    visit(b.row);
    end = b.hi;
  }
  check(end === tips.length && terminal === tips.length, "Incomplete coverage");
  return { columns, rows, terminal, inherited };
}

// For each position test the intermediate states of splits as well as the
// settled rows. Read the actual browser rectangles before moving on.
function trace({ target, steps, baseline }) {
  halt();
  if (baseline) circle = false;
  cam = homeCamera();
  setup(false);
  const focal = names[target],
    centre = baseline ? focal.mid : focal.centre;
  const maximum = cameraFor(focal).z;
  const counts = {},
    examples = {},
    snapshots = [];
  let index,
    previous = [],
    checked = 0;
  function issue(type, ...details) {
    counts[type] = (counts[type] || 0) + 1;
    examples[type] ??= [index, +cam.z.toFixed(6), ...details];
  }
  function sample(i) {
    index = i;
    if (!baseline) clearRest();
    cam = { z: (maximum * i) / steps, i: centre, a: 0.5 };
    render(true);
    const all = [...active].map(([key, p]) => ({ n: p.n || key, p }));
    const shown = all.filter(({ p }) => p.alpha > 0.3);
    // Use the same set of portrait identities as the previous renderer.
    const identities = [...new Set(shown.map(({ n }) => n.id))].sort().join("|");
    const geometry = baseline
      ? ""
      : all
          .map(({ n, p }) => [n.id, p.x, p.y, p.alpha].join())
          .sort()
          .join("|");
    return { identities, geometry, shown };
  }
  function headingFor(n, labels) {
    let row = bands.find((b) => n.start < b.hi).row;
    function visible(group) {
      return labels.some(({ n, p }) => n === group && p.y >= 0 && p.y <= h);
    }
    while (row.hi - row.lo > 1) {
      const t = progress(row, pos(row.hi) - pos(row.lo));
      if (t === 0) break;
      const child = row.parts.find((r) => r.lo <= n.start && n.start < r.hi);
      // Either endpoint of a genuine heading transition is valid.
      if (t < 1) return visible(row.n) || visible(child.n);
      row = child;
    }
    return visible(row.n);
  }
  function inspect(shown) {
    const labels = shown.filter(({ n }) => !n.leaf);
    const boxes = [];
    for (const { n, p } of shown) {
      if (p.y < -50 || p.y > h + 50) continue;
      const title = p.cap.querySelector("b")?.textContent.replace(/^†\s*/, "");
      if (p.el.dataset.id !== n.id || p.cap.dataset.id !== n.id || !title?.startsWith(n.sci)) {
        issue("wrongLabel", n.id, title);
      }
      // The portrait and the centre of its heading can cross the screen
      // edge at different times. Check the same central 70% as retention.
      if (n.leaf && p.y > h * 0.15 && p.y < h * 0.85) {
        checked++;
        if (!headingFor(n, labels)) issue("missingHeading", n.id, p.y);
        if (Math.abs(p.y - (oy + specimenY(n))) > 0.1) issue("anchorDrift", n.id, p.y);
      }
      for (const el of [p.el, p.cap]) {
        const rect = el.getBoundingClientRect();
        const { left, right, top, bottom } = rect;
        if (right > w + 1 || left < -1) issue("horizontalClipping", n.id, left, right);
        for (const other of boxes) {
          if (other.p === p) continue;
          const a = other.rect;
          const width = Math.min(right, a.right) - Math.max(left, a.left);
          const height = Math.min(bottom, a.bottom, plotTop + h) - Math.max(top, a.top, plotTop);
          if (width > 1 && height > 1)
            issue(
              "collision",
              n.id,
              other.n.id,
              el.className,
              other.el.className,
              +width.toFixed(1),
              +height.toFixed(1),
            );
        }
        boxes.push({ rect, p, n, el });
      }
    }
  }
  for (let i = 0; i <= steps; i++) {
    const { identities, geometry, shown } = sample(i);
    snapshots.push({ identities, geometry });
    if (i > 0 && i < steps && !shown.some(({ n }) => contains(n, focal))) issue("focalGap");
    if (baseline) continue;
    inspect(shown);
    if (i === steps && !shown.some(({ n }) => n === focal)) issue("missingTarget");
    for (const n of previous) {
      const y = oy + specimenY(n);
      if (y > h * 0.15 && y < h * 0.85 && !shown.some((p) => p.n === n)) issue("lostSpecies", n.id);
    }
    previous = shown.filter(({ n }) => n.leaf).map(({ n }) => n);
  }
  for (let i = steps; i >= 0; i--) {
    const { identities, geometry } = sample(i);
    if (i > 0 && i < steps && identities !== snapshots[i].identities) issue("directionChange");
    if (geometry !== snapshots[i].geometry) issue("positionChange");
  }
  return { target, intermediate: steps - 1, checked, counts, examples };
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const baseline = !!process.env.BASELINE;
  const failed = [];
  try {
    const viewports = [
      [
        1440,
        900,
        [
          [frog, 200],
          ["stegosaurus-stenops", 91],
          ["danaus-plexippus", 93],
          ["quercus-robur", 97],
          ["escherichia-coli", 61],
        ],
      ],
      [2540, 1000, [[frog, 200]]],
      [
        390,
        844,
        [
          [frog, 113],
          ["homo-sapiens", 71],
        ],
      ],
      [844, 390, [["amphiprion-ocellaris", 79]]],
    ];
    for (const [width, height, cases] of viewports) {
      const p = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
      p.on("pageerror", (e) => failed.push(e.message));
      if (baseline && !process.argv[2]) await previousRelease(p);
      await p.goto(url);
      await p.waitForSelector(".pin");
      await p.evaluate(() => document.fonts.ready);
      if (!baseline) console.log(width, height, await p.evaluate(inspectTree));
      for (const motion of ["reduce", "no-preference"]) {
        await p.emulateMedia({ reducedMotion: motion });
        for (const [target, steps] of cases) {
          const result = await p.evaluate(trace, { target, steps, baseline });
          console.log(width, height, motion, result);
          if (baseline) {
            assert.deepEqual(failed, []);
            return;
          }
          if (!result.checked || Object.keys(result.counts).length) failed.push([width, height, target]);
        }
      }
      await p.close();
    }
    assert.deepEqual(failed, [], "Continuity regressions");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

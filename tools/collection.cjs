// node tools/collection.cjs [URL]
// Check every plotted cell in every branch. Then use the actual foreground
// buttons and field notes for a sample of species, including the two ends.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const pw = require(process.env.PW_PATH || "playwright");
const address = process.argv[2] || pathToFileURL(path.resolve(__dirname, "../index.html")).href;

function auditCollections() {
  const check = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  // Derive membership by walking the tree, independently of the intervals
  // and binary searches used to place and find photographic sheets.
  const ordered = [],
    ranges = new Map(),
    ids = new Set();
  function visit(n, parent) {
    check(n.up === parent && names[n.id] === n && !ids.has(n.id), "Invalid tree node " + n.id);
    ids.add(n.id);
    const lo = ordered.length;
    if (n.leaf) ordered.push(n);
    else for (const child of n.kids) visit(child, n);
    check(n.lo === lo && n.hi === ordered.length && n.size === n.hi - n.lo, "Range " + n.id);
    if (!n.leaf) ranges.set(n, { lo, hi: ordered.length });
  }
  visit(life, null);
  check(ordered.length === tips.length && ordered.every((n, i) => n === tips[i]), "Tip order");
  check(new Set(ordered.map((n) => n.sci)).size === ordered.length, "Repeated scientific name");

  let cells = 0,
    headings = 0;
  const summary = {};
  const epsilon = 1e-7;
  for (const [root, range] of ranges) {
    const map = composeCollection(root);
    check(map.root === root && map.width > 0 && map.height > 0, "Collection " + root.id);
    let next = range.lo,
      sheetIndex = 0,
      right = 0;
    // Sheets in a strip are vertically disjoint. Strips are horizontally
    // disjoint. It then suffices to test pairs of cells within each sheet.
    for (const strip of map.strips) {
      check(strip.length && strip[0].x >= right - epsilon, "Strip overlap " + root.id);
      right = strip[0].x + 4;
      let bottom = 0;
      for (const [j, s] of strip.entries()) {
        check(
          s === map.sheets[sheetIndex++] && s.lo === next && s.hi > s.lo && s.hi <= range.hi,
          "Missing or repeated sheet " + root.id + " at " + next,
        );
        check(
          s.x === strip[0].x && s.y >= bottom - epsilon && right <= map.width + epsilon,
          "Sheet overlap " + root.id + " at " + next,
        );
        bottom = s.y + s.height;
        check(
          bottom <= map.height + epsilon && sheetAt(strip, s.y + s.height / 2) === j,
          "Unreachable sheet " + root.id + " at " + next,
        );
        let ancestor = ordered[s.lo].up;
        while (ranges.get(ancestor).hi < s.hi) ancestor = ancestor.up;
        check(
          ancestor === s.branch && ancestor.depth >= root.depth,
          "Wrong common group " + s.branch.id + " at " + next + " in " + root.id,
        );
        headings++;
        const positions = [];
        for (; next < s.hi; next++) {
          const n = ordered[next],
            pos = map.position(n);
          check(pos.sheet === s && map.first(next) === s, "Incorrect sheet for " + n.id);
          // In pitch units, the clickable cell is .96 by 1.08. The heading
          // occupies the first .45 units. Include both the photo and its label.
          check(
            pos.x - 0.48 >= s.x - epsilon &&
              pos.x + 0.48 <= right + epsilon &&
              pos.y - 0.54 >= s.y + 0.45 - epsilon &&
              pos.y + 0.54 <= bottom + epsilon,
            "Outside the sheet or over its heading " + n.id,
          );
          for (const other of positions)
            check(
              Math.abs(pos.x - other.x) >= 0.96 - epsilon || Math.abs(pos.y - other.y) >= 1.08 - epsilon,
              "Overlapping species " + other.id + " and " + n.id,
            );
          positions.push({ x: pos.x, y: pos.y, id: n.id });
          cells++;
        }
      }
    }
    check(next === range.hi && sheetIndex === map.sheets.length, "Incomplete " + root.id);
    if (
      ["life", "mammals", "frogs", "cyano~Nostoc", "daisy~Asteroideae"].includes(root.id) ||
      root === names["craugastor-xucanebi"].up
    )
      summary[root.sci] = next - range.lo;
  }
  return { groups: ranges.size, species: ordered.length, cells, headings, summary };
}

async function probe(page, root, id) {
  const scientificName = await page.evaluate(
    ([group, id]) => {
      const n = names[id],
        g = names[group];
      travel(g, true);
      setField(g, chart.points.get(g));
      cam = bound(fieldDestination(n, 3.6));
      render();
      if (cam.z !== 3.6 || fieldRoot() !== g || !fieldPins.has(n)) throw new Error("Missing in view " + id);
      return n.sci;
    },
    [root, id],
  );
  const button = page.locator('#specimens button[data-id="' + id + '"]');
  await button.waitFor({ state: "visible" });
  assert.equal(await button.count(), 1, id);
  assert.ok((await button.getAttribute("aria-label")).includes(scientificName), id);
  await page.waitForFunction((id) => !!getPreview(names[id], 0), id);
  // A loaded sprite by itself does not prove that the renderer selected
  // the right photograph. Observe the actual source crop and destination.
  const painted = await page.evaluate((id) => {
    const n = names[id],
      p = fieldPins.get(n),
      cell = getPreview(n, 0);
    const rect = p.el.getBoundingClientRect();
    let matches = 0;
    const draw = brush.drawImage;
    brush.drawImage = function (image, x, y, sw, sh, dx, dy, dw, dh) {
      if (
        image === cell.img &&
        x === cell.x &&
        y === cell.y &&
        sw === cell.s &&
        sh === cell.s &&
        dw > 1 &&
        dh > 1 &&
        this.globalAlpha > 0
      ) {
        const cx = plotLeft + dx + dw / 2,
          cy = plotTop + dy + dh / 2;
        if (
          cx > rect.left &&
          cx < rect.right &&
          cy > rect.top &&
          cy < rect.bottom &&
          document.elementFromPoint(cx, cy) === p.el
        )
          matches++;
      }
      return draw.apply(this, arguments);
    };
    try {
      render();
    } finally {
      delete brush.drawImage;
    }
    return matches;
  }, id);
  assert.equal(painted, 1, "Foreground portrait for " + id + " in " + root);
  await button.click();
  const note = page.locator("#notes #noteName");
  await note.waitFor({ state: "visible" });
  assert.equal(await note.textContent(), scientificName, id);
  assert.equal(await page.evaluate(() => selection?.id), id);
  assert.equal(new URL(page.url()).hash.split("?")[0], "#" + id);
  await page.keyboard.press("Escape");
  await note.waitFor({ state: "hidden" });
}

(async () => {
  const engine = process.env.ENGINE || "chromium";
  const browser = await pw[engine].launch(
    process.env.EXE
      ? { executablePath: process.env.EXE }
      : engine === "chromium"
        ? { channel: process.env.CHANNEL || "chrome" }
        : {},
  );
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(15000);
    // The field notes can offer a larger online image. Only the bundled
    // pictures are needed to verify that their identities are preserved.
    await page.route("https://inaturalist-open-data.s3.amazonaws.com/**", (route) => route.abort());
    await page.goto(address);
    await page.waitForSelector("#pins .pin");
    await page.evaluate(() => document.fonts.ready);
    const report = await page.evaluate(auditCollections);
    console.log(engine, report);
    assert.equal(report.species, 56409);
    assert.equal(report.groups, 12003);
    assert.equal(report.summary.Mammalia, 1061);
    assert.equal(report.summary.Anura, 615);
    assert.equal(report.summary.Craugastor, 16);
    assert.equal(report.summary.Nostoc, 2);
    const samples = await page.evaluate(() => {
      const frog = names["craugastor-xucanebi"];
      return [
        ["life", tips[0].id],
        ["life", tips.at(-1).id],
        ["life", tips[Math.floor(tips.length / 2)].id],
        ["life", frog.id],
        ["mammals", "homo-sapiens"],
        ["mammals", "mammuthus-primigenius"],
        ["frogs", frog.id],
        [frog.up.id, frog.id],
        ["cyano~Nostoc", "nostoc-parmelioides"],
      ];
    });
    for (const [group, id] of samples) await probe(page, group, id);
    assert.deepEqual(errors, []);
    console.log("Verified foreground portraits and field notes for", samples.length, "destinations.");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

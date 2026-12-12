// Run with Playwright installed. Optional ENGINE and CHANNEL select the browser.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const pw = require(process.env.PW_PATH || "playwright");
const address = process.argv[2] || pathToFileURL(path.resolve(__dirname, "../index.html")).href;

(async () => {
  const browser = await pw[process.env.ENGINE || "chromium"].launch(
    process.env.CHANNEL ? { channel: process.env.CHANNEL } : {},
  );
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(address);
    const audit = await page.evaluate(() => {
      const invalid = [];
      // This is an independent expectation for rank order, including
      // intermediate ranks. Consecutive ranks may be missing on a path.
      const ranks = (
        "Species Genus Tribe Subfamily Family Superfamily Parvorder Infraorder Suborder " +
        "Order Superorder Infraclass Subclass Class Subphylum Phylum Subkingdom Kingdom Domain Root"
      ).split(" ");
      const seen = new Set();
      let levels = 0,
        unranked = 0;
      for (const n of taxa) {
        const rank = rankOf(n);
        if (rank === "Unranked") unranked++;
        if ((rank === "Species") !== !!n.leaf) invalid.push(n.id);
        if (!n.leaf) continue;
        if (n.source?.period && (!n.extinct || line(n) === n.source.period)) invalid.push(n.id);
        // Include the one-child nodes recovered by Main ranks. A genus
        // must agree with every species, even if its first photo agrees.
        let previous = 0;
        for (let g = n.originalParent || n.up; g; g = g.originalParent || g.up) {
          seen.add(g);
          const r = rankOf(g);
          if (r === "Clade" || r === "Unranked") continue;
          const current = ranks.indexOf(r);
          if (current <= previous || (r === "Genus" && !n.sci.startsWith(g.sci + " ")))
            invalid.push(n.id + " / " + g.id + " (" + r + ")");
          previous = current;
        }
        let total = 0;
        for (let child = n; child.up; child = child.up) {
          const g = child.up,
            count = g.size - child.size;
          if (!count) continue;
          total += count;
          levels++;
          // The ranges on either side of the previous branch are disjoint.
          // Their first and last members must meet the selection at g.
          for (const position of [g.lo, child.lo - 1, child.hi, g.hi - 1]) {
            if (position < g.lo || position >= g.hi || (position >= child.lo && position < child.hi))
              continue;
            if (shared(n, tips[position]) !== g) invalid.push(n.id + " / " + g.id);
          }
        }
        if (total !== tips.length - 1) invalid.push(n.id);
      }
      return { species: tips.length, levels, nodes: taxa.length, sourceGroups: seen.size, unranked, invalid };
    });
    assert.deepEqual(audit.invalid, []);
    console.log(audit);

    // Dictyoptera also occurs as the name of a beetle genus. A shared
    // spelling must not transfer rank or italics to a different branch.
    for (const [id, genus, rank] of [
      ["mantis-religiosa", "Mantis", "Unranked"],
      ["dictyoptera-simplicipes", "Dictyoptera", "Genus"],
    ]) {
      await page.evaluate((id) => showNotes(names[id]), id);
      await page.locator(".kin-open").click();
      const mainGenus = page.locator(".line-rung").filter({ hasText: /^Genus/ });
      assert.equal(await mainGenus.locator(".line-name i").textContent(), genus);
      await page.locator("[data-view=tree]").click();
      const branch = page.locator(".line-rung").filter({ hasText: /Dictyoptera$/ });
      assert.equal(await branch.locator(".line-rank").textContent(), rank);
      assert.equal(await branch.locator("i").count(), rank === "Genus" ? 1 : 0);
      await page.locator("#modal .close").click();
    }

    await page.evaluate(() => showNotes(names["viscum-album"]));
    await page.locator(".kin-open").click();
    const family = page.locator(".line-rung").filter({ hasText: /^Family/ });
    assert.equal(await family.locator(".line-name b").textContent(), "Santalaceae");
    await page.locator("#modal .close").click();

    for (const [width, height, id] of [
      [1440, 900, "homo-sapiens"],
      [390, 844, "panthera-tigris"],
      [320, 560, "tyrannosaurus-rex"],
      [740, 420, "insects"],
      [955, 760, "alcedo-atthis"],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((id) => showNotes(names[id]), id);
      assert.equal(await page.locator(".kin-example").count(), 3);
      await page.locator(".kin-open").click();
      if (id === "homo-sapiens") {
        assert.deepEqual(await page.locator(".line-rank").allTextContents(), [
          "Species",
          "Genus",
          "Family",
          "Order",
          "Class",
          "Phylum",
          "Kingdom",
        ]);
      }
      if (id === "alcedo-atthis") {
        assert.ok((await page.locator(".line-name b").allTextContents()).includes("Alcedo"));
      }
      await page.locator("[data-view=tree]").click();
      assert.equal(await page.locator(".line-rank").last().textContent(), "Root");
      await page.locator("[data-view=kin]").click();
      await page.locator("#route-detail .kin-group").first().click();
      assert.equal(await page.locator("#kin-level").inputValue(), "0");
      const last = (await page.locator("#kin-level option").count()) - 1;
      await page.locator("#kin-level").selectOption({ index: last });
      await page.locator(".kin-stats button").last().click();
      assert.match(await page.locator(".kin-stats").innerText(), /9–/);
      await page.locator(".kin-stats button").first().click();
      assert.match(await page.locator(".kin-stats").innerText(), /1–/);
      for (const selector of ["#notes", "#route-detail", ".kin-results"]) {
        assert.ok(
          await page.locator(selector).evaluate((n) => n.scrollWidth <= n.clientWidth + 1),
          width + "px overflow in " + selector,
        );
      }
      if (id === "homo-sapiens") {
        await page.locator(".kin-results .kin-compare").first().click();
        await page.locator("[data-do=trace]").click();
        assert.ok(await page.locator(".twoRoutes .line-rung").count());
      }
      await page.locator("#modal .close").click();
    }
    assert.deepEqual(errors, []);
    console.log("Lineage, relatives and comparison checks passed.");
  } finally {
    await browser.close();
  }
})();

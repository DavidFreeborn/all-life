// Check the two visible links for every caption with the site's real renderer.
// All inputs are local. Leave pixel decoding to verify_portraits.py.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const pw = require(process.env.PW_PATH || "playwright");
const root = path.resolve(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

(async () => {
  const browser = await pw.chromium.launch({ channel: process.env.CHANNEL || "chrome" });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.route(/^https?:/, (route) => route.abort());
    await page.goto(pathToFileURL(path.join(root, "index.html")).href);
    await page.waitForSelector(".pin");
    const records = JSON.parse(read("records.json"));
    const packets = fs.readdirSync(path.join(root, "plates")).filter((f) => f.endsWith(".js"));
    // Retain source metadata independently of the app's licence conversion.
    // Sending just the captions keeps the browser's memory use bounded.
    const plates = Array.from({ length: packets.length }, (_, i) => {
      const data = read("plates/" + i + ".js").trim();
      const prefix = "addPlate(" + i + ",";
      assert(data.startsWith(prefix) && data.endsWith(");"));
      return JSON.parse(data.slice(prefix.length, -2)).map((row) => row.slice(0, 4));
    });
    const report = await page.evaluate(
      async ({ records, plates }) => {
        const caption = document.createElement("figcaption");
        const licences = {
          "cc-by": ["CC BY 4.0", "licenses/by/4.0/"],
          "cc-by-sa": ["CC BY-SA 4.0", "licenses/by-sa/4.0/"],
          cc0: ["CC0 1.0", "publicdomain/zero/1.0/"],
        };
        const check = (p, source, name, licence, terms) => {
          caption.innerHTML = sourceCredit(p);
          const [author, rights] = caption.querySelectorAll("a");
          if (
            caption.childElementCount !== 3 ||
            caption.querySelectorAll("a").length !== 2 ||
            author.getAttribute("href") !== source ||
            rights.getAttribute("href") !== terms ||
            !name ||
            author.textContent !== name ||
            rights.textContent !== licence ||
            /CC[ -]BY|rights reserved|uploaded by/i.test(author.textContent)
          ) {
            throw Error(source + " expected " + name + " · " + licence + ", got " + caption.innerHTML);
          }
        };
        // An uploader can differ from the photographer. Names and publication
        // details may contain punctuation that needs escaping in the caption.
        const example = {
          source: "https://example.org/photo",
          license: "CC BY 4.0",
          terms: "https://creativecommons.org/licenses/by/4.0/",
        };
        const authors = "A. Smith, B. Lee & <team>";
        const distinct = {
          ...example,
          credit: "(c) " + authors + ", some rights reserved (CC BY), uploaded by C. Tan",
        };
        caption.innerHTML = sourceCredit(distinct);
        if (caption.querySelector("a").textContent !== "© " + authors + ", uploaded by C. Tan")
          throw Error("Distinct photographer and uploader were lost");
        const institution = "© A. Smith, Natural History Museum (CC BY)";
        caption.innerHTML = sourceCredit({ ...example, credit: institution });
        if (caption.querySelector("a").textContent !== institution)
          throw Error("Institution lost from the photographer’s attribution");

        let commons = 0,
          field = 0,
          anonymous = 0;
        for (const n of tips) {
          if (n.source) {
            const r = records[n.sci];
            const name = r.credit
              .replace(/^\(c\) /, "© ")
              .replace(/, some rights reserved \(CC BY\)$| \/ CC-BY-SA-3\.0$| , License CC BY-SA$/, "");
            check(await readPortrait(n), r.source, name, r.license, r.terms);
            commons++;
            continue;
          }
          const key = Math.floor(n.field / 16);
          const [photo, code, raw] = plates[key][n.field % 16];
          const [licence, path] = licences[code];
          if (n.im !== photo) throw Error("Wrong photo for " + n.sci);
          memory.set(key, { loaded: true, content: Promise.resolve(plates[key]) });
          const p = await readPortrait(n);
          memory.delete(key);
          // Recover the credited person's complete name from the source,
          // independently of the caption's formatting rules.
          let name = raw.replace(/\s+/g, " ").trim();
          if (code === "cc0") {
            if (name === "no rights reserved") {
              name = "Original photo";
              anonymous++;
            } else name = name.split(/, (?:uploaded by|publiées par|yükleyen:|загрузил|subido por) /)[1];
          } else if (name.startsWith("© ")) {
            name = name.slice(0, name.lastIndexOf(" (CC "));
          } else {
            const holder = name
              .split("(c) ")[1]
              .split(/, [^,]+ \(CC |，保留/)[0]
              .trim();
            name = "© " + holder;
          }
          check(
            p,
            "https://www.inaturalist.org/photos/" + photo,
            name,
            licence,
            "https://creativecommons.org/" + path,
          );
          field++;
        }
        return { commons, field, anonymous };
      },
      { records, plates },
    );
    assert.deepEqual(errors, []);
    assert.equal(report.commons, Object.keys(records).length);
    assert.equal(
      report.field,
      plates.reduce((sum, rows) => sum + rows.length, 0),
    );
    console.log("Verified source and licence links for every portrait", report);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

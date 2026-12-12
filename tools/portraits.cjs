// Build local, individually credited previews from the open iNaturalist photo collection.
// Run with Node 22+, sharp and the two input indexes in .work.
const fs = require("node:fs"),
  sharp = require("sharp"),
  { DatabaseSync } = require("node:sqlite");
const lookup = new DatabaseSync(".work/names.db", { readOnly: true }).prepare(
  "SELECT anchor FROM species WHERE name=?",
);
const limit = Number(process.argv[2] || 50000),
  rounds = Number(process.argv[3] || 1);
const seen = new Set(),
  done = new Set(),
  portraits = ".work/thumbs/";
fs.mkdirSync(portraits, { recursive: true });
const wait = (t) => new Promise((r) => setTimeout(r, t));
let bytes = 0,
  errors = 0,
  count = 0;
async function read(s, v) {
  if (
    !/^(cc-by|cc0|cc-by-sa)$/.test(v.license) ||
    !v.credit ||
    !Number.isSafeInteger(+v.photo) ||
    !v.url.startsWith("https://inaturalist-open-data.s3.amazonaws.com/photos/" + v.photo + "/medium.") ||
    !lookup.get(s)
  )
    return;
  const f = portraits + v.photo + ".webp";
  if (fs.existsSync(f)) {
    done.add(s);
    return;
  }
  for (let i = 0; i < 2; i++)
    try {
      const r = await fetch(v.url.replace("/medium.", "/small."), {
        signal: AbortSignal.timeout(14000),
        redirect: "error",
      });
      if (!r.ok) throw Error(r.status);
      const buf = Buffer.from(await r.arrayBuffer());
      const src = sharp(buf, { limitInputPixels: 5000000 });
      const m = await src.metadata();
      if (Math.min(m.width, m.height) < 95) return;
      const web = await src
        .resize(215, 215, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 77, effort: 3 })
        .toBuffer();
      fs.writeFileSync(f, web);
      done.add(s);
      bytes += web.length;
      if (++count % 500 === 0) console.log(new Date().toISOString(), count, bytes, errors);
      return;
    } catch (e) {
      if (errors++ < 6) console.log(v.url, e.cause || e.message);
      await wait(450);
    }
}
(async () => {
  for (let k = 0; k < rounds && done.size < limit; k++) {
    let list = [];
    for (const src of [".work/photos.json", ".work/bulk/photos.json"]) {
      if (process.argv.includes("--primary") && src.includes("bulk")) continue;
      if (!fs.existsSync(src)) continue;
      const data = JSON.parse(fs.readFileSync(src, "utf8"));
      for (let [s, v] of Object.entries(data)) {
        if (seen.has(v.photo) || done.has(s)) continue;
        seen.add(v.photo);
        list.push([s, v]);
      }
    }
    let j = 0;
    await Promise.all(
      Array.from({ length: 16 }, async () => {
        while (j < list.length && done.size < limit) {
          const [s, v] = list[j++];
          if (!done.has(s)) await read(s, v);
        }
      }),
    );
    console.log("Cached", done.size, count, bytes, errors);
    if (errors > 100 && count < 25) break;
    if (k < rounds - 1 && done.size < limit) await wait(4500);
  }
})();

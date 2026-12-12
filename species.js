"use strict";
// A single ordered list of tips underlies the map, search, gallery and comparisons.
const fmt = (n) => n.toLocaleString("en-GB"),
  tips = [],
  taxa = [],
  series = new Map();
const contains = (g, n) => g.lo <= n.lo && g.hi >= n.hi;
function lineage(n) {
  let out = [];
  for (; n; n = n.up) out.unshift(n);
  return out;
}
function shared(a, b) {
  while (!contains(a, b)) a = a.up;
  return a;
}
function attach(id, n, parent) {
  n.id = id;
  n.kids = [];
  n.up = parent;
  n.colour = colour[id] || parent?.colour;
  names[id] = n;
  parent?.kids.push(n);
}
function join(parent, trail) {
  for (let tax of trail.split("/")) {
    if (!tax || tax === parent.sci) continue;
    let key = parent.id + "~" + tax;
    if (!series.has(key)) {
      let sub = { name: tax, sci: tax, added: true };
      attach(key, sub, parent);
      series.set(key, sub);
    }
    parent = series.get(key);
  }
  return parent;
}
for (let [id, n] of Object.entries(names)) {
  if (!n.source) attach(id, n, names[n.parent]);
}
for (let [id, n] of Object.entries(names)) {
  if (!n.source) continue;
  let r = register.links[id],
    k = names[n.parent];
  n.leaf = true;
  n.extinct = !!n.source.period;
  n.weight = 1e8;
  n.ref = r?.[2];
  attach(id, n, r && register.spine[r[0]] === n.parent ? join(k, r[1]) : k);
}
for (const [i, [k, trail, sci, label, ott, taxon, photo, pop]] of field.entries()) {
  const id = sci.toLowerCase().replace(" ", "-");
  attach(
    id,
    { sci, name: label || sci, ref: ott, inat: taxon, field: i, im: photo, leaf: true, weight: pop },
    join(names[k], trail),
  );
}
window.field = null;
function indexTree(n, parent, depth) {
  n.originalParent = n.up;
  // Keep every named branching point. A single remaining child adds no fork.
  if (n.added && n.kids.length === 1) {
    delete names[n.id];
    return indexTree(n.kids[0], parent, depth);
  }
  n.up = parent;
  n.depth = depth;
  n.lo = tips.length;
  taxa.push(n);
  if (n.leaf) {
    tips.push(n);
    n.rep = n;
    n.ids = [n.id];
  } else {
    n.kids = n.kids.map((k) => indexTree(k, n, depth + 1));
    n.extinct = n.kids.every((k) => k.extinct);
    const reps = n.kids.map((k) => k.rep).sort((a, b) => b.weight - a.weight);
    n.ids = plateIds[n.id] || reps.slice(0, 3).map((k) => k.id);
    n.rep = names[n.ids[0]];
    n.weight = n.rep.weight;
  }
  n.hi = tips.length;
  n.size = n.hi - n.lo;
  n.mid = (n.hi + n.lo) / 2;
  n.key = flat(
    [n.name, n.sci, aliases[n.id] || "", n.source?.family || "", n.source?.order || ""].join(" "),
  );
  n.first = flat(n.name);
  return n;
}
indexTree(life, null, 0);
// Identify otherwise unnamed forks by two descendants whose paths join
// there. Keep the original English description searchable. These pairs
// identify a branch in this edition, not a proposed taxonomic name.
const branchPairs = {
  cycad: ["ginkgo-biloba", "cycas-revoluta"],
  conifers: ["pine", "cypress"],
  restflowers: ["nymphaea-alba", "mesangio"],
  core: ["rosids", "asterids"],
  whaleline: ["pakicetus-inachus", "whales"],
  neanderkin: ["homo-sapiens", "homo-neanderthalensis"],
  tigercats: ["panthera-tigris", "panthera-uncia"],
  lioncats: ["panthera-leo", "panthera-onca"],
  lions: ["panthera-leo", "panthera-spelaea"],
};
for (const [id, pair] of Object.entries(branchPairs)) {
  const n = names[id];
  n.pair = pair.map((key) => names[key]);
  if (shared(...n.pair) !== n) throw Error("Check the illustrated fork for " + id);
  const [a, b] = n.pair;
  const second =
    b.leaf && b.sci.split(" ")[0] === a.sci.split(" ")[0] ? b.sci[0] + ". " + b.sci.split(" ")[1] : b.sci;
  n.sci = a.sci + " + " + second;
  n.key += " " + flat(a.sci + " " + b.sci);
}
// A grouped portrait must differ from every other group at thumbnail size.
const covers = new Set(Object.values(plateIds).map((ids) => ids.slice(0, 3).join()));
for (const n of taxa)
  if (n.added) {
    if (covers.has(n.ids.join())) {
      const alternate = tips.slice(n.lo, n.hi).find((k) => !n.ids.includes(k.id));
      if (alternate) n.ids[0] = alternate.id;
      else n.ids.reverse();
    }
    if (covers.has(n.ids.join())) throw Error("Duplicate plate " + n.id);
    covers.add(n.ids.join());
  }
series.clear();
const featured = taxa.slice().sort((a, b) => b.weight - a.weight);
const extinct = tips.filter((n) => n.extinct);
const folders = "plates/";
const memory = new Map();
function addPlate(key, rows) {
  const entry = memory.get(key);
  if (entry) {
    entry.receive(rows);
    entry.loaded = true;
  }
}
function readPortrait(n) {
  if (n.source) return Promise.resolve({ url: "assets/" + n.id + ".webp", ...n.source });
  let key = Math.floor(n.field / 16);
  if (!memory.has(key)) {
    let entry = {};
    entry.content = new Promise((resolve, reject) => {
      entry.receive = resolve;
      entry.fail = reject;
    });
    memory.set(key, entry);
    const js = document.createElement("script");
    js.src = folders + key + ".js";
    js.onload = () => js.remove();
    js.onerror = () => {
      memory.delete(key);
      js.remove();
      entry.fail(Error("Portrait packet unavailable"));
    };
    document.head.append(js);
    if (memory.size > 72)
      for (let [k, m] of memory)
        if (m.loaded) {
          memory.delete(k);
          break;
        }
  }
  return memory.get(key).content.then((rows) => {
    const [photo, license, credit, ext, base] = rows[n.field % 16];
    if (photo !== n.im) throw Error("Portrait mismatch");
    const cc0 = license === "cc0",
      by = license === "cc-by";
    return {
      url: "data:image/webp;base64," + base,
      large: "https://inaturalist-open-data.s3.amazonaws.com/photos/" + photo + "/medium." + ext,
      source: "https://www.inaturalist.org/photos/" + photo,
      credit,
      license: cc0 ? "CC0 1.0" : by ? "CC BY 4.0" : "CC BY-SA 4.0",
      terms:
        "https://creativecommons.org/" +
        (cc0 ? "publicdomain/zero/1.0/" : by ? "licenses/by/4.0/" : "licenses/by-sa/4.0/"),
    };
  });
}
function thumbnail(n, big = false) {
  if (!n.leaf && plateIds[n.id]) return plate(n.id);
  if (!n.leaf) {
    const grid = document.createElement("span");
    grid.className = "mix count" + n.ids.length;
    for (let k of n.ids) grid.append(thumbnail(names[k], big));
    return grid;
  }
  const img = new Image();
  img.draggable = false;
  img.alt = [label(n), line(n)].filter(Boolean).join(", ");
  img.style.objectPosition = focalPoints[n.id] || "50% 50%";
  if (n.source) {
    img.src = "assets/" + n.id + ".webp";
    return img;
  }
  readPortrait(n)
    .then((info) => {
      img.src = info.url;
      if (big) {
        const hi = new Image();
        hi.onload = () => {
          img.src = hi.src;
        };
        hi.src = info.large;
      }
    })
    .catch(() => {
      img.src = "https://inaturalist-open-data.s3.amazonaws.com/photos/" + n.im + "/medium.jpg";
    });
  return img;
}
// Use one convention for names on the map, in lists and in the field notes.
// Leave the second line empty rather than replacing it with a parent or date.
function line(n) {
  if (!n.name || n.name.toLowerCase() === n.sci.toLowerCase()) return "";
  if (n.leaf && n.extinct && n.name === n.sci.split(" ")[0]) return "";
  return n.name;
}
function picture(el, n, big) {
  el.replaceChildren(thumbnail(n, big));
}
function label(n) {
  return (n.extinct ? "† " : "") + n.sci;
}
function isItalic(n) {
  return n.leaf || window.rankOf?.(n) === "Genus";
}
function scientific(n, mark = true) {
  if (n.pair)
    return n.sci
      .split(" + ")
      .map((s, i) => (isItalic(n.pair[i]) ? "<i>" + esc(s) + "</i>" : esc(s)))
      .join(" + ");
  const name = esc(n.sci);
  return (mark && n.extinct ? "†\u202f" : "") + (isItalic(n) ? "<i>" + name + "</i>" : name);
}

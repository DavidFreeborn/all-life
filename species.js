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
  img.alt = n.name;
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
const line = (n) =>
  n.leaf
    ? n.extinct
      ? n.source.period
      : n.name === n.sci
        ? n.up?.name || ""
        : n.sci
    : fmt(n.size) + " species";
function picture(el, n, big) {
  el.replaceChildren(thumbnail(n, big));
}
function label(n) {
  return (n.extinct ? "† " : "") + title(n);
}

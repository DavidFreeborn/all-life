"use strict";
// One coordinate system per illustrated tree. The catalogue, image sheets
// and biological lineage always use their original tree order.
const ease = (t) => t * t * (3 - 2 * t);
const ramp = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
const mix = (a, b, t) => a + (b - a) * t;
const swatches = {
  chlorophytes: "#84d1ad",
  bryophytes: "#85cab3",
  gymno: "#87d2a6",
  seed: "#afd789",
  asparagales: "#9ee0ce",
  commelinids: "#aedb8a",
  conifers: "#96d3b2",
  ferns: "#67ceb0",
  lycophytes: "#85bda7",
  monocots: "#b7e28c",
  grasses: "#ccdf7d",
  asterids: "#ffce78",
  rosids: "#f6b2b5",
  magnoliids: "#bfe699",
  caryophyllales: "#f5b68f",
  "frogs~Neobatrachia~Hyloidea": "#c1e18e",
  "frogs~Neobatrachia~Ranoidea": "#99d6f9",
  "frogs~Neobatrachia~Microhyloidea": "#e1bfef",
  "frogs~Neobatrachia~Myobatrachoidea~Myobatrachidae": "#f3c484",
  palaeo: "#e6ca85",
  fowl: "#a1d998",
  ducks: "#85d8cd",
  landfowl: "#cae18c",
  swift: "#e2a8ee",
  shore: "#9cccef",
  waterbirds: "#7fd0dc",
  pigeons: "#c3b6ef",
  landbirds: "#f6c46e",
  corac: "#87d7c0",
  pic: "#f8a07f",
  parrots: "#a4dd87",
  passerines: "#f2afc6",
  corvids: "#c3b0ec",
  dragonflies: "#86cce8",
  poly: "#addc8c",
  hemiptera: "#f3a27e",
  hymenoptera: "#ffd56d",
  beetles: "#66ddbf",
  flies: "#bad6f2",
  lepidoptera: "#e9a4e1",
  molluscs: "#eeabcc",
  spiders: "#deacda",
  chelicerates: "#c7a6df",
  echino: "#7bdabd",
  turtles: "#f7d997",
  squamates: "#e7bb8b",
  snakes: "#eac265",
  archosaurs: "#f58e77",
  frogs: "#76dabb",
  salamanders: "#9cd3f8",
  life: "#d6e8df",
  bacteria: "#93cec4",
  archaea: "#8ac4c2",
  eukaryotes: "#b4d3de",
  plastids: "#99d594",
  land: "#a6d983",
  flowers: "#c0df79",
  eudicots: "#e1db79",
  fungi: "#f3c484",
  sac: "#eba675",
  club: "#f1ce8c",
  animals: "#83d3dc",
  proto: "#d4abec",
  arthropods: "#c5a9ef",
  insects: "#ddacf1",
  vertebrates: "#8cccec",
  amphibians: "#66ddbf",
  rayfins: "#89c7f8",
  amniotes: "#acceda",
  reptiles: "#f59e85",
  dinosaurs: "#ffa689",
  birds: "#ffbca1",
  synapsids: "#f8d36a",
  monotremes: "#e5c490",
  marsupials: "#ffa782",
  primates: "#ffd871",
  carnivora: "#f5a581",
  even: "#89d8d5",
  odd: "#b2dfe1",
  bats: "#e8aff3",
  afro: "#9dd69e",
  xenarthra: "#c2e198",
  glires: "#fcbe75",
};
function pigment(n) {
  for (let k = n; k; k = k.up) if (swatches[k.id]) return swatches[k.id];
}
function plainName(n) {
  return familiarNames[n.id] || (n.pair ? title(n) : n.sci);
}
// Every short caption on a poster should work as a search term.
function indexCaption(id, text) {
  if (!text) return;
  const n = names[id],
    alias = flat(text.replaceAll("-\n", "-").replaceAll("\n", " "));
  if (!alias || !n) return;
  (n.captions ??= new Set()).add(alias);
  if (!n.key.includes(alias)) n.key += " " + alias;
}
for (const [id, text] of Object.entries(familiarNames)) indexCaption(id, text);
for (const poster of [
  lifeChart,
  pocketChart,
  shortChart,
  mammalChart,
  pocketMammals,
  frogsChart,
  insectsChart,
  animalsChart,
  birdsChart,
  plantsChart,
]) {
  for (const [id, , , , text] of poster) indexCaption(id, text);
}
const preferred = new Map();
for (const [key, list] of Object.entries({ ...specimens, ...moreSpecimens })) {
  for (const [i, id] of list.split(/\s+/).entries()) {
    const n = names[id];
    if (n) preferred.set(n, Math.max(preferred.get(n) || 0, 40 - i * 2));
  }
}
const featuredSets = {
  holo: "salpingoeca-rosetta aplysina-fistularis mnemiopsis-leidyi aurelia-aurita octopus-vulgaris danaus-plexippus asterias-rubens amphiprion-ocellaris alcedo-atthis homo-sapiens maratus-volans agalychnis-callidryas panthera-tigris",
  synapsids:
    "dimetrodon-grandis lystrosaurus-murrayi ornithorhynchus-anatinus phascolarctos-cinereus elephas-maximus homo-sapiens orcinus-orca sciurus-vulgaris panthera-tigris bradypus-variegatus",
  therapsids:
    "lystrosaurus-murrayi ornithorhynchus-anatinus phascolarctos-cinereus elephas-maximus homo-sapiens orcinus-orca sciurus-vulgaris panthera-tigris bradypus-variegatus desmodus-rotundus",
  animals:
    "aplysina-fistularis aurelia-aurita octopus-vulgaris cornu-aspersum asterias-rubens maratus-volans grapsus-grapsus danaus-plexippus apis-mellifera amphiprion-ocellaris carcharodon-carcharias agalychnis-callidryas chelonia-mydas tyrannosaurus-rex alcedo-atthis homo-sapiens orcinus-orca panthera-tigris",
  vertebrates:
    "petromyzon-marinus carcharodon-carcharias mobula-birostris amphiprion-ocellaris mola-mola latimeria-chalumnae agalychnis-callidryas ambystoma-mexicanum morelia-viridis chelonia-mydas tyrannosaurus-rex alcedo-atthis aptenodytes-forsteri ornithorhynchus-anatinus homo-sapiens panthera-tigris orcinus-orca",
  eukaryotes:
    "amoeba-proteus euglena-gracilis stentor-coeruleus macrocystis-pyrifera volvox-carteri ginkgo-biloba quercus-robur helianthus-annuus amanita-muscaria morchella-esculenta aurelia-aurita octopus-vulgaris maratus-volans danaus-plexippus amphiprion-ocellaris agalychnis-callidryas alcedo-atthis panthera-tigris homo-sapiens",
  tetrapods:
    "agalychnis-callidryas bufo-bufo ambystoma-mexicanum morelia-viridis chelonia-mydas crocodylus-niloticus pteranodon-longiceps tyrannosaurus-rex triceratops-horridus alcedo-atthis aptenodytes-forsteri ornithorhynchus-anatinus phascolarctos-cinereus homo-sapiens panthera-tigris orcinus-orca",
  reptiles:
    "morelia-viridis chamaeleo-calyptratus chelonia-mydas crocodylus-niloticus stegosaurus-stenops tyrannosaurus-rex triceratops-horridus pteranodon-longiceps alcedo-atthis aptenodytes-forsteri tyto-alba pavo-cristatus",
};
function chooseSamples(root, count, first) {
  if (root.size <= count) return tips.slice(root.lo, root.hi);
  const picks = first ? [first] : [];
  const own = (featuredSets[root.id] || moreSpecimens[root.id] || specimens[root.id] || "").split(" ");
  const pool = [];
  for (let i = root.lo; i < root.hi; i++) {
    const n = tips[i];
    const j = own.indexOf(n.id);
    // Retain the curated species, plus a regular sample across the entire
    // order. This bounds the cost of choosing varied examples for a kingdom.
    if (
      root.size > 1000 &&
      j < 0 &&
      !preferred.has(n) &&
      !n.source &&
      (i - root.lo) % Math.ceil(root.size / 720) !== 0
    )
      continue;
    pool.push({
      n,
      score: j >= 0 ? 250 - j * 3 : (preferred.get(n) || 0) + (n.source ? 12 : 0) + Math.log(1 + n.weight),
      distance: root.size,
    });
  }
  while (picks.length < count) {
    let score = -Infinity,
      next = null;
    const last = picks.at(-1);
    for (const p of pool) {
      if (p.distance === 0) continue;
      if (p.n === last) {
        p.distance = 0;
        continue;
      }
      if (last) p.distance = Math.min(p.distance, shared(p.n, last).size);
      const value = p.score + 10 * Math.log2(1 + p.distance);
      if (value > score) {
        score = value;
        next = p.n;
      }
    }
    picks.push(next);
  }
  return picks.sort((a, b) => a.lo - b.lo);
}
function wrapWords(s, len = 12) {
  let lines = [""];
  for (const word of s.split(" ")) {
    if (lines.at(-1) && lines.at(-1).length + word.length >= len) lines.push(word);
    else lines[lines.length - 1] += (lines.at(-1) ? " " : "") + word;
  }
  return lines.join("\n");
}
// Construct the minimal subtree connecting the selected tips. A unary
// stem can be shortened. Only a real shared ancestor may form a fork.
function skeleton(root, leaves) {
  function build(n, subset) {
    if (n.leaf) return { n, kids: [], size: 1, depth: 0 };
    const kids = [];
    for (const k of n.kids) {
      const set = subset.filter((t) => contains(k, t));
      if (set.length) kids.push(build(k, set));
    }
    if (n !== root && kids.length === 1) return kids[0];
    return { n, kids, size: subset.length, depth: 1 + Math.max(...kids.map((k) => k.depth)) };
  }
  return build(root, leaves);
}
function speciesTitle(n) {
  return line(n) || (n.extinct && n.name && n.name === n.sci.split(" ")[0] ? n.name : n.sci);
}
function branchChart(root, narrow, first, count) {
  const subset = chooseSamples(root, count, first);
  const tree = skeleton(root, subset);
  const draw = [];
  // The stem follows the largest branch upwards. Smaller branches
  // alternate sides, with a strip of paper for each group of portraits.
  let stem = tree;
  const trunk = [tree];
  while (stem.kids.length && Math.max(...stem.kids.map((k) => k.size)) > Math.max(1, subset.length * 0.45)) {
    stem = stem.kids.reduce((a, b) => (a.size > b.size ? a : b));
    trunk.push(stem);
  }
  const sides = [[], []],
    heights = [0, 0];
  for (const [i, b] of trunk.entries()) {
    const sorted = b.kids.filter((d) => d !== trunk[i + 1]).sort((a, b) => b.size - a.size);
    for (const d of sorted) {
      const j = heights[0] <= heights[1] ? 0 : 1;
      sides[j].push({ d, parent: b });
      heights[j] += d.size;
    }
  }
  const span = Math.max(...heights);
  const depth = Math.max(1, ...sides.flat().map(({ d }) => d.depth));
  const width = narrow ? 640 : 1560,
    height = narrow ? 1050 : 840;
  const mid = width / 2;
  const pitch = Math.min((height - 34) / span, narrow ? 216 : subset.length <= 6 ? 242 : 168);
  const reach = Math.min(mid - (narrow ? 90 : 177), 288 + depth * 115);
  const stride = Math.min(170, (reach - (narrow ? 90 : 105)) / depth);
  const scale = Math.min(1.18, pitch / 71, stride / 92);
  function point(b, x, y, r) {
    b.x = x;
    b.y = y;
    const n = b.n;
    draw.push([n.id, x, y, r, wrapWords(plainName(n), 11)]);
  }
  function branch(b, y, sign) {
    const cy = y + (pitch * b.size) / 2,
      d = b.depth;
    const nx = mid + sign * (reach - stride * d);
    if (!d) {
      const name = wrapWords(speciesTitle(b.n), narrow ? 15 : 18);
      const radius = Math.min(
        narrow ? 40 : subset.length <= 6 ? 76 : 52,
        pitch * 0.366,
        b.n.up !== root ? Math.max(16, stride * 0.47) : 90,
      );
      const xpos = nx;
      draw.push([b.n.id, xpos, cy, radius, name, sign === 1 ? "r" : "l"]);
      return;
    }
    point(b, nx, cy, Math.min(46, scale * 38));
    for (const k of b.kids) {
      branch(k, y, sign);
      y += pitch * k.size;
    }
  }
  for (const [j, list] of sides.entries()) {
    let y = (height + heights[j] * pitch) / 2;
    for (const { d, parent } of list) {
      y -= pitch * d.size;
      (parent.connections ||= []).push(y + (d.size * pitch) / 2);
      branch(d, y, j === 1 ? 1 : -1);
    }
  }
  const centre = height / 2;
  let last = height - 57;
  for (const [i, b] of trunk.entries()) {
    const ys = b.connections || [];
    const step = Math.min(116, (height - 132) / Math.max(1, trunk.length - 1));
    const dy = (trunk.length - 1 - i) * step + 60;
    const position = ys.length ? ys.reduce((t, v) => t + v, 0) / ys.length : centre;
    const y = clamp(position, dy, last);
    point(b, mid, y, Math.min(i === 0 ? 54 : 42, step * 0.44));
    last = y - step;
  }
  return { draw, width, height };
}
// Two portraits share a single fork. Name intermediate groups along
// each arm, in order, reserving the full paths for the comparison notes.
function pairChart(root, narrow, pair) {
  const width = narrow ? 560 : 1360,
    height = narrow ? 880 : 800;
  const centre = width / 2,
    rootY = height - (narrow ? 82 : 106),
    tipY = narrow ? 171 : 110;
  const draw = [[root.id, centre, rootY, narrow ? 66 : 87, wrapWords(plainName(root), 13)]];
  for (const [j, n] of pair.entries()) {
    const x = centre + (j ? 1 : -1) * (narrow ? 140 : 360);
    const path = lineage(n).slice(root.depth + 1, -1);
    // Prefer familiar landmarks shared with the main posters so that a
    // comparison is easy to recognise when returning to the larger chart.
    const stops = path
      .map((g, i) => ({
        g,
        i,
        score:
          (lifeChart.some(([id, , , , text]) => text && id === g.id) ? 9 : 0) +
          ({ Class: 8, Order: 6, Family: 5, Genus: 4, Kingdom: 5, Phylum: 6 }[rankOf(g)] || 0) +
          (familiarNames[g.id] ? 3 : 0),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .sort((a, b) => a.i - b.i);
    const count = stops.length;
    for (let i = 1; i <= count; i++) {
      const fraction = i / (count + 1);
      const g = stops[i - 1].g;
      draw.push([
        g.id,
        mix(centre, x, Math.min(1, 2 * fraction)),
        mix(rootY, tipY, fraction),
        narrow ? 54 : 64,
        wrapWords(plainName(g), 12),
      ]);
    }
    draw.push([
      n.id,
      x,
      tipY,
      narrow ? 60 : 74,
      wrapWords(speciesTitle(n), 15),
      narrow ? "t" : j ? "r" : "l",
    ]);
  }
  return { draw, width, height };
}
// Omitted intermediate ancestors remain on the hover path. The
// coordinates are illustration choices, never measurements of time.
function makeChart(root, narrow, first, pair, compact = false) {
  let art;
  if (pair) art = pairChart(root, narrow, pair);
  else if (!first && root === life)
    art = compact
      ? { draw: shortChart, width: 970, height: 440 }
      : narrow
        ? { draw: pocketChart, width: 520, height: 900 }
        : { draw: lifeChart, width: 1560, height: 840 };
  else if (!first && root === names.mammals && narrow) art = { draw: pocketMammals, width: 520, height: 900 };
  else if (!first && !narrow) {
    const draw = {
      animals: animalsChart,
      mammals: mammalChart,
      frogs: frogsChart,
      birds: birdsChart,
      insects: insectsChart,
      green: plantsChart,
    }[root.id];
    if (draw) art = { draw, width: 1560, height: 840 };
  }
  if (art) return connect(root, narrow, compact, first, pair, art);
  // Depth varies enormously. If a branch would run behind another node,
  // try a less crowded selection before composing the secondary detail.
  const max = Math.min(root.size, narrow ? 10 : 20);
  for (let count = max; count > 0; count--) {
    const result = connect(root, narrow, compact, first, pair, branchChart(root, narrow, first, count));
    if (count <= 2 || separate(result)) return result;
  }
}
function separate(scene) {
  const all = [...scene.points.values()];
  for (const a of all) {
    for (const b of all) {
      if (a === b) continue;
      if (a.parent && b.parent && crosses(a, a.parent, b, b.parent)) return false;
      if (a.parent && a.parent !== b) {
        const distance = lineDistance(b, a, a.parent);
        if (distance < b.r + 2) {
          if (distance < (b.n.leaf ? 16 : 10)) return false;
          b.r = distance - 2;
        }
      }
      const length = Math.hypot(a.x - b.x, a.y - b.y);
      if (length < a.r + b.r + 3) {
        const scale = (length - 3) / (a.r + b.r);
        if (scale < 0.59) return false;
        a.r *= scale;
        b.r *= scale;
      }
    }
  }
  for (const a of all) {
    if (!a.n.leaf && a.r < 19 && a.n !== scene.root) {
      a.r = 6;
      a.text = null;
    }
  }
  return true;
}
function connect(root, narrow, compact, first, pair, art) {
  const points = new Map();
  for (const [id, x, y, r, text, side] of art.draw) {
    const n = names[id];
    if (!n || !contains(root, n) || points.has(n))
      throw Error("Check chart entry " + id + " under " + root.id);
    const ink = pair ? (n === root ? "#8be0bd" : contains(n, pair[0]) ? "#88dcff" : "#ffb989") : pigment(n);
    points.set(n, { n, x, y, r, text, side, ink, kids: [] });
  }
  for (const [n, p] of points) {
    if (n === root) continue;
    let k = n.up;
    while (k && !points.has(k)) k = k.up;
    const parent = points.get(k);
    p.parent = parent;
    parent.kids.push(p);
  }
  return { root, narrow, compact, first, pair, points, width: art.width, height: art.height };
}

// All clearances are computed once, in paper coordinates. A camera move
// cannot change which side of a specimen its name belongs on.
function distanceToPoint(p, b) {
  return Math.hypot(p.x - clamp(p.x, b.x, b.a), p.y - clamp(p.y, b.y, b.b));
}
function lineHits(a, b, box, pad = 3) {
  let lo = 0,
    hi = 1;
  for (const [u, v, min, max] of [
    [a.x, b.x, box.x - pad, box.a + pad],
    [a.y, b.y, box.y - pad, box.b + pad],
  ]) {
    if (Math.abs(v - u) < 1e-8) {
      if (u < min || u > max) return false;
      continue;
    }
    const p = (min - u) / (v - u),
      q = (max - u) / (v - u);
    lo = Math.max(lo, Math.min(p, q));
    hi = Math.min(hi, Math.max(p, q));
    if (lo > hi) return false;
  }
  return true;
}
const vicinity = {
  r: [1, 0],
  l: [-1, 0],
  b: [0, 1],
  t: [0, -1],
  tr: [0.76, -0.76],
  tl: [-0.76, -0.76],
  br: [0.76, 0.76],
  bl: [-0.76, 0.76],
};
function captionSite(p, side, f, w, h) {
  const [u, v] = vicinity[side],
    gap = p.r + 0.34 * f;
  const x = p.x + u * gap + Math.sign(u) * w * 0.5,
    y = p.y + v * gap + Math.sign(v) * h * 0.5;
  return { x: x - w * 0.5, y: y - h * 0.5, a: x + w * 0.5, b: y + h * 0.5 };
}
function overlap(a, b, gap = 4) {
  return a.x < b.a + gap && b.x < a.a + gap && a.y < b.b + gap && b.y < a.b + gap;
}
function measureInk(text, italic = false) {
  ctx.font = (italic ? "italic " : "") + "500 100px 'EB Garamond',serif";
  return Math.max(0.5, ...text.split("\n").map((s) => ctx.measureText(s).width / 100));
}
function letterChart(scene) {
  const all = [...scene.points.values()];
  const boxes = [];
  for (const p of all) {
    if (!p.n.leaf) continue;
    const label = (p.n.extinct ? "† " : "") + p.text;
    const italic = p.text.replaceAll("\n", " ") === p.n.sci;
    const width = measureInk(label, italic);
    const height = label.split("\n").length * 1.05;
    const ideal = Math.min(
      scene.narrow ? 22 : p.r > 56 ? 25 : 18,
      p.r * 0.8,
      (scene.narrow ? 155 : 180) / width,
    );
    let best = Infinity,
      site;
    for (const factor of [1, 0.915, 0.83, 0.75]) {
      const font = ideal * factor;
      for (const [i, side] of [p.side, ...Object.keys(vicinity)].entries()) {
        const box = captionSite(p, side, font, width * font + 1, height * font + 1);
        let score = i + (1 - factor) * 45;
        if (score >= best) continue;
        if (box.x < 3 || box.y < 4 || box.a > scene.width - 3 || box.b > scene.height - 4) score += 500;
        for (const q of all) {
          if (p !== q && distanceToPoint(q, box) < q.r + 4) score += 150;
          if (q.parent && lineHits(q, q.parent, box)) score += 30;
        }
        if (boxes.some((other) => overlap(box, other))) score += 240;
        if (score < best) {
          best = score;
          site = { box, side, font, width, height };
        }
      }
    }
    boxes.push(site.box);
    p.site = site;
  }
  scene.boxes = boxes;
}

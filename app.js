"use strict";
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const icon = (id) => '<svg class="ico" aria-hidden="true"><use href="#' + id + '"/></svg>';
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const flat = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f’'.-]/g, "")
    .trim()
    .toLowerCase();
const names = window.atlas,
  nodes = Object.values(names),
  life = names.life;
const byName = (a, b) => a.name.localeCompare(b.name, "en");
const colour = {
  life: "#536a60",
  bacteria: "#a75c36",
  archaea: "#9b5079",
  asgard: "#925978",
  eukaryotes: "#5a736c",
  amoebae: "#73649e",
  "euglena-gracilis": "#74933c",
  sar: "#517c8f",
  brown: "#3e7d7c",
  alveolates: "#5866a1",
  plastids: "#34846c",
  red: "#ac4b74",
  green: "#40855f",
  chlorophytes: "#4d996b",
  land: "#548143",
  ferns: "#318566",
  seed: "#617b38",
  gymno: "#357352",
  flowers: "#7a942c",
  monocots: "#578f37",
  rosids: "#438448",
  asterids: "#879529",
  caryophyllales: "#5b8b54",
  opis: "#927349",
  fungi: "#b47121",
  sac: "#aa5f26",
  club: "#c48a29",
  holo: "#9e5c46",
  animals: "#aa6748",
  cnidaria: "#c55a55",
  bilateria: "#875948",
  proto: "#ab5340",
  spiral: "#af5160",
  molluscs: "#b64d71",
  ceph: "#9a426c",
  moult: "#885287",
  arthropods: "#934d78",
  mandibles: "#92629e",
  insects: "#8252a3",
  metamorph: "#764c94",
  butterflies: "#9e5593",
  ambulacraria: "#575a9d",
  chordates: "#526d8e",
  cartilage: "#536baa",
  bony: "#386e8b",
  rayfins: "#2483a5",
  lobes: "#447677",
  tetrapods: "#4c7976",
  amphibians: "#3b8a74",
  amniotes: "#466d76",
  reptiles: "#348275",
  lepido: "#45866d",
  turtles: "#17817e",
  archosaurs: "#24778b",
  birds: "#157d99",
  neoaves: "#16869d",
  landbirds: "#236a92",
  passerines: "#4164a4",
  mammals: "#ac542d",
  placentals: "#b05a30",
  marsupials: "#b87326",
  euarch: "#ad6533",
  primates: "#b87324",
  laur: "#b64a33",
  carnivora: "#b14629",
};
const aliases = {
  life: "luca origin life cells all life",
  archaea: "archaeal microbes archaebacteria",
  proto: "invertebrates",
  arthropods: "bugs",
  holo: "holozoa",
  rayfins: "fish fishes",
  lobes: "lobe finned fish",
  bony: "fish fishes",
  cartilage: "fish shark skate",
  birds: "bird dinosaur dinosaurs",
  reptiles: "dinosaur dinosaurs",
  fungi: "mushroom mushrooms fungus toadstool yeast mould",
  green: "plants plantae plant kingdom",
  land: "plants flora",
  flowers: "flower angiosperms",
  echino: "starfish sea stars",
  cyano: "blue green algae",
  apes: "ape monkey",
  monotremes: "monotreme",
  monkeys: "monkey",
  pan: "bonobo chimps",
  dogs: "dogs canine canines",
  cats: "cats feline felines",
  "homo-sapiens": "us people man woman humans mankind human beings",
  "canis-lupus": "gray wolf",
  "escherichia-coli": "e coli ecoli",
  "orcinus-orca": "orca",
  "saccharomyces-cerevisiae": "yeast brewers yeast",
  "pulchriphyllium-bioculatum": "phyllium bioculatum",
  "danio-rerio": "zebra fish",
  "amanita-muscaria": "mushroom toadstool",
  "paracanthurus-hepatus": "blue tang",
  "trichechus-manatus": "sea cow",
  sar: "protists protist brown algae kelp",
  amoebae: "protist amoebas slime mold",
  monocots: "monocotyledons",
  lepidoptera: "butterfly moth butterflies",
  "alcedo-atthis": "eurasian kingfisher",
};
for (const [id, n] of Object.entries(names)) {
  n.id = id;
  n.up = names[n.parent];
  n.kids = [];
  n.up?.kids.push(n);
  n.path = [...(n.up?.path || []), n];
  n.colour = colour[id] || n.up?.colour;
  n.text = flat([n.name, n.sci, aliases[id], n.source?.family, n.source?.order].join(" "));
  n.img = "assets/" + n.photo + ".webp";
}
for (const n of [...nodes].reverse()) {
  n.leaves = n.source ? [n] : n.kids.flatMap((c) => c.leaves);
  n.size = n.leaves.length;
  n.height = n.source ? 0 : 1 + Math.max(...n.kids.map((c) => c.height));
  n.rep = names[n.photo];
}
const photos = life.leaves,
  all = [...nodes].sort(byName);
const number = (n) => n.size + " species";
const featureIds = [
  "alcedo-atthis",
  "panthera-tigris",
  "amanita-muscaria",
  "agalychnis-callidryas",
  "danaus-plexippus",
  "macrocystis-pyrifera",
  "octopus-vulgaris",
  "helianthus-annuus",
  "pteropus-vampyrus",
  "aurelia-aurita",
  "chamaeleo-calyptratus",
  "pyrococcus-furiosus",
  "vulpes-vulpes",
  "ara-macao",
  "physarum-polycephalum",
  "hippocampus-hippocampus",
  "ophrys-apifera",
  "ginkgo-biloba",
  "ailuropoda-melanoleuca",
];
const features = [...new Set([...featureIds.map((id) => names[id]), ...photos])];
const landmarks = [
  "bacteria",
  "halo",
  "brown",
  "ferns",
  "flowers",
  "fungi",
  "cnidaria",
  "molluscs",
  "insects",
  "echino",
  "cartilage",
  "rayfins",
  "amphibians",
  "turtles",
  "birds",
  "mammals",
];
const short = {
  halo: "Haloarchaea",
  laur: "Laurasiatherians",
  euarch: "Euarchontoglires",
  even: "Even-toed mammals & whales",
  falconkin: "Falcons and kin",
  trueferns: "Leptosporangiate ferns",
  dragonflies: "Dragonflies & kin",
  psittacopasserae: "Parrots & perching birds",
  cnidaria: "Cnidarians",
  cartilage: "Sharks & rays",
  turtles: "Turtles",
  rayfins: "Ray-finned fish",
  lepido: "Lizards & kin",
  echino: "Echinoderms",
  flies: "Flies",
  sar: "SAR group",
  holo: "Animals & kin",
  opis: "Opisthokonts",
  pancrustacea: "Pancrustaceans",
  carnivora: "Carnivorans",
  bryophytes: "Bryophytes",
  coleoids: "Coleoids",
};
const title = (n) => short[n.id] || n.name;
const image = (n, attrs = "") =>
  '<img src="' +
  n.img +
  '" alt="" style="object-position:' +
  (focalPoints[n.photo] || "50% 50%") +
  '" draggable="false" ' +
  attrs +
  ">";
const plot = $("plot"),
  drawing = $("drawing"),
  labels = $("labels"),
  notes = $("notes"),
  modal = $("modal");
let root = life,
  chosen = null,
  feature = 0,
  zoom = 1,
  dx = 0,
  dy = 0,
  layout,
  paths = {},
  previousSpot = null;
const TAU = 2 * Math.PI,
  P = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
const point = (a, r) =>
  P(a, r)
    .map((i) => i.toFixed(2))
    .join(" ");
const arc = (r, a, b) =>
  "M" + point(a, r) + " A" + r + " " + r + " 0 " + (b - a > Math.PI ? 1 : 0) + " 1 " + point(b, r);
const lengthOf = (s, size = 18) => {
  const ctx = (lengthOf.ctx ??= document.createElement("canvas").getContext("2d"));
  ctx.font = "550 " + size + 'px "EB Garamond", Georgia';
  return ctx.measureText(s).width;
};
const isMobile = () =>
  matchMedia("(max-width:760px), (max-width:1100px) and (orientation:portrait)").matches;
const inside = (a, b) => b.path.includes(a);

// Each true leaf gets a distinct angle. Allocate equal space to the labelled
// sectors, then interpolate between their boundaries without changing leaf order.
function angles(group, featured) {
  const seq = group.leaves,
    positions = new Map(seq.map((n, i) => [n, i]));
  const bounds = featured.map((n) => [positions.get(n.leaves[0]), positions.get(n.leaves.at(-1)) + 1]);
  const spread = [0];
  for (let i = 1; i < bounds.length; i++) spread.push((bounds[i - 1][1] + bounds[i][0]) / 2);
  spread.push(seq.length);
  const base = -Math.PI / 2,
    step = TAU / bounds.length;
  const spreadAngle = (t) => base + t - (featured.length === 16 ? 0.042 * Math.sin(8 * t) : 0);
  let k = 0;
  for (let i = 0; i < seq.length; i++) {
    if (i >= spread[k + 1]) k++;
    const mid = (bounds[k][0] + bounds[k][1]) / 2;
    const pos = i + 0.5;
    const f =
      pos < mid
        ? (0.5 * (pos - spread[k])) / (mid - spread[k])
        : 0.5 + (0.5 * (pos - mid)) / (spread[k + 1] - mid);
    seq[i].a = spreadAngle(step * (k + f));
  }
  return new Map(featured.map((n, i) => [n, spreadAngle(step * (i + 0.5))]));
}
function frontier(group, limit) {
  if (group.size <= limit) return group.leaves;
  let list = [...group.kids];
  while (list.length < limit) {
    const n = list
      .filter((x) => x.kids.length && x.kids.length + list.length - 1 <= limit)
      .sort((a, b) => b.size - a.size)[0];
    if (!n) break;
    list.splice(list.indexOf(n), 1, ...n.kids);
  }
  return list;
}
function geometry() {
  const w = plot.clientWidth,
    h = plot.clientHeight,
    narrow = w < 650,
    tiny = w < 480;
  const pad = clamp(Math.min(w, h) * 0.046, 19, 40);
  const top = narrow ? 96 : root !== life ? 77 : 32,
    bottom = narrow ? 108 : root !== life ? 91 : 70;
  const room = h - top - bottom;
  const maxTags = narrow
    ? root === life
      ? 10
      : 8
    : w < 860 || room < 470 || (root !== life && room < 560)
      ? 12
      : root !== life
        ? 14
        : 16;
  let featured =
    root === life
      ? (maxTags === 16
          ? landmarks
          : maxTags === 14
            ? landmarks.filter((i) => !["halo", "echino"].includes(i))
            : maxTags === 12
              ? [
                  "bacteria",
                  "brown",
                  "ferns",
                  "flowers",
                  "fungi",
                  "cnidaria",
                  "molluscs",
                  "insects",
                  "rayfins",
                  "amphibians",
                  "birds",
                  "mammals",
                ]
              : [
                  "bacteria",
                  "brown",
                  "flowers",
                  "fungi",
                  "molluscs",
                  "insects",
                  "rayfins",
                  "amphibians",
                  "birds",
                  "mammals",
                ]
        ).map((i) => names[i])
      : frontier(root, maxTags);
  const compact = narrow;
  const magnify = root.size <= 4 ? 1.48 : root.size <= 6 ? 1.25 : root.size <= 8 ? 1.09 : 1;
  const diam = compact
    ? clamp(w / 9.6, 33, 52) * Math.min(1.25, magnify)
    : clamp(Math.min(w / 12, room / (root === life ? 10.35 : 10.95)), 39, 83) * magnify;
  const side = compact ? clamp(w * 0.082, 25, 49) : clamp(w * 0.161, 118, 180);
  let orbit = Math.min((w - diam) / 2 - side, room / 2 - diam / 2 - 7);
  const R = orbit - diam / 2 - clamp(orbit * 0.058, 9, 21);
  const hub = clamp(R * 0.144, 17, 40);
  const featuredAngles = angles(root, featured);
  const cx = w / 2,
    cy = top + room / 2;
  const items = [],
    branches = [],
    rings = [],
    subTree = [];
  const tone = (n, k) => (root === life ? n.colour : k || n.colour);
  function visit(n, tint) {
    subTree.push(n);
    n.paint = tone(n, tint);
    n.kids.forEach((kid, i) => {
      const local = [
        "#297d80",
        "#99652f",
        "#5a72a1",
        "#ae5a52",
        "#418351",
        "#875486",
        "#27729b",
        "#a24b70",
        "#617c2c",
        "#b07523",
      ];
      const k = n === root && root !== life ? local[i % local.length] : tint;
      visit(kid, k);
    });
    if (!n.source) n.a = (n.leaves[0].a + n.leaves.at(-1).a) / 2;
    const frac = 1 - ((0.76 * n.height) / root.height + (0.24 * Math.log(n.size)) / Math.log(root.size));
    n.r = n === root ? hub : hub + 5 + frac * (R - hub - 5);
    n.xy = P(n.a, n.r);
    if (n !== root) items.push(n);
  }
  visit(root);
  const fmt = (x) => x.toFixed(2);
  function walk(n) {
    if (!n.kids.length) return;
    const a = n.kids[0].a,
      b = n.kids.at(-1).a;
    const width = fmt(clamp(0.95 + Math.log2(n.size) * 0.17, 1.1, 2.6) * (narrow ? 0.73 : 1));
    if (n !== root)
      branches.push(
        '<path class="twig" data-id="' +
          n.id +
          '" stroke="' +
          n.paint +
          '" stroke-width="' +
          width +
          '" d="' +
          arc(fmt(n.r), a, b) +
          '"/>',
      );
    for (const c of n.kids) {
      const cWidth =
        (c.source ? (root.size < 30 ? 1.5 : 1.02) : clamp(1 + Math.log2(c.size) * 0.19, 1.15, 2.65)) *
        (narrow ? 0.76 : 1);
      const line = "M" + point(c.a, n === root ? 0 : n.r) + " L" + point(c.a, c.r);
      branches.push(
        '<path class="twig" data-id="' +
          c.id +
          '" stroke="' +
          c.paint +
          '" stroke-width="' +
          fmt(cWidth) +
          '" d="' +
          line +
          '"/>',
      );
      if (!c.source)
        rings.push(
          '<circle class="joint" data-id="' +
            c.id +
            '" data-r="' +
            fmt(clamp(cWidth * (narrow ? 0.86 : 1.23), narrow ? 1.05 : 1.55, 3.5)) +
            '" cx="' +
            fmt(c.xy[0]) +
            '" cy="' +
            fmt(c.xy[1]) +
            '" r="' +
            fmt(clamp(cWidth * (narrow ? 0.86 : 1.23), narrow ? 1.05 : 1.55, 3.5)) +
            '" stroke="' +
            c.paint +
            '" stroke-width="1.3" fill="var(--paper)"/>',
        );
      walk(c);
    }
  }
  walk(root);
  const edges = [];
  let run;
  for (const leaf of root.leaves) {
    if (!run || run.paint !== leaf.paint) {
      run = { paint: leaf.paint, a: leaf.a, b: leaf.a };
      edges.push(run);
    }
    run.b = leaf.a;
  }
  const rims = edges
    .filter((m) => m.a !== m.b && root.size > 13)
    .map(
      (m) =>
        '<path d="' +
        arc(fmt(R + 5), m.a - 0.003, m.b + 0.003) +
        '" stroke="' +
        m.paint +
        '" opacity=".82" stroke-width="2.5" />',
    );
  drawing.innerHTML =
    '<g id="world" stroke-linecap="round" stroke-linejoin="round">' +
    rims.join("") +
    branches.join("") +
    rings.join("") +
    '<g id="highlight"></g></g>';
  paths = {};
  for (const el of drawing.querySelectorAll("[data-id]")) (paths[el.dataset.id] ??= []).push(el);
  layout = {
    w,
    h,
    hub,
    R,
    diam,
    featuredAngles,
    featured,
    compact,
    cx,
    cy,
    items,
    subTree,
    room,
    narrow,
    pad,
  };
  camera();
}
function labelMarkup() {
  const { w, h, cx, cy, compact, featured, featuredAngles, R, hub, diam, items } = layout;
  const ox = cx + dx,
    oy = cy + dy;
  const fit = zoom <= 1.02,
    bubble = diam * (fit ? 1 : Math.min(1.13, 0.93 + 0.15 * Math.log(zoom))),
    radius = R * zoom + diam / 2 + clamp((R + diam) * 0.058, 9, 21);
  const textSize = clamp(diam * 0.31, 16, root === life ? 21 : 19);
  const html = [],
    used = [],
    taken = [];
  const overlaps = (box, gap) =>
    used.some(
      (b) => box[0] < b[2] + gap && box[2] > b[0] - gap && box[1] < b[3] + gap && box[3] > b[1] - gap,
    );
  if (!fit) {
    used.push([0, 0, $("crumbs").offsetWidth + 45, 60], [0, h - 70, 220, h], [w - 134, h - 70, w, h]);
  }
  const visible = (x, y, pad = 0) => x >= -pad && x <= w + pad && y >= -pad && y <= h + pad;
  const hubSize = Math.min(105, hub * 2 * zoom);
  if (visible(ox, oy, hubSize / 2)) {
    used.push([ox - hubSize / 2, oy - hubSize / 2, ox + hubSize / 2, oy + hubSize / 2]);
    html.push(
      '<button class="hub" data-hub title="' +
        (root === life ? "About cellular life" : "Up to " + esc(root.up.name)) +
        '" aria-label="' +
        (root === life ? "About cellular life" : "Up to " + esc(root.up.name)) +
        '" style="width:' +
        hubSize +
        "px;height:" +
        hubSize +
        "px;left:" +
        ox +
        "px;top:" +
        oy +
        "px;font-size:" +
        clamp(hubSize * 0.385, 14, 32) +
        'px">' +
        (root === life ? "Life" : icon("prev")) +
        "</button>",
    );
  }
  const candidates = fit
    ? featured
    : [
        ...(chosen ? [chosen] : []),
        ...(zoom < 3.3 ? featured : []),
        ...items
          .filter((n) => n.source || n.size <= root.size / (zoom * 4))
          .sort((a, b) => (zoom > 6 ? Number(!!b.source) - Number(!!a.source) : b.size - a.size)),
      ];
  for (const n of candidates) {
    const a = featuredAngles.get(n) ?? n.a;
    const [px, py] = P(a, radius);
    const x = px + ox,
      y = py + oy;
    const left = px < 0;
    if (!visible(x, y, bubble / 2) || taken.includes(n)) continue;
    let d = bubble;
    const t =
      fit && compact && root === life
        ? { brown: "Kelp", flowers: "Flowers", rayfins: "Ray-fins" }[n.id] || title(n)
        : fit
          ? title(n)
          : n.name;
    let avail = (left ? x : w - x) - d / 2 - 17;
    let cap = !compact || !fit;
    if (cap && avail < 65) cap = false;
    const maxWidth = Math.min(220, Math.floor(avail));
    const textWidth = cap ? Math.min(maxWidth, lengthOf(t, textSize) + 5) : 0;
    const lines = cap ? Math.ceil((lengthOf(t, textSize) + 3) / maxWidth) : 0;
    const half = Math.max(d / 2, lines * textSize * 0.55 + (n.source ? 0 : 10));
    const box = [
      x - d / 2 - (left && cap ? textWidth + 11 : 0),
      y - half,
      x + d / 2 + (!left && cap ? textWidth + 11 : 0),
      y + half,
    ];
    if (!fit && (overlaps(box, 8) || box[0] < 4 || box[1] < 5 || box[2] > w - 4 || box[3] > h - 5))
      continue;
    used.push(box);
    taken.push(n);
    let sub = n.source ? "" : number(n);
    if (n.source && root.size <= 6 && maxWidth >= 130) sub = n.sci;
    let caption = cap
      ? '<span class="caption" style="max-width:' +
        maxWidth +
        'px"><b>' +
        esc(t) +
        "</b>" +
        (sub ? "<small>" + esc(sub) + "</small>" : "") +
        "</span>"
      : "";
    if (fit && compact) {
      const low = py >= 0;
      const off = Math.sign(px) * clamp(Math.abs(px) * 0.25, 0, 24);
      const edge = Math.sqrt(Math.max(0, (R + 7) ** 2 - (Math.abs(py) + d / 2 + 5) ** 2));
      const gutter =
        Math.abs(px) < 1
          ? Math.min(w * 0.52, 187)
          : Math.min(
              w / 2 - 7 - edge,
              Math.abs(px) * 2 + Math.abs(off) * 2 - 10,
              root.size > 8 ? Math.min(128, w * 0.292) : Math.min(144, w * 0.35),
            );
      const centre =
        Math.abs(px) < 1
          ? ox
          : clamp(
              ox + Math.sign(px) * Math.max(Math.abs(px + off), edge + gutter / 2),
              gutter / 2 + 5,
              w - gutter / 2 - 5,
            );
      const offset = low ? "top:calc(100% + 6px)" : "bottom:calc(100% + 6px);top:auto";
      caption =
        '<span class="above" style="width:' +
        gutter +
        "px;left:" +
        (centre - x + d / 2) +
        "px;" +
        offset +
        '">' +
        esc(t) +
        "</span>";
    } else if (fit && cap) {
      const move =
        Math.sign(py) *
        bubble *
        clamp(
          (Math.abs(py / radius) - 0.68) * 1.75,
          0,
          root === life ? 0.43 : Math.abs(px) < 1 ? 0.61 : 0.35,
        );
      caption = caption.replace('style="max-width:', 'style="margin-top:' + move + "px;max-width:");
    }
    html.push(
      '<button class="tag ' +
        (left ? "left " : "") +
        (n === chosen ? "chosen" : "") +
        '" data-node="' +
        n.id +
        '" aria-label="' +
        esc(n.name + (n.source ? "" : ", " + number(n))) +
        '" style="left:' +
        x +
        "px;top:" +
        y +
        "px;width:" +
        d +
        "px;height:" +
        d +
        "px;--branch:" +
        n.paint +
        ";--labels:" +
        textSize +
        'px">' +
        image(n) +
        caption +
        "</button>",
    );
  }
  if (zoom > 1.32) {
    // As the outside of the tree recedes, give the visible forks names.
    // Only place a name where the complete label and its target fit.
    const lines = [];
    // Check possible labels against the projected branches, including curved forks.
    function sample(x, y) {
      const px = x * zoom + ox,
        py = y * zoom + oy;
      if (visible(px, py)) lines.push([px, py]);
    }
    for (const n of items) {
      const r = n.up === root ? 0 : n.up.r,
        segment = n.r - r;
      const count = clamp(Math.ceil((segment * zoom) / 7), 1, 90);
      for (let i = 0; i <= count; i++) sample(...P(n.a, r + (segment * i) / count));
      if (n.kids.length) {
        const a = n.kids[0].a,
          span = n.kids.at(-1).a - a;
        const steps = clamp(Math.ceil((span * n.r * zoom) / 7), 1, 120);
        for (let i = 0; i <= steps; i++) sample(...P(a + (span * i) / steps, n.r));
      }
    }
    const named = items.filter((n) => !n.source && !taken.includes(n)).sort((a, b) => b.size - a.size);
    let places = 0;
    for (const n of named) {
      if (places >= Math.max(3, Math.floor((w * h) / 85000))) break;
      if (n.size < Math.min(12, root.size / (4 * zoom)) && zoom < 3) continue;
      const x = ox + n.xy[0] * zoom,
        y = oy + n.xy[1] * zoom;
      if (!visible(x, y, -15)) continue;
      const text = title(n),
        width = lengthOf(text, 16) + 26;
      if (width > 195) continue;
      const dir = Math.sign(n.xy[0]) || 1;
      const score = (side) => {
        const l = side === 1 ? x + 8 : x - 8 - width;
        let count = 0;
        for (const [u, v] of lines) if (l <= u && u <= l + width && Math.abs(v - y) < 14) count++;
        return count;
      };
      const choices = [dir, -dir].map((side) => [side, score(side)]).sort((a, b) => a[1] - b[1]);
      for (const [side, hits] of choices) {
        if (hits > 7) continue;
        const l = side === 1 ? x + 8 : x - 8 - width;
        const box = [Math.min(l, x) - 2, y - 14, Math.max(l + width, x) + 2, y + 14];
        if (box[0] < 6 || box[2] > w - 6 || overlaps(box, 14)) continue;
        html.push(
          '<button data-node="' +
            n.id +
            '" class="junction ' +
            (side < 0 ? "reverse" : "") +
            '" style="left:' +
            l +
            "px;top:" +
            y +
            "px;width:" +
            width +
            "px;--branch:" +
            n.paint +
            '">' +
            esc(text) +
            "</button>",
        );
        taken.push(n);
        used.push(box);
        places++;
        break;
      }
    }
  }
  return html.join("");
}
function camera() {
  const { cx, cy, w, h, R } = layout;
  const limit = R * zoom + Math.min(w, h) * 0.2,
    dist = Math.hypot(dx, dy);
  if (dist > limit) {
    dx *= limit / dist;
    dy *= limit / dist;
  }
  $("world").setAttribute(
    "transform",
    "translate(" + (cx + dx) + "," + (cy + dy) + ") scale(" + zoom + ")",
  );
  $("map").toggleAttribute("data-zoomed", zoom > 1.02);
  if (zoom !== layout.renderZoom) {
    for (const el of drawing.querySelectorAll(".joint"))
      el.setAttribute("r", Math.min(+el.dataset.r * zoom, 4.5) / zoom);
    layout.renderZoom = zoom;
  }
  const keep = labels.contains(document.activeElement) ? document.activeElement.dataset.node : null;
  labels.innerHTML = labelMarkup();
  if (keep) (labels.querySelector('[data-node="' + keep + '"]') || plot).focus({ preventScroll: true });
  $("scale").textContent = Math.round(zoom * 100) + "%";
  $("out").disabled = zoom <= 1;
  $("in").disabled = zoom >= maxZoom();
  $("hint").textContent =
    zoom > 1
      ? "Drag to move · Select a branch"
      : root.size < 14
        ? "Select a species to read more"
        : "Select a branch to explore";
  highlight(null);
}
function highlight(n) {
  const show = n || chosen;
  drawing.classList.toggle("has-hover", !!n);
  for (const el of drawing.querySelectorAll(".lit")) el.classList.remove("lit");
  if (n)
    for (const x of layout.subTree)
      if (inside(n, x) || inside(x, n)) paths[x.id]?.forEach((e) => e.classList.add("lit"));
  if (!show || show === root) {
    $("highlight").innerHTML = "";
    return;
  }
  let d = "";
  for (let x = show; x !== root && x.up; x = x.up) {
    const p = x.up;
    d += "M" + point(x.a, x.r) + " L" + point(x.a, p.r) + " ";
    if (p !== root && p.a !== x.a) d += arc(p.r, Math.min(p.a, x.a), Math.max(p.a, x.a)) + " ";
  }
  $("highlight").innerHTML =
    '<path class="focusline" stroke="var(--paper)" stroke-width="4.5" d="' +
    d +
    '"/><path class="focusline" stroke="' +
    show.paint +
    '" stroke-width="2.7" d="' +
    d +
    '"/>';
}
function reset() {
  zoom = 1;
  dx = dy = 0;
  hideTip();
  camera();
}
function maxZoom() {
  return clamp(root.size * 0.15, 4, 65);
}
function zoomAt(target, x, y) {
  // A zoom button has no pointer location. Keep a nearby tip in reach as
  // the user moves past the central forks. Wheel and pinch keep their anchor.
  if (x === undefined) {
    x = layout.cx;
    y = layout.cy;
    if (target > zoom) {
      const targetLeaf = chosen || (root === life ? features[feature] : root.rep);
      const [px, py] = targetLeaf.xy;
      const tx = dx + px * zoom,
        ty = dy + py * zoom;
      if (Math.abs(tx) < layout.w * 0.5 && Math.abs(ty) < layout.h * 0.5) {
        x += tx;
        y += ty;
      }
    }
  }
  const next = clamp(target, 1, maxZoom());
  if (next === 1) {
    reset();
    return;
  }
  const ratio = next / zoom;
  dx = (x - layout.cx) * (1 - ratio) + dx * ratio;
  dy = (y - layout.cy) * (1 - ratio) + dy * ratio;
  zoom = next;
  hideTip();
  camera();
}

function jump(n, label, cls = "", arrow = "") {
  return (
    '<button data-open="' +
    n.id +
    '" class="' +
    cls +
    '">' +
    esc(label) +
    (arrow ? icon(arrow) : "") +
    "</button>"
  );
}
const focalPoints = {
  "falco-peregrinus": "50% 13%",
  "alcedo-atthis": "50% 32%",
  "homo-sapiens": "50% 10%",
  "pongo-abelii": "50% 33%",
  "aptenodytes-forsteri": "50% 15%",
  "phascolarctos-cinereus": "50% 24%",
  "rhincodon-typus": "22% 50%",
  "megaptera-novaeangliae": "50% 38%",
  "giraffa-camelopardalis": "50% 18%",
  "parus-major": "50% 29%",
};
function photoButton(n) {
  return (
    '<button class="picture" data-image="' +
    n.photo +
    '" aria-label="Enlarge ' +
    esc(n.rep.name) +
    ' and see image credit">' +
    image(n) +
    '<span class="enlarge">' +
    icon("full") +
    "</span></button>"
  );
}
function listRow(n, cls = "result", action = "open") {
  return (
    '<button class="' +
    cls +
    '" data-' +
    action +
    '="' +
    n.id +
    '">' +
    image(n, 'loading="lazy"') +
    "<span>" +
    esc(n.name) +
    "<small>" +
    esc(n.source ? n.sci : number(n)) +
    "</small></span>" +
    icon("next") +
    "</button>"
  );
}
function lineage(arr, latin = false) {
  return (
    '<ol class="lines">' +
    arr
      .map(
        (n) =>
          '<li style="--colour:' +
          n.colour +
          '"><button data-open="' +
          n.id +
          '">' +
          esc(n.name) +
          (latin && n.sci !== n.name && n.sci.length < 19 ? "<small>" + esc(n.sci) + "</small>" : "") +
          "</button></li>",
      )
      .join("") +
    "</ol>"
  );
}
function ancestry(n) {
  showDialog(
    "Lineage of " + n.name,
    '<p class="minor">From the common ancestor of living cells to ' +
      esc(n.name) +
      ". Open any branch to explore it.</p>" +
      lineage(n.path, true),
  );
}
const closeSymbol = icon("close");
function shareBtn() {
  return (
    '<button data-share title="Copy a link to this view" aria-label="Copy link">' +
    icon("share") +
    "</button>"
  );
}
const connections = [
  ["euprymna-scolopes", "aliivibrio-fischeri", "The squid and its luminous partner"],
  ["pisum-sativum", "rhizobium-leguminosarum", "A partnership inside a pea root"],
  ["pieris-brassicae", "brassica-oleracea", "A caterpillar and its food plant"],
  ["megaptera-novaeangliae", "hippopotamus-amphibius", "The closest living relatives of whales"],
  ["alcedo-atthis", "crocodylus-niloticus", "Two branches of the archosaurs"],
  ["homo-sapiens", "pan-paniscus", "Our place among the apes"],
  ["amanita-muscaria", "homo-sapiens", "The common ancestry of fungi and animals"],
  ["quercus-robur", "macrocystis-pyrifera", "Two kinds of forest"],
  ["orcinus-orca", "tursiops-truncatus", "The largest dolphin"],
  ["falco-peregrinus", "ara-macao", "A falcon’s unexpected relatives"],
  ["vulpes-vulpes", "phoca-vitulina", "From land to sea"],
  ["pteropus-vampyrus", "apus-apus", "Two independent origins of flight"],
  ["mola-mola", "rhincodon-typus", "Two branches of large ocean fish"],
  ["agalychnis-callidryas", "ambystoma-mexicanum", "Frogs and salamanders"],
  ["anguis-fragilis", "natrix-natrix", "Two ways to lose legs"],
  ["coccinella-septempunctata", "danaus-plexippus", "Two insects that transform as they grow"],
  ["solanum-lycopersicum", "solanum-tuberosum", "Close relatives in the kitchen"],
  ["panthera-tigris", "panthera-uncia", "Two Asian cats"],
  ["panthera-leo", "panthera-pardus", "An uncertain split"],
  ["octopus-vulgaris", "nautilus-pompilius", "A shared past with a shell"],
  ["drosophila-melanogaster", "saccharomyces-cerevisiae", "A fly and the yeast it feeds on"],
];
function related(item) {
  const pair = connections.find(([a, b]) => item.id === a || item.id === b);
  if (!pair) return "";
  const [a, b, reason] = pair,
    other = names[item.id === a ? b : a];
  return (
    '<div class="subhead"><span class="kicker">Compare species</span></div><button class="child" data-pair="' +
    item.id +
    "/" +
    other.id +
    '">' +
    image(other) +
    "<span>" +
    esc(other.name) +
    "<small>" +
    esc(reason) +
    "</small></span>" +
    icon("compare") +
    "</button>"
  );
}
function displayNotes() {
  const n = chosen || root;
  const intro = root === life && !chosen;
  const item = intro ? features[feature] : n;
  const species = !!item.source;
  const s = item.source;
  const nextPair = species
    ? '<button data-step="-1" title="Previous species" aria-label="Previous species">' +
      icon("prev") +
      '</button><button data-step="1" title="Next species" aria-label="Next species">' +
      icon("next") +
      "</button>"
    : "";
  const bar =
    '<div class="bar"><div class="kicker">' +
    (intro ? "Species in focus" : species ? "Species" : "Branch · " + number(n)) +
    '</div><div class="flex">' +
    nextPair +
    (!intro
      ? shareBtn() +
        '<button data-back aria-label="Back to ' +
        esc(species ? root.name : n.up.name) +
        '" title="Back">' +
        closeSymbol +
        "</button>"
      : "") +
    "</div></div>";
  let html = bar + photoButton(item);
  if (!species) html += '<span class="mini">' + esc(item.rep.name) + "</span>";
  html +=
    "<h2>" +
    esc(item.name) +
    "</h2>" +
    (item.name !== item.sci ? '<div class="latin">' + esc(item.sci) + "</div>" : "") +
    '<p class="copy">' +
    esc(item.note) +
    "</p>";
  if (species) {
    const family = item.path.find((x) => landmarks.includes(x.id)) || item.up;
    html += intro
      ? jump(item, "Find in tree", "primary wide", "arrow")
      : '<button data-comp="' +
        item.id +
        '" class="primary wide">Compare with another species' +
        icon("compare") +
        "</button>";
    const major = [
      names.eukaryotes,
      names.green,
      names.fungi,
      names.animals,
      names.arthropods,
      names.vertebrates,
      family,
      item.up,
    ];
    const levels = item.path.filter((k) => major.includes(k)).slice(-3);
    if (levels.length < 2 && item.up !== life) levels.unshift(item.up.up);
    html +=
      '<div class="subhead"><span class="kicker">Lineage</span><button data-line="' +
      item.id +
      '">Full lineage</button></div>' +
      lineage(levels, true);
    if (s.family)
      html += '<div class="minor bottom">' + esc((s.order ? s.order + " · " : "") + s.family) + "</div>";
    html +=
      '<div class="links">' +
      (s.taxon
        ? '<a target="_blank" rel="noopener" href="https://www.gbif.org/species/' +
          s.taxon +
          '">GBIF record ↗</a>'
        : "") +
      '<a href="' +
      esc(s.page) +
      '" target="_blank" rel="noopener">Read more ↗</a><button class="link" data-image="' +
      item.id +
      '">Image credit</button></div>';
    html += related(item);
    if (s.taxon && s.status !== "ACCEPTED")
      html +=
        '<p class="minor bottom">GBIF lists this name as ' +
        (s.status.includes("SYNONYM") ? "a synonym" : "doubtful") +
        ".</p>";
  } else {
    html += jump(item.rep, "View species", "secondary wide", "arrow");
    html +=
      '<div class="subhead"><span class="kicker">Within this branch</span><button data-line="' +
      item.id +
      '">Full lineage</button></div>' +
      item.kids.map((k) => listRow(k, "child")).join("");
  }
  notes.innerHTML = '<div class="summary">' + html + "</div>";
  notes.scrollTop = 0;
  const crumb =
    root === life
      ? "<strong>All life</strong>"
      : '<button data-open="life" title="Return to all life">' +
        icon("home") +
        "All life</button>" +
        icon("next") +
        "<strong>" +
        esc(root.name) +
        "</strong>";
  $("crumbs").innerHTML = crumb + '<span class="count">' + number(root) + "</span>";
  $("status").textContent = item.name + ". " + (species ? item.sci : number(item)) + ". " + item.note;
  document.title = intro
    ? "The Tree of Life · An illustrated atlas of living organisms"
    : item.name + " · The Tree of Life";
}
function frame(n) {
  let p = n.up;
  while (p.up && p.up.size <= (plot.clientWidth < 650 ? 8 : 12)) p = p.up;
  return p;
}
function navigate(n, { push = true, scope = null, spot = 0, scroll = true } = {}) {
  if (!n) return;
  hideTip();
  if (modal.open) modal.close();
  closeSearch();
  chosen = n.source ? n : null;
  root = chosen ? (scope && inside(scope, n) && !scope.source ? scope : frame(n)) : n;
  feature = spot;
  zoom = 1;
  dx = dy = 0;
  displayNotes();
  geometry();
  if (push) {
    const link =
      "#" + (chosen ? root.id + "/" + chosen.id : root.id) + (feature ? "~" + features[feature].id : "");
    if (location.hash !== link) history.pushState(null, "", link);
  }
  if (scroll) {
    if (isMobile() && chosen) $("map").scrollIntoView({ block: "start" });
    else if (window.scrollY > 0) window.scrollTo(0, 0);
    if (
      document.activeElement === document.body ||
      document.activeElement === modal ||
      document.activeElement === mainInput
    ) {
      (chosen ? notes : plot).focus({ preventScroll: true });
    }
  }
}
function readHash() {
  const hash = location.hash.slice(1);
  const [key, f] = hash.split("~"),
    [a, b] = key.split("/");
  const node = (id) => (Object.hasOwn(names, id) ? names[id] : null);
  if (a === "compare" && b !== key.split("/")[2] && node(b)?.source && node(key.split("/")[2])?.source) {
    navigate(life, { push: false, scroll: false });
    compareResult(node(b), node(key.split("/")[2]), false);
    return;
  }
  const n = node(b) || node(a) || life;
  navigate(n, {
    push: false,
    scope: b ? node(a) : null,
    spot: Math.max(0, features.indexOf(node(f))),
    scroll: false,
  });
}
function up() {
  navigate(chosen ? root : root.up || life);
}
function changeFeature(dir) {
  if (!chosen) {
    feature = (feature + dir + features.length) % features.length;
    displayNotes();
    history.replaceState(null, "", "#life" + (feature ? "~" + features[feature].id : ""));
  } else {
    const idx = root.leaves.indexOf(chosen);
    navigate(root.leaves[(idx + dir + root.size) % root.size], {
      scope: root.size <= 12 ? root : null,
      scroll: false,
    });
  }
  notes.querySelector('[data-step="' + dir + '"]')?.focus({ preventScroll: true });
}
function showDialog(title, html, mode = "") {
  if (!modal.open) previousSpot = document.activeElement;
  modal.className = mode;
  modal.innerHTML =
    '<div class="dialog-head"><h2 id="modalTitle">' +
    esc(title) +
    '</h2><button class="close" aria-label="Close" data-dismiss>' +
    closeSymbol +
    '</button></div><div class="body">' +
    html +
    "</div>";
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  (modal.querySelector("input") || modal.querySelector(".close")).focus({ preventScroll: true });
}
function imageInfo(n) {
  const s = n.source;
  return (
    '<a href="' +
    esc(s.source) +
    '" target="_blank" rel="noopener">' +
    esc(s.file) +
    "</a> · " +
    esc(s.credit) +
    ' · <a href="' +
    esc(s.terms) +
    '" target="_blank" rel="noopener">' +
    esc(s.license) +
    "</a>"
  );
}
function openImage(n) {
  showDialog(
    n.name,
    '<figure><img src="' +
      n.img +
      '" alt="' +
      esc(n.name) +
      '"><figcaption><em>' +
      esc(n.sci) +
      '</em><p class="minor">' +
      imageInfo(n) +
      '</p></figcaption></figure><p class="minor bottom">Wikimedia Commons · Resized and converted to WebP. The original licence applies.</p>',
  );
}
function searchResults(term, scope) {
  const q = flat(term);
  if (!q) return scope;
  function rank(n) {
    const a = flat(n.name),
      b = flat(n.sci);
    return a === q || b === q
      ? 0
      : a.startsWith(q) || b.startsWith(q)
        ? 1
        : a.includes(" " + q) || b.includes(" " + q)
          ? 2
          : a.includes(q) || b.includes(q)
            ? 3
            : 4;
  }
  return scope.filter((n) => n.text.includes(q)).sort((a, b) => rank(a) - rank(b) || byName(a, b));
}
const searchIcon = icon("search");
const searchBox = (id, label) =>
  '<div class="entry">' +
  searchIcon +
  '<input type="search" autocomplete="off" id="' +
  id +
  '" spellcheck="false" aria-label="' +
  label +
  '" placeholder="' +
  label +
  '">' +
  (id === "query" ? "<kbd>/</kbd>" : "") +
  "</div>";
$("mainSearch").innerHTML =
  searchBox("query", "Search species or groups") +
  '<div class="results" id="options" aria-label="Search results" role="listbox" hidden></div>';
const mainInput = $("query"),
  options = $("options");
mainInput.setAttribute("role", "combobox");
mainInput.setAttribute("aria-autocomplete", "list");
mainInput.setAttribute("aria-controls", "options");
mainInput.setAttribute("aria-expanded", "false");
let active = -1;
function closeSearch(clear = true) {
  options.hidden = true;
  active = -1;
  mainInput.setAttribute("aria-expanded", "false");
  mainInput.removeAttribute("aria-activedescendant");
  if (clear) mainInput.value = "";
}
function search() {
  const q = mainInput.value;
  const res = q.trim()
    ? searchResults(q, all).slice(0, 24)
    : [
        "animals",
        "green",
        "fungi",
        "birds",
        "mammals",
        "insects",
        "bacteria",
        "archaea",
        "homo-sapiens",
      ].map((i) => names[i]);
  active = -1;
  options.innerHTML =
    res
      .map((n, i) =>
        listRow(n).replace(
          "<button ",
          '<button tabindex="-1" id="op' + i + '" role="option" aria-selected="false" ',
        ),
      )
      .join("") || "<p>No matches. Try part of a common or scientific name.</p>";
  mainInput.removeAttribute("aria-activedescendant");
  options.hidden = false;
  mainInput.setAttribute("aria-expanded", "true");
  options.scrollTop = 0;
}
mainInput.addEventListener("input", search);
mainInput.addEventListener("focus", search);
mainInput.addEventListener("click", search);
mainInput.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    closeSearch();
    mainInput.blur();
    return;
  }
  if (e.key === "Tab") {
    closeSearch(false);
    return;
  }
  if (e.key === "Enter") {
    e.preventDefault();
    options.querySelectorAll("button")[Math.max(0, active)]?.click();
    return;
  }
  if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
  e.preventDefault();
  if (options.hidden) search();
  const opts = [...options.querySelectorAll("button")];
  if (!opts.length) return;
  active =
    active < 0
      ? e.key === "ArrowDown"
        ? 0
        : opts.length - 1
      : (active + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length;
  opts.forEach((el, i) => {
    el.classList.toggle("active", active === i);
    el.setAttribute("aria-selected", active === i);
  });
  mainInput.setAttribute("aria-activedescendant", "op" + active);
  opts[active].scrollIntoView({ block: "nearest" });
});
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#mainSearch") && !options.hidden) closeSearch();
});
function filteredList(scope, action) {
  const field = $("filter"),
    results = $("filtered");
  function update() {
    const list = searchResults(field.value, scope());
    results.innerHTML =
      list.map((n) => listRow(n, "result", action)).join("") || "<p>No matches in this selection.</p>";
    results.scrollTop = 0;
    if ($("totals"))
      $("totals").textContent = list.length + " " + (list.length === 1 ? "entry" : "entries");
  }
  field.oninput = update;
  field.onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      results.querySelector("button")?.click();
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      results.querySelector("button")?.focus();
    }
  };
  update();
  return update;
}
function browse() {
  showDialog(
    "Index",
    '<div class="selectrow"><label for="scope">Show</label><select id="scope">' +
      (root !== life ? '<option value="branch">Within ' + esc(root.name) + "</option>" : "") +
      '<option value="all">All life</option><option value="spp">Species only</option><option value="groups">Groups only</option></select><span id="totals" class="minor"></span></div>' +
      searchBox("filter", "Filter the index") +
      '<div class="results" id="filtered"></div>',
  );
  $("scope").onchange = filteredList(() => {
    const mode = $("scope").value;
    return all.filter(
      (n) =>
        mode === "all" ||
        (mode === "branch" && inside(root, n)) ||
        (mode === "spp" && n.source) ||
        (mode === "groups" && !n.source),
    );
  }, "open");
}

let pair = [null, null],
  slot = 0;
function compare(first = null, second = null, edit = first ? 1 : 0) {
  pair = [first, second];
  slot = edit;
  const picks = pair.map(
    (n, i) =>
      '<button class="slot ' +
      (slot === i ? "selected" : "") +
      '" data-slot="' +
      i +
      '">' +
      (n
        ? image(n, 'class="smallpic"') + esc(n.name)
        : "Choose " + (i ? "second" : "first") + " species") +
      "</button>",
  );
  showDialog(
    "Compare species",
    '<div class="pair">' +
      picks.join(icon("compare")) +
      "</div>" +
      searchBox("filter", "Search for " + (slot ? "second" : "first") + " species") +
      '<div class="results" id="filtered"></div>',
  );
  const examples = [
    ["alcedo-atthis", "crocodylus-niloticus"],
    ["homo-sapiens", "amanita-muscaria"],
    ["megaptera-novaeangliae", "hippopotamus-amphibius"],
    ["panthera-tigris", "panthera-pardus"],
    ["quercus-robur", "helianthus-annuus"],
  ];
  const initial = [...new Set([...(root !== life ? root.leaves.slice(0, 5) : []), ...features])].filter(
    (n) => n !== pair[1 - slot],
  );
  const update = filteredList(() => initial, "pick");
  function suggestions() {
    if (!pair.some(Boolean) && !$("filter").value) {
      $("filtered").innerHTML =
        '<p class="minor">Try a pair</p>' +
        examples
          .map(
            ([a, b]) =>
              '<button class="example" data-pair="' +
              a +
              "/" +
              b +
              '">' +
              image(names[a], 'class="smallpic"') +
              "<span>" +
              esc(names[a].name) +
              " and " +
              esc(names[b].name) +
              "</span>" +
              image(names[b], 'class="smallpic"') +
              "</button>",
          )
          .join("");
    }
  }
  $("filter").oninput = () => {
    update();
    suggestions();
  };
  suggestions();
}
function deepest(a, b) {
  return a.path.filter((x) => inside(x, b)).at(-1);
}
function compareResult(a, b, remember = true) {
  const ancestor = deepest(a, b),
    idx = ancestor.path.length;
  const branches = [a, b].map((n) => n.path.slice(idx));

  const top = branches.map((branch) => {
    const n = branch.at(-1);
    return (
      '<div class="leg"><button data-open="' +
      n.id +
      '">' +
      image(n, 'class="smallpic"') +
      esc(n.name) +
      '</button><div class="latin">' +
      esc(n.sci) +
      "</div></div>"
    );
  });
  const summary =
    "The smallest group shown here that contains both species is <strong>" +
    esc(ancestor.name) +
    "</strong>.";
  showDialog(
    "Shared ancestry",
    '<div class="common"><div class="kicker">Shared branch</div>' +
      jump(ancestor, ancestor.name) +
      '</div><div class="pairing">' +
      top.join("") +
      '</div><p class="bottom">' +
      summary +
      (ancestor.kids.length > 2 ? " This junction leaves the order of several splits open." : "") +
      "</p><p>" +
      esc(ancestor.note) +
      '</p><details><summary>Trace both lineages</summary><p class="minor">From ' +
      esc(ancestor.name) +
      ' out to each species</p><div class="pair">' +
      branches.map((p) => '<div style="width:49%;align-self:start">' + lineage(p) + "</div>").join("") +
      '</div></details><div class="bar"><button class="secondary" style="width:auto;padding:7px 13px" data-change>Change species</button>' +
      shareBtn() +
      "</div>",
  );
  pair = [a, b];
  const compHash = "#compare/" + a.id + "/" + b.id;
  if (remember) history.pushState(null, "", compHash);
}
function guide() {
  showDialog(
    "A guide to the tree",
    '<h3>Read from the centre out</h3><p>Each fork marks shared ancestry. Each outer tip represents one of the 390 species here. Follow two tips back towards the centre to find a group they share. Line length does not measure time.</p><h3>Open a branch</h3><p>Select a portrait or a line to give that group the whole circle. The numbers count species in this atlas. The index lists every group and species by name.</p><h3>Look closer</h3><p>Scroll over the tree or pinch to zoom. Drag to move. Select the percentage to fit the circle again. Use the centre arrow to move up and All life to return to the start.</p><h3>Use the keyboard</h3><p>Press / to search. Use Tab and Enter to open a portrait. With the tree in focus, press + or − to zoom, the arrow keys to move, Home to fit and Escape to go up.</p><p><button class="link" data-methods>Model, sources and image credits</button></p><button class="primary" data-dismiss>Explore the tree</button>',
  );
}
async function share(btn) {
  const url = location.href;
  try {
    await navigator.clipboard.writeText(url);
    btn.innerHTML = "✓";
    btn.setAttribute("aria-label", "Copied");
    $("status").textContent = "Link copied";
    setTimeout(() => {
      btn.innerHTML = icon("share");
      btn.setAttribute("aria-label", "Copy link");
    }, 1700);
  } catch {
    showDialog(
      "Link to this view",
      '<input aria-label="Link" readonly style="width:100%;height:44px" value="' + esc(url) + '">',
    );
    modal.querySelector("input").select();
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.open) navigate(names[d.open]);
  else if (d.node && !suppress)
    navigate(names[d.node], { scope: names[d.node].source && root.size <= 20 ? root : null });
  else if (d.hub !== undefined && !suppress) {
    if (root === life)
      showDialog(
        "Cellular life",
        "<p>" +
          esc(life.note) +
          "</p>" +
          life.kids.map((x) => listRow(x)).join("") +
          '<button class="link bottom" data-methods>Read about the two branches</button>',
      );
    else navigate(root.up);
  } else if (d.back !== undefined) up();
  else if (d.image) openImage(names[d.image]);
  else if (d.line) ancestry(names[d.line]);
  else if (d.step) changeFeature(+d.step);
  else if (d.share !== undefined) share(b);
  else if (d.dismiss !== undefined) modal.close();
  else if (d.comp) compare(names[d.comp]);
  else if (d.slot) compare(...pair, +d.slot);
  else if (d.pick) {
    pair[slot] = names[d.pick];
    if (pair.every(Boolean)) compareResult(...pair);
    else compare(...pair, 1 - slot);
  } else if (d.pair) compareResult(...d.pair.split("/").map((id) => names[id]));
  else if (d.change !== undefined) compare(...pair, 1);
  else if (d.methods !== undefined) {
    modal.close();
    $("methods").open = true;
    $("methods").scrollIntoView();
    $("methods").querySelector("summary").focus({ preventScroll: true });
  }
});
modal.addEventListener("click", (e) => {
  if (e.target === modal) {
    let box = modal.getBoundingClientRect();
    if (e.clientX < box.left || e.clientY < box.top || e.clientX > box.right || e.clientY > box.bottom)
      modal.close();
  }
});
modal.addEventListener("close", () => {
  if (location.hash.startsWith("#compare/"))
    history.replaceState(null, "", "#" + root.id + (chosen ? "/" + chosen.id : ""));
  if (previousSpot?.isConnected && document.activeElement === document.body)
    previousSpot.focus({ preventScroll: true });
});
$("brand").onclick = () => navigate(life);
$("browse").onclick = browse;
$("guide").onclick = guide;
$("compareBtn").onclick = () => compare(chosen);
$("credits").onclick = () =>
  showDialog(
    "Image credits",
    '<p class="minor">Images from Wikimedia Commons. Each has been resized and converted to WebP under its original terms. Select a title for the original file and a licence for the conditions of reuse.</p>' +
      [...photos]
        .sort(byName)
        .map(
          (n) =>
            '<div class="credit">' +
            image(n, 'loading="lazy"') +
            "<span><b>" +
            esc(n.name) +
            " · <i>" +
            esc(n.sci) +
            "</i></b>" +
            imageInfo(n) +
            "</span></div>",
        )
        .join(""),
  );
$("in").onclick = () => zoomAt(zoom * 1.5);
$("out").onclick = () => zoomAt(zoom / 1.5);
$("scale").onclick = $("fitTree").onclick = reset;
if (!document.fullscreenEnabled) $("expand").hidden = true;
$("expand").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $("expand").hidden = true;
  }
};
document.addEventListener("fullscreenchange", () => {
  const on = !!document.fullscreenElement;
  $("expand").innerHTML = icon(on ? "close" : "full");
  $("expand").setAttribute("aria-label", ($("expand").title = on ? "Exit full screen" : "Full screen"));
});
let hover = null;
function hideTip() {
  $("tip").hidden = true;
  if (hover) {
    hover = null;
    highlight(null);
  }
}
function hoverOn(n, x, y) {
  if (hover !== n) {
    hover = n;
    highlight(n);
    $("tip").innerHTML =
      esc(n.name) + "<small>" + esc(n.source ? n.sci : number(n) + " · " + n.rep.name) + "</small>";
    $("tip").hidden = false;
  }
  const tip = $("tip");
  tip.style.left = clamp(x + 16, 6, layout.w - tip.offsetWidth - 6) + "px";
  tip.style.top = (y < tip.offsetHeight + 28 ? y + 24 : y - tip.offsetHeight - 13) + "px";
}
const pointers = new Map();
let drag,
  dist = 0,
  suppress = false;
function local(e) {
  const rect = plot.getBoundingClientRect();
  return [e.clientX - rect.left, e.clientY - rect.top];
}
function middle() {
  const [[x, y], [a, b]] = [...pointers.values()];
  return [(x + a) / 2, (y + b) / 2, Math.hypot(a - x, b - y)];
}
plot.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  const pos = local(e);
  pointers.set(e.pointerId, pos);
  hideTip();
  if (pointers.size === 1) {
    drag = pos;
    suppress = false;
  }
  if (pointers.size === 2) {
    const [x, y, d] = middle();
    drag = [x, y];
    dist = d;
    suppress = true;
  }
  if (!e.target.closest("button")) plot.focus({ preventScroll: true });
});
plot.addEventListener("pointermove", (e) => {
  const [x, y] = local(e);
  if (!pointers.has(e.pointerId)) {
    if (e.pointerType === "touch" || pointers.size) return;
    const t = e.target.closest("[data-id],[data-node]");
    if (!t) {
      hideTip();
      return;
    }
    const n = names[t.dataset.id || t.dataset.node];
    if (
      t.dataset.node &&
      (t.classList.contains("junction") || t.querySelector(".caption") || t.querySelector(".above"))
    ) {
      if (hover !== n) {
        hideTip();
        hover = n;
        highlight(n);
      }
      return;
    }
    hoverOn(n, x, y);
    return;
  }
  pointers.set(e.pointerId, [x, y]);
  if (pointers.size >= 2) {
    const [a, b, d] = middle();
    dx += a - drag[0];
    dy += b - drag[1];
    zoomAt((zoom * d) / Math.max(1, dist), a, b);
    dist = d;
    drag = [a, b];
    suppress = true;
  } else {
    const vx = x - drag[0],
      vy = y - drag[1];
    if (!suppress && Math.hypot(vx, vy) < 5) return;
    suppress = true;
    plot.setPointerCapture(e.pointerId);
    plot.classList.add("drag");
    dx += vx;
    dy += vy;
    drag = [x, y];
    camera();
  }
});
function release(e) {
  if (!pointers.delete(e.pointerId)) return;
  if (pointers.size) drag = [...pointers.values()][0];
  else {
    plot.classList.remove("drag");
    setTimeout(() => (suppress = false), 50);
  }
}
window.addEventListener("pointerup", release);
window.addEventListener("pointercancel", release);
plot.addEventListener("pointerleave", hideTip);
plot.addEventListener("click", (e) => {
  if (suppress) return;
  const t = e.target.closest("[data-id]");
  if (t) navigate(names[t.dataset.id], { scope: root.size < 18 ? root : null });
});
plot.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey && Number.isInteger(e.deltaY) && Math.abs(e.deltaY) >= 50) return;
    if (e.deltaY > 0 && zoom === 1 && !e.ctrlKey) return;
    e.preventDefault();
    const [x, y] = local(e);
    const amount = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    zoomAt(zoom * Math.exp(-clamp(amount * (e.ctrlKey ? 0.009 : 0.002), -0.5, 0.5)), x, y);
  },
  { passive: false },
);
document.addEventListener("keydown", (e) => {
  if (modal.open || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === "INPUT") return;
  if (e.key === "/") {
    e.preventDefault();
    mainInput.focus();
    return;
  }
  if (e.key === "Escape") {
    up();
    return;
  }
  if (!plot.contains(e.target)) return;
  if (["+", "="].includes(e.key)) zoomAt(zoom * 1.5);
  else if (e.key === "-") zoomAt(zoom / 1.5);
  else if (e.key === "Home") reset();
  else if (e.key.startsWith("Arrow")) {
    dx += e.key === "ArrowLeft" ? 55 : e.key === "ArrowRight" ? -55 : 0;
    dy += e.key === "ArrowUp" ? 55 : e.key === "ArrowDown" ? -55 : 0;
    camera();
  } else return;
  e.preventDefault();
});
window.addEventListener("popstate", () => {
  if (modal.open) modal.close();
  readHash();
});
readHash();
new ResizeObserver(() => {
  if (plot.clientWidth !== layout.w || plot.clientHeight !== layout.h) {
    hideTip();
    geometry();
  }
}).observe(plot);
document.fonts.ready.then(camera);

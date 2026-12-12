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

Object.assign(colour, {
  dinosaurs: "#16668a",
  ornithischia: "#9c6131",
  sauropods: "#507347",
  theropods: "#266785",
  birds: "#007a93",
  synapsids: "#ac552b",
  trilobites: "#8c5081",
  tyrants: "#894232",
  pterosaurs: "#a4702c",
  primates: "#ab5934",
  panarthro: "#774c8f",
  ceph: "#993f75",
  proboscidea: "#9b6118",
  bryophytes: "#457a31",
});
Object.assign(aliases, {
  "tyrannosaurus-rex": "trex t rex tyrannosaur",
  "gallus-gallus": "chicken hen rooster",
  "aenocyon-dirus": "canis dirus",
  "smilodon-fatalis": "saber tooth sabre tiger",
  "homo-neanderthalensis": "neanderthals",
  "thylacinus-cynocephalus": "tasmanian tiger",
  "mammuthus-primigenius": "mammoth",
  "otodus-megalodon": "carcharocles megalodon",
  "megaloceros-giganteus": "irish elk",
  "canis-lupus": "gray wolf dog domestic dog canis familiaris",
  paraves: "raptor",
  dinosaurs: "dinosaur t rex prehistoric",
  trilobites: "trilobite",
  "dimetrodon-grandis": "sail back",
  "australopithecus-afarensis": "lucy",
  "felis-catus": "house cat",
});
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

const plot = $("plot"),
  notes = $("notes"),
  modal = $("modal"),
  scene = $("scene"),
  closeSymbol = icon("close");
const number = (n) => fmt(n.total) + " species";
const fmt = (n) => n.toLocaleString("en-GB");
let previousSpot = null;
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

for (const n of nodes) {
  n.leaf = !!n.source;
  if (n.leaf) {
    n.total = 1;
    n.extinct = !!n.source.period;
    n.dead = +n.extinct;
  } else setTotals(n, reg.b[n.id], reg.x[n.id]);
}
for (const n of photos) {
  const [a, trail] = editorialRoute(n.id);
  if (trail) {
    const branch = subclade(names[reg.spine[a]], trail);
    n.path = [...branch.path, n];
  }
}
features.splice(1, 0, names["tyrannosaurus-rex"], names["homo-sapiens"], names["mammuthus-primigenius"]);
Object.assign(short, {
  ornithischia: "Bird-hipped dinosaurs",
  whaleline: "Whale lineage",
  therapsids: "Therapsids",
  tyrants: "Tyrannosaurids",
  horned: "Horned dinosaurs",
  neanderkin: "Humans & Neanderthals",
  elephantini: "Mammoths & Asian elephants",
  panarthro: "Arthropods & kin",
  green: "Green plants",
  hominini: "Humans & chimps",
  ornithodira: "Dinosaurs & pterosaurs",
  synapsids: "Mammals & kin",
  sar: "SAR group",
});
const ageNotes = {
  mammals: [
    "About 187 million years ago",
    "A comparison of platypus, echidna and other mammal genomes dates the split between egg-laying mammals and the lineage that gives birth to live young.",
    "https://www.nature.com/articles/s41586-020-03039-0",
  ],
  monotremes: [
    "About 55 million years ago",
    "A genome study estimates that the ancestors of the platypus and echidnas separated around this time.",
    "https://www.nature.com/articles/s41586-020-03039-0",
  ],
  birds: [
    "At least 66.7 million years ago",
    "The Belgian fossil Asteriornis places relatives of living birds in the Cretaceous, before the mass extinction. The earliest split among their ancestors goes back further.",
    "https://www.repository.cam.ac.uk/items/a1c366b7-1012-46f2-8e3f-91f3c344a478/full",
  ],
  dinosaurs: [
    "About 230 million years ago",
    "Several groups of dinosaurs already existed in the Late Triassic. Their fossils give us a minimum age for the common ancestor.",
    "https://www.nhm.ac.uk/discover/where-did-dinosaurs-come-from.html",
  ],
  flowers: [
    "Over 130 million years ago",
    "Flowering plants were present in the Early Cretaceous. The exact date when their living lineages began to separate is uncertain.",
    "https://www.bristol.ac.uk/news/2010/7321.html",
  ],
  land: [
    "About 475 million years ago",
    "One molecular clock study places the first split among living land plants in the Ordovician. Estimates depend on which fossils researchers use to calibrate the clock.",
    "https://pubmed.ncbi.nlm.nih.gov/23445823/",
  ],
  insects: [
    "About 479 million years ago",
    "A genetic study places the origin of insects in the Early Ordovician. This estimate predates the first evidence of insect flight.",
    "https://pubmed.ncbi.nlm.nih.gov/25378627/",
  ],
  life: [
    "About 4.2 billion years ago",
    "One genetic study places the last universal common ancestor of living cells this far back. Estimates vary considerably.",
    "https://www.nature.com/articles/s41559-024-02461-1",
  ],
  hominini: [
    "6–8 million years ago",
    "The human and chimpanzee lineages separated in Africa. Both continued to evolve.",
    "https://humanorigins.si.edu/education/frequently-asked-questions",
  ],
  neanderkin: [
    "550,000–765,000 years ago",
    "One genome study estimated when the ancestors of modern humans separated from the population ancestral to Neanderthals and Denisovans.",
    "https://www.nature.com/articles/nature12886",
  ],
  archosaurs: [
    "About 240 million years ago",
    "This estimate refers to the split between the crocodile line and the line leading to dinosaurs and pterosaurs.",
    "https://news.ucsc.edu/2014/12/crocodile-genomes/",
  ],
  whalehippo: [
    "About 54 million years ago",
    "This estimate dates the split between the lineages leading to hippos and whales.",
    "https://academic.oup.com/mspecies/article/51/982/100/5661028",
  ],
  elephantini: [
    "About 6.7 million years ago",
    "A study of mitochondrial DNA placed the split between the mammoth and Asian elephant lineages around this time.",
    "https://pubmed.ncbi.nlm.nih.gov/17676977/",
  ],
  elephants: [
    "About 7.6 million years ago",
    "This estimate dates the separation of African elephants from the line leading to mammoths and Asian elephants.",
    "https://pubmed.ncbi.nlm.nih.gov/17676977/",
  ],
  coelurosaurs: [
    "More than 150 million years ago",
    "Bird-like dinosaurs already existed by this time. Their shared ancestor with tyrannosaurs must have lived earlier.",
    "https://www.nhm.ac.uk/discover/why-are-birds-the-only-surviving-dinosaurs.html",
  ],
  amniotes: [
    "Over 300 million years ago",
    "The oldest known amniote bones set a minimum age for this fork. Footprints from Australia may push the split considerably further back.",
    "https://www.nhm.ac.uk/discover/news/2025/may/earliest-reptile-footprints-could-be-first-known-signs-true-terrestrial-life.html",
  ],
};
const examples = [
  ["tyrannosaurus-rex", "alcedo-atthis"],
  ["homo-sapiens", "homo-neanderthalensis"],
  ["mammuthus-primigenius", "elephas-maximus"],
  ["balaenoptera-musculus", "hippopotamus-amphibius"],
  ["homo-sapiens", "amanita-muscaria"],
  ["alcedo-atthis", "crocodylus-niloticus"],
];
let root = life,
  chosen = null,
  pair = null,
  sheet = null,
  feature = 0,
  mode = "tree",
  epoch = 0,
  screenHash = "",
  menuEpoch = 0;
const ref = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)} ↗</a>`;
const mark = (n) =>
  n.extinct ? '<span class="died" title="Extinct" aria-label="Extinct">† </span>' : "";
const jump = (n, label, cls = "") => `<button data-open="${n.id}" class="${cls}">${esc(label)}</button>`;
const pic = (n) => (n.photo ? image(n) : emblem(n));
const totalTag = (n) => (n.total !== undefined ? number(n) : n.sci);
const rowTitle = (n) =>
  n.leaf ? (n.name !== n.sci ? n.sci : n.source?.period || n.interval || "") : totalTag(n);
const subtext = (n) => [n.extinct ? "Extinct" : "", rowTitle(n)].filter(Boolean).join(" · ");
function listRow(n, action = "open", cls = "result") {
  const data = n.id ? `data-${action}="${n.id}"` : `data-slot="${n.slot}" data-act="${action}"`;
  return `<button class="${cls}" ${data}>${pic(n)}<span>${mark(n)}${esc(n.name)}<small>${esc(subtext(n))}</small></span>${icon("next")}</button>`;
}
function pathList(list) {
  return (
    '<ol class="lines">' +
    list
      .map(
        (n) =>
          `<li style="--colour:${n.colour}"><button data-open="${n.id}">${esc(n.name)}${n.name !== n.sci ? "<small>" + esc(n.sci) + "</small>" : ""}</button></li>`,
      )
      .join("") +
    "</ol>"
  );
}
function fullLine(id) {
  const n = names[id];
  showDialog(
    n.name,
    `<p class="minor">Follow the named branches from cellular life. Select any group to open it.</p>${pathList(n.path)}`,
  );
}
const shareButton = () =>
  `<button data-share aria-label="Copy link" title="Copy link">${icon("share")}</button>`;
const closeButton = () =>
  `<button data-end title="Close comparison" aria-label="Close comparison">${icon("close")}</button>`;
function summaryLine(n) {
  return `<div class="subhead"><span class="kicker">Lineage</span><button data-line="${n.id}">Full lineage</button></div>${pathList(n.path.slice(-4, -1))}`;
}
function statusLabel(n) {
  if (n.leaf) return n.extinct ? "Extinct species" : n.extra ? "Species record" : "Species";
  return n.extinct ? "Extinct group" : n.extra ? "Classification" : "Branch";
}
function links(n) {
  const s = n.source,
    entry = n.extra ? [null, null, n.taxon] : reg.links[n.id],
    id = entry?.[2];
  let out = "";
  if (s?.taxon) out += ref("https://www.gbif.org/species/" + s.taxon, "GBIF");
  if (id < 0) out += `<button class="link" data-pb="${n.id}">Fossil record</button>`;
  if (id > 0) out += ref("https://tree.opentreeoflife.org/taxonomy/browse?id=" + id, "Open Tree");
  if (s?.page) out += ref(s.page, "Read more");
  if (n.photo) out += `<button class="link" data-image="${n.photo}">Image credit</button>`;
  return `<div class="links">${out}</div>`;
}
function ageCard(n) {
  const age = ageNotes[n.id];
  return age
    ? `<div class="date"><h3>${age[0]}</h3><p>${age[1]} ${ref(age[2], "Source")}</p></div>`
    : "";
}
function exampleRow(a, b) {
  const [l, r] = [names[a], names[b]];
  return `<button class="example" data-pair="${a}/${b}"><span class="two">${pic(l)}${pic(r)}</span><span>${esc(l.name)} <i>and</i> ${esc(r.name)}</span>${icon("next")}</button>`;
}
function sampleNotes(n) {
  return `<div class="bar"><span class="kicker">Species in focus</span><div class="flex"><button data-step="-1" aria-label="Previous species">${icon("prev")}</button><button data-step="1" aria-label="Next species">${icon("next")}</button></div></div>
 ${photoButton(n)}<h2>${mark(n)}${esc(n.name)}</h2><p class="latin">${esc(n.sci)}</p>
 <p class="copy">${esc(n.note)}</p>
 <button class="primary wide" data-open="${n.id}">Find in tree ${icon("arrow")}</button>
 <div class="subhead"><span class="kicker">Shared ancestry</span></div>
 ${examples
   .slice(0, 3)
   .map((t) => exampleRow(...t))
   .join("")}`;
}
function fieldNotes(n) {
  const leaf = n.leaf;
  let age = n.source?.period;
  const title = `<h2>${mark(n)}${esc(n.name)}</h2>${n.sci !== n.name ? `<p class="latin">${esc(n.sci)}</p>` : ""}`;
  let info = "";
  if (n.extra) {
    const classification = `<em>${esc(n.sci)}</em> belongs to ${esc(n.up.name)}. The nearest illustrated group is ${jump(n.anchor, n.anchor.name, "link")}.`;
    info = leaf
      ? classification
      : `This group lies within ${jump(n.up, n.up.name, "link")}. Select a species to trace its ancestry.`;
    if (n.interval)
      info += `<p class="record">Fossil intervals in the Paleobiology Database<br><b>${esc(n.interval)}</b></p>`;
  }
  const back =
    n === life
      ? ""
      : `<button data-open="${n.up.id}" title="Up to ${esc(n.up.name)}" aria-label="Parent branch">${icon("prev")}</button>`;
  const bar = `<div class="bar"><span class="kicker">${statusLabel(n)}</span><div class="flex">${shareButton()}${back}</div></div>`;
  const description = `<p class="copy">${n.note ? esc(n.note) : info}</p>`;
  if (leaf)
    return (
      bar +
      (n.photo ? photoButton(n) : emblem(n, true)) +
      title +
      (age ? `<span class="era">${age}</span>` : "") +
      description +
      `<button class="primary wide" data-comp="${n.id}">Compare with another species ${icon("compare")}</button>
 ${photoControl(n)}${summaryLine(n)}${links(n)}
 ${n.extra ? '<p class="minor provenance">This placement follows the ' + (n.extinct ? "Paleobiology Database" : "Open Tree Taxonomy") + ". The catalogue uses scientific names to match records.</p>" : ""}`
    );
  return (
    bar +
    (n.photo ? photoButton(n) : "") +
    title +
    `<div class="totals">${number(n)}${n.dead ? " · " + fmt(n.dead) + " marked extinct" : ""}</div>` +
    description +
    `<button class="primary wide" data-index="${n.id}">Browse ${number(n)} ${icon("list")}</button>` +
    (n.photo ? `<p class="minor pictured">Pictured here · ${jump(n.rep, n.rep.name, "link")}</p>` : "") +
    ageCard(n) +
    (n.kids.length
      ? `<div class="subhead"><span class="kicker">Branches</span><button data-line="${n.id}">Full lineage</button></div>${n.kids.map((c) => listRow(c, "open", "child")).join("")}`
      : summaryLine(n)) +
    links(n)
  );
}
function compareNotes() {
  const [a, b] = pair,
    common = lca(a, b);
  const depth = common.path.length - 1;
  const evidence = !common.extra && !a.extra && !b.extra && common.kids.length === 2;
  const date = !a.extra && !b.extra ? ageCard(common) : "";
  return `<div class="bar"><span class="kicker">Compare species</span><div class="flex">${shareButton()}${closeButton()}</div></div>
 ${pair.map((n, i) => `<div class="pin" style="--tone:${pairTones[i]}"><button data-open="${n.id}" title="Open species">${pic(n)}<span><b>${String.fromCharCode(65 + i)}</b> ${mark(n)}${esc(n.name)}<small>${esc(n.sci === n.name ? n.source?.period || "" : n.sci)}</small></span></button><button data-change="${i}">Change</button></div>`).join("")}
 <div class="answer"><span class="kicker">${evidence ? "Last common ancestor" : "Closest shared branch"}</span>
 <h2>${esc(common.name)}</h2>${common.name === common.sci ? "" : `<p class="latin">${esc(common.sci)}</p>`}
 <p class="copy">${evidence ? "The green fork represents the ancestral population from which both lineages descend." : "This is the smallest group shown that contains both species. Their last common ancestor may have lived more recently than this fork suggests."}</p>
 <button class="primary wide" data-routes>Trace both lineages ${icon("branch")}</button>
 ${date}${common.note ? `<p class="description">${esc(common.note)}</p>` : ""}
 ${jump(common, "Explore " + common.name, "secondary wide")}
 <button class="depth" data-line="${common.id}">${depth ? fmt(depth) + " named " + (depth === 1 ? "step" : "steps") + " from cellular life" : "At the root of cellular life"} ${icon("next")}</button>
 <p class="minor">Every named group counts as one step. Some lineages have been studied in more detail than others. The count gives no measure of time.</p></div>`;
}
function routes() {
  const [a, b] = pair,
    m = lca(a, b);
  showDialog(
    "The two lineages",
    `<p>Both paths begin at ${jump(m, m.name, "link")}. The list includes groups that the drawing skips to make room for the labels.</p><details class="commonTrail"><summary>Shared path from cellular life</summary>${pathList(m.path)}</details><div class="routes">${pair.map((n, i) => `<div style="--tone:${pairTones[i]}"><h3>${String.fromCharCode(65 + i)} · ${esc(n.name)}</h3>${pathList(n.path.slice(m.path.length))}</div>`).join("")}</div>`,
  );
}
function breadcrumbs() {
  const n = pair ? lca(...pair) : root;
  const item = (key, label, cls = "") =>
    `<button data-open="${key.id}" class="${cls}" title="${esc(label)}">${esc(label)}</button>`;
  const home = item(life, "All life", "home");
  if (pair)
    return `${home} ${icon("next")}<button data-line="${n.id}" class="shared-title" title="Shared path to ${esc(n.name)}">${esc(fmtName(n))}</button>`;
  if (n === life && !pair && !sheet)
    return `<strong>All life</strong><span class="count">${number(life)}</span>`;
  const up =
    n !== life
      ? `<button class="go-up" data-open="${n.up.id}" title="Up to ${esc(n.up.name)}" aria-label="Up to ${esc(n.up.name)}">${icon("prev")}</button>`
      : "";
  return `${up}${home}${n.path.length > 2 ? `<button class="more" title="Show lineage" aria-label="Show lineage" data-line="${n.id}">…</button>` : ""}${n.up && n.up !== life ? item(n.up, displayName(n.up), "intermediate") : ""}
 ${icon("next")}<strong title="${esc(n.name)}">${esc(pair ? "Comparison" : displayName(n))}</strong>`;
}
function draw(resetView = true) {
  clearHover();
  $("crumbs").innerHTML = breadcrumbs();
  $("treeMode").setAttribute("aria-pressed", mode === "tree");
  $("circleMode").setAttribute("aria-pressed", mode === "circle");
  $("hint").innerHTML = sheet
    ? pager()
    : pair
      ? "Follow A and B to the green fork"
      : `<span class="hint-wide">Scroll to zoom · </span>Select a branch to explore`;
  $("extinct").hidden = !root.dead && !pair;
  if (resetView) reset(true);
  chart();
}
function render() {
  draw();
  notes.innerHTML = pair
    ? compareNotes()
    : root === life && !chosen && !sheet
      ? sampleNotes(features[feature])
      : fieldNotes(chosen || root);
  notes.scrollTop = 0;
  if (root !== life || chosen || pair || sheet) {
    const title = pair
      ? "See the shared ancestor"
      : chosen
        ? "Read about " + chosen.name
        : "Explore " + root.name;
    notes.insertAdjacentHTML(
      "afterbegin",
      `<button class="open-notes" data-notes>${esc(title)} ${icon("next")}</button>`,
    );
  }
  $("status").textContent = pair ? "Shared branch, " + lca(...pair).name : (chosen || root).name;
  $("compareBtn").classList.toggle("engaged", !!pair);
  window.scrollTo(0, 0);
}
function notice(message) {
  $("notice").hidden = false;
  $("notice").textContent = message;
}
function failed(err) {
  console.warn(err);
  notice("This record could not load. Check your connection and try again.");
  setTimeout(() => ($("notice").hidden = true), 5000);
}
function stateHash() {
  const path = pair
    ? "compare/" + pair.map((n) => n.id).join("/")
    : sheet && !chosen
      ? `list/${root.id}/${sheet.offset}/${sheet.onlyDead ? 1 : 0}`
      : chosen
        ? chosen.extra
          ? chosen.id
          : root.id + "/" + chosen.id
        : root.id;
  return "#" + path + (mode === "circle" ? "?circle" : "");
}
function remember() {
  const h = stateHash();
  if (location.hash !== h) history.pushState(null, "", h);
  screenHash = h;
}
function bucketSize() {
  return plot.clientWidth < 520 ? 6 : 8;
}
function pager() {
  const { total, offset, tips } = sheet;
  return `<span class="pager"><button data-page="-1" aria-label="Previous page" ${!offset ? "disabled" : ""}>${icon("prev")}</button>${fmt(offset + 1)}–${fmt(offset + tips.length)} of ${fmt(total)}<button data-page="1" aria-label="Next page" ${offset + tips.length >= total ? "disabled" : ""}>${icon("next")}</button></span>`;
}
async function pageFor(scope, offset = 0, onlyDead = false, n = null) {
  await hydrate(scope);
  const total = onlyDead ? scope.dead : scope.total;
  if (!total) throw Error("No records");
  const size = bucketSize();
  if (n?.extra) {
    const i =
      Math.abs(n.slot) -
      1 -
      scope[n.extinct ? "x" : "b"][0] +
      (n.extinct && !onlyDead ? scope.total - scope.dead : 0);
    offset = Math.max(0, Math.min(i - Math.floor(size / 2), total - size));
  }
  offset = clamp(offset, 0, total - 1);
  const tips = await sliceOf(scope, offset, size, onlyDead);
  return { offset, onlyDead, tips, total };
}
function near(n) {
  let group = n.up;
  while (group.up && group.up.size <= 10) group = group.up;
  return group;
}
async function visit(request = {}, push = true) {
  if (onTree && request.selection?.leaf) {
    pick(request.selection);
    return;
  }
  if (request.compare) onTree = false;
  showTarget();
  const token = ++epoch;
  if (modal.open) modal.close();
  closeSearch();
  if (document.activeElement === mainInput) plot.focus({ preventScroll: true });
  $("notice").hidden = true;
  let waiting = setTimeout(() => {
    if (token === epoch) notice("Opening the branch…");
  }, 220);
  try {
    let {
      selection = null,
      scope = null,
      compare = null,
      offset = 0,
      onlyDead = false,
      list = false,
    } = request;
    if (compare) {
      compare = await Promise.all(
        compare.map((item) => (typeof item === "string" ? resolveId(item) : item)),
      );
      if (compare.some((n) => !n?.leaf) || compare[0] === compare[1])
        throw Error("Select two different species");
      scope = life;
      selection = null;
    } else {
      if (typeof selection === "string") selection = await resolveId(selection);
      if (typeof scope === "string") scope = await resolveId(scope);
      if (!selection?.leaf && selection) {
        scope = selection;
        selection = null;
      }
      if (scope?.leaf || (selection && scope && !has(selection, scope))) scope = null;
      if (!scope) scope = selection?.up ? (selection.extra ? selection.up : near(selection)) : life;
      if (selection?.extra) {
        await hydrate(scope);
        while (scope.extra && scope.total < 3) {
          scope = scope.up;
          await hydrate(scope);
        }
        await hydrate(selection.up);
        list = true;
      }
      if (scope.extra) list = true;
    }
    const page = list ? await pageFor(scope, offset, onlyDead, selection) : null;
    if (token !== epoch) return;
    pair = compare;
    chosen = selection;
    root = scope;
    sheet = page;
    if (push) remember();
    $("notice").hidden = true;
    render();
  } catch (err) {
    if (token === epoch) failed(err);
  } finally {
    clearTimeout(waiting);
  }
}
function showTarget() {
  const el = $("pickBanner");
  el.hidden = !onTree;
  if (!onTree) return;
  const first = picking[1 - target];
  el.innerHTML = `<strong style="color:${pairTones[target]}">${target ? "B" : "A"}</strong><span>${first ? "Compare " + esc(first.name) + " with…" : "Choose the first species"}</span><button data-change-pick>${icon("search")} Search</button><button data-cancel aria-label="Cancel selection">${icon("close")}</button>`;
}
function selectNode(n) {
  if (!n) return;
  if (onTree && n.leaf) {
    if (n === picking[1 - target]) {
      notice("Choose a different species.");
      setTimeout(() => ($("notice").hidden = true), 1800);
    } else pick(n);
    return;
  }
  if (n === root && !pair && !chosen) {
    if (n === life)
      showDialog(
        "Cellular life",
        `<p>${esc(life.note)}</p>${life.kids.map((k) => listRow(k)).join("")}`,
      );
    else browse(n);
    return;
  }
  if (sheet && n.leaf && sheet.tips.includes(n)) {
    chosen = n;
    remember();
    render();
  } else
    visit({
      selection: n,
      scope: n.leaf && !pair && has(n, root) && root.size <= 14 && !sheet ? root : null,
    });
}
function up() {
  if (pair) {
    visit({ scope: lca(...pair) });
    return;
  }
  visit({ scope: chosen ? root : root.up || life });
}
function readHash() {
  onTree = false;
  const h = location.hash.slice(1).split("?"),
    parts = h[0].split("/");
  mode = h[1] === "circle" ? "circle" : "tree";
  if (parts[0] === "compare" && parts.length === 3) return visit({ compare: parts.slice(1) }, false);
  if (parts[0] === "list")
    return visit(
      {
        list: true,
        scope: parts[1],
        offset: Math.max(0, parseInt(parts[2], 10) || 0),
        onlyDead: parts[3] === "1",
      },
      false,
    );
  return visit({ selection: parts.at(-1), scope: parts.length > 1 ? parts[0] : null }, false);
}

const lookupMarkup =
  searchBox("query", "Search species or groups") +
  '<div id="options" class="results" role="listbox" aria-label="Results" hidden></div>';
$("mainSearch").innerHTML = lookupMarkup;
const mainInput = $("query"),
  options = $("options");
mainInput.setAttribute("role", "combobox");
mainInput.setAttribute("aria-controls", "options");
mainInput.setAttribute("aria-expanded", "false");
mainInput.setAttribute("aria-autocomplete", "list");
let searchEpoch = 0,
  active = -1,
  picking = [null, null],
  target = 0,
  onTree = false;
function closeSearch() {
  searchEpoch++;
  options.hidden = true;
  mainInput.value = "";
  mainInput.setAttribute("aria-expanded", "false");
  mainInput.removeAttribute("aria-activedescendant");
  active = -1;
}
function resultRank(n, q) {
  const s = flat(n.sci),
    t = flat(n.name);
  return s === q || t === q ? 0 : s.startsWith(q) || t.startsWith(q) ? 1 : t.includes(" " + q) ? 2 : 3;
}
function resultsBox(input, box, action, initial, filter = () => true, empty = false) {
  let pending = 0,
    timeout = 0;
  function renderResults(list, tail = "") {
    const html = Array.isArray(list) ? list.map((n) => listRow(n, action)).join("") : list;
    box.innerHTML =
      (html || tail
        ? ""
        : "<p>No match. Try the start of a scientific name or a different spelling.</p>") +
      html +
      tail;
    box.scrollTop = 0;
    active = -1;
    if (input === mainInput) {
      [...box.querySelectorAll(".result")].forEach((el, i) => {
        el.id = "option" + i;
        el.setAttribute("role", "option");
        el.tabIndex = -1;
      });
      mainInput.removeAttribute("aria-activedescendant");
    }
  }
  async function run() {
    const id = ++pending,
      t = input.value.trim(),
      q = flat(t),
      turn = searchEpoch;
    clearTimeout(timeout);
    if (input === mainInput) {
      box.hidden = false;
      mainInput.setAttribute("aria-expanded", "true");
    }
    if (!t) return initial(renderResults);
    const local = searchResults(q, all).filter(filter).slice(0, 18);
    const want = t.length >= 2 && !empty;
    renderResults(local, want ? '<p class="minor">Searching the catalogue…</p>' : "");
    if (want)
      timeout = setTimeout(async () => {
        try {
          const extra = await extraResults(t, action === "fossil");
          if (
            pending !== id ||
            !input.isConnected ||
            turn !== searchEpoch ||
            input.value.trim() !== t ||
            active !== -1
          )
            return;
          renderResults(
            [...local, ...extra.filter(filter)]
              .sort((a, b) => resultRank(a, q) - resultRank(b, q))
              .slice(0, 32),
          );
        } catch {
          if (pending === id && turn === searchEpoch)
            renderResults(
              local,
              "<p>The extended catalogue could not load. Check your connection and try again.</p>",
            );
        }
      }, 145);
  }
  input.addEventListener("input", run);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && input === mainInput) {
      e.preventDefault();
      e.stopPropagation();
      closeSearch();
      input.blur();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Enter"].includes(e.key)) return;
    if (box.hidden) run();
    const opts = [...box.querySelectorAll(".result")];
    if (!opts.length) return;
    e.preventDefault();
    if (e.key === "Enter") {
      opts[Math.max(0, active)]?.click();
      return;
    }
    active = (active + (e.key === "ArrowDown" ? 1 : active === -1 ? 0 : -1) + opts.length) % opts.length;
    opts.forEach((el, i) => {
      el.classList.toggle("active", i === active);
      el.setAttribute("aria-selected", i === active);
    });
    if (opts[active].id) input.setAttribute("aria-activedescendant", opts[active].id);
    opts[active].scrollIntoView({ block: "nearest" });
  });
  return run;
}
const startSearch = resultsBox(mainInput, options, "open", (put) =>
  put(
    [
      "homo-sapiens",
      "tyrannosaurus-rex",
      "birds",
      "mammuthus-primigenius",
      "flowers",
      "trilobites",
      "fungi",
    ].map((k) => names[k]),
  ),
);
mainInput.onfocus = startSearch;
mainInput.onclick = () => {
  if (options.hidden) startSearch();
};
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#mainSearch") && !options.hidden) closeSearch();
});
$("mainSearch").addEventListener("focusout", () =>
  setTimeout(() => {
    if (!$("mainSearch").contains(document.activeElement) && !options.hidden) closeSearch();
  }, 50),
);
function openCompare(a = null, b = null, index = a ? 1 : 0) {
  closeSearch();
  picking = [a, b];
  target = index;
  ++menuEpoch;
  const slots = picking
    .map(
      (n, i) =>
        `<button class="slot ${i === target ? "selected" : ""}" style="--tone:${pairTones[i]}" data-pin="${i}" aria-pressed="${i === target}"><b>${i ? "B" : "A"}</b>${n ? pic(n) : ""}<span>${n ? esc(n.name) : "Choose a species"}</span></button>`,
    )
    .join("");
  const label = "Search for species " + (target ? "B" : "A");
  showDialog(
    "Compare two species",
    `<div class="pins">${slots}</div><div class="lookup">${searchBox("pickQuery", label)}</div>
 <button class="pickTree" data-ontree>${icon("branch")} Choose ${index ? "B" : "A"} on the tree ${icon("arrow")}</button><div class="results" id="pickList"></div>`,
  );
  const other = picking[1 - index];
  const suggestions = other
    ? [
        "homo-sapiens",
        "homo-neanderthalensis",
        "pan-troglodytes",
        "tyrannosaurus-rex",
        "gallus-gallus",
        "alcedo-atthis",
        "crocodylus-niloticus",
        "mammuthus-primigenius",
        "amanita-muscaria",
      ]
        .map((id) => names[id])
        .filter((n) => n !== other)
    : null;
  const eligible = (n) => n.leaf && n.sci !== other?.sci;
  resultsBox(
    $("pickQuery"),
    $("pickList"),
    "pick",
    (put) => {
      if (suggestions) put(suggestions);
      else
        put(
          '<div class="kicker">Try a comparison</div>' +
            examples.map((x) => exampleRow(...x)).join("") +
            '<div class="kicker">Choose the first species</div>' +
            features
              .slice(0, 8)
              .map((n) => listRow(n, "pick"))
              .join(""),
        );
    },
    eligible,
  )();
}
function pick(n) {
  if (!n.leaf || n === picking[1 - target]) return;
  picking[target] = n;
  if (picking.every(Boolean)) {
    onTree = false;
    visit({ compare: picking });
  } else if (onTree) {
    target = 1 - target;
    closeSearch();
    modal.close();
    showTarget();
  } else openCompare(...picking, 1 - target);
}
async function browse(scope = pair ? lca(...pair) : root, tab = "illustrated") {
  closeSearch();
  const id = ++menuEpoch;
  if (scope.extra && !scope.leaf && scope.total === undefined) await hydrate(scope);
  if (scope.leaf || !scope.total) scope = life;
  if (!scope.leaves.length && tab === "illustrated") tab = "all";
  if (!scope.dead && tab === "extinct") scope = life;
  const only = tab === "extinct",
    max = only ? scope.dead : scope.total;
  const btn = (k, t) =>
    `<button data-browse="${k}" data-scope="${scope.id}" aria-pressed="${tab === k}">${t}</button>`;
  const intro = scope === life ? "All life" : scope.name;
  showDialog(
    "Browse species",
    `<div class="indexScope"><b>${esc(intro)}</b>${scope !== life ? btn(tab, "All life").replace('data-scope="' + scope.id + '"', 'data-scope="life"') : ""}</div>
 <div class="tabs">${scope.leaves.length ? btn("illustrated", "Illustrated") : ""}${btn("all", "All species")}${scope.dead ? btn("extinct", "Extinct †") : ""}</div>
 <div class="lookup">${searchBox("browseQuery", tab === "illustrated" ? "Filter the illustrations" : only ? "Search all extinct species" : "Search the whole catalogue")}</div><div class="results" id="bookRows"></div>
 <div class="bottomBar" id="bookFoot"></div>`,
  );
  const rows = $("bookRows"),
    foot = $("bookFoot"),
    input = $("browseQuery");
  let offset = 0,
    page = 0;
  const chosenSet =
    tab === "illustrated" ? scope.leaves : only ? scope.leaves.filter((k) => k.extinct) : [];
  const order = chosenSet.slice().sort(byName);
  const drawList = async (put) => {
    ++page;
    if (tab === "illustrated") {
      put(order);
      foot.textContent = fmt(order.length) + " illustrated species";
      return;
    }
    if (only && order.length && offset === 0) {
      put(
        '<div class="kicker">Illustrated fossils and recent extinctions</div>' +
          order.map((n) => listRow(n)).join(""),
      );
      foot.innerHTML = `<span>${fmt(max)} marked extinct</span><button id="browseAll" class="primary">Full list ${icon("next")}</button>`;
      $("browseAll").onclick = () => {
        offset = 1;
        showPage(0);
      };
      return;
    }
    showPage(0);
    async function showPage(i) {
      const tick = ++page;
      offset = i;
      foot.innerHTML = "";
      put("<p>Opening records…</p>");
      try {
        const list = await sliceOf(scope, i, 40, only);
        if (id !== menuEpoch || tick !== page || input.value) return;
        put(list);
        foot.innerHTML = `<button id="prevBook" title="Previous page" aria-label="Previous page" ${i ? "" : "disabled"}>${icon("prev")}</button><button id="jumpBook" title="Jump to a record" aria-label="Records ${i + 1} to ${i + list.length} of ${max}. Jump to a record">${fmt(i + 1)}–${fmt(i + list.length)} of ${fmt(max)}</button><button id="nextBook" aria-label="Next page" title="Next page" ${i + list.length >= max ? "disabled" : ""}>${icon("next")}</button><button id="pageTree" class="primary">View on tree</button>`;
        $("jumpBook").onclick = () => {
          foot.innerHTML = `<form class="jumpform"><label>Go to record <input aria-label="Go to record" type="number" min="1" max="${max}" value="${i + 1}" required></label><button type="submit" class="primary">Go</button><button type="button" id="lucky">Random</button></form>`;
          const pos = foot.querySelector("input");
          pos.focus();
          pos.select();
          foot.querySelector("form").onsubmit = (e) => {
            e.preventDefault();
            showPage(Number(pos.value) - 1);
          };
          $("lucky").onclick = () => showPage(Math.floor(Math.random() * max));
        };
        $("nextBook").onclick = () => showPage(i + 40);
        $("prevBook").onclick = () => showPage(Math.max(0, i - 40));
        $("pageTree").onclick = () => visit({ scope, offset: i, onlyDead: only, list: true });
      } catch {
        put("<p>Could not open this page. Try another branch or open the illustrated list.</p>");
      }
    }
  };
  input.addEventListener("input", () => {
    foot.textContent = input.value && tab !== "illustrated" ? "Matches across the whole tree" : "";
  });
  resultsBox(
    input,
    rows,
    only ? "fossil" : "open",
    drawList,
    (n) => n.leaf && (tab !== "illustrated" || scope.leaves.includes(n)) && (!only || n.extinct),
    tab === "illustrated",
  )();
}
function guide() {
  showDialog(
    "Reading the tree",
    `<h3>Follow a fork</h3><p>Read from left to right, or from the centre outwards in Circle view. Each fork stands for shared ancestry. The tips show a selection of species and groups. The numbers count catalogue records in each branch.</p>
 <h3>Move through the branches</h3><p>Select a group name or its portrait to open the branch. The path above the tree leads back. Scroll over the diagram or pinch to magnify it. Drag to move and select the percentage to fit it again.</p>
 <h3>Find a species</h3><p>Search by common or scientific name. For the full catalogue, start with the first letters of the name. Under Browse, switch from the illustrated selection to all species. Select Extinct to find records marked †. Many species have no verified status.</p>
 <h3>Trace two lineages</h3><p>Choose Compare species or try the pair below. Follow A and B back to their green fork. The branches show relationships. Their length carries no information about time.</p>${exampleRow(...examples[0])}
 <h3>Keyboard</h3><p>Press / to search and Enter to open a result. Use + and − to zoom, the arrow keys to move, Home to fit, and Escape to go up a branch.</p>
 <button class="link" data-methods>Model, scope and sources</button>`,
  );
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  try {
    if (d.slot) {
      const token = ++menuEpoch;
      b.setAttribute("aria-busy", "true");
      const n = await entryAt(+d.slot);
      if (token !== menuEpoch) return;
      if (d.act === "pick") pick(n);
      else visit({ selection: n });
    } else if (d.open || d.fossil) visit({ selection: names[d.open || d.fossil] });
    else if (d.image) openImage(names[d.image]);
    else if (d.field) fieldPhotos(names[d.field]);
    else if (d.pb) paleoRecord(names[d.pb]);
    else if (d.notes !== undefined)
      notes.scrollIntoView({ block: "start", behavior: noMotion.matches ? "instant" : "smooth" });
    else if (d.line) fullLine(d.line);
    else if (d.step) {
      feature = (feature + Number(d.step) + features.length) % features.length;
      notes.innerHTML = sampleNotes(features[feature]);
      notes.querySelector('[data-step="' + d.step + '"]').focus({ preventScroll: true });
    } else if (d.share !== undefined) share(b);
    else if (d.dismiss !== undefined) modal.close();
    else if (d.ontree !== undefined) {
      modal.close();
      onTree = true;
      if (pair) visit({ scope: lca(...pair) });
      else showTarget();
    } else if (d.changePick !== undefined) openCompare(...picking, target);
    else if (d.cancel !== undefined) {
      onTree = false;
      showTarget();
    } else if (d.comp) openCompare(names[d.comp]);
    else if (d.change !== undefined) openCompare(...pair, Number(d.change));
    else if (d.pin !== undefined) openCompare(...picking, Number(d.pin));
    else if (d.pick) pick(names[d.pick]);
    else if (d.pair) visit({ compare: d.pair.split("/") });
    else if (d.end !== undefined) visit({ scope: life });
    else if (d.routes !== undefined) routes();
    else if (d.index) browse(names[d.index], "all");
    else if (d.browse) browse(names[d.scope], d.browse);
    else if (d.page)
      visit({
        scope: root,
        list: true,
        offset: Math.max(0, sheet.offset + +d.page * bucketSize()),
        onlyDead: sheet.onlyDead,
      });
    else if (d.methods !== undefined) {
      modal.close();
      $("methods").open = true;
      $("methods").scrollIntoView();
      $("methods").querySelector("summary").focus({ preventScroll: true });
    }
  } catch (err) {
    if (modal.open) modal.close();
    failed(err);
  }
});
modal.addEventListener("click", (e) => {
  if (e.target !== modal) return;
  const box = modal.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
    modal.close();
});
modal.addEventListener("close", () => {
  ++menuEpoch;
  if (previousSpot?.isConnected && document.activeElement === document.body)
    previousSpot.focus({ preventScroll: true });
});
$("brand").onclick = () => visit();
$("browse").onclick = () => browse();
$("extinct").onclick = () => browse(pair ? life : root, "extinct");
$("guide").onclick = guide;
$("compareBtn").onclick = () =>
  onTree ? openCompare(...picking, target) : pair ? openCompare(...pair, 0) : openCompare(chosen);
for (const key of ["tree", "circle"])
  $(key + "Mode").onclick = () => {
    if (mode !== key) {
      mode = key;
      remember();
      draw();
    }
  };
document.addEventListener("keydown", (e) => {
  if (
    modal.open ||
    e.metaKey ||
    e.altKey ||
    e.ctrlKey ||
    e.target.matches("input,select,textarea") ||
    e.target.closest("footer")
  )
    return;
  const key = e.key;
  if (key === "/") mainInput.focus();
  else if (key === "Escape") {
    if (onTree) {
      onTree = false;
      showTarget();
    } else if (goal.z > 1) reset();
    else up();
  } else if (key === "Home" || key === "0") reset();
  else if (["+", "="].includes(key)) zoomAt(goal.z * 1.4);
  else if (key === "-") zoomAt(goal.z / 1.4);
  else if (key.startsWith("Arrow") && goal.z > 1)
    setView(
      goal.z,
      goal.x + ({ ArrowLeft: 55, ArrowRight: -55 }[key] || 0),
      goal.y + ({ ArrowUp: 55, ArrowDown: -55 }[key] || 0),
    );
  else return;
  e.preventDefault();
});
initControls();
let lastSize = "";
new ResizeObserver(() => {
  const key = plot.clientWidth + "," + plot.clientHeight;
  if (lastSize && key !== lastSize) {
    draw();
  }
  lastSize = key;
}).observe(plot);
document.fonts.ready.then(() => {
  if (scene.children.length) chart();
});
window.addEventListener("hashchange", readHash);
readHash();

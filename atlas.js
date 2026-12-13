"use strict";
// The taxonomic order used by the catalogue also indexes its image files.
// Keep it intact. For the poster, rotate sister branches so the smaller
// side branches precede the next named section. Every clade stays contiguous.
const anchors =
  "bacteria archaea eukaryotes plastids flowers eudicots fungi holo bilateria moult insects chordates amphibians reptiles ornithodira birds synapsids"
    .split(" ")
    .map((id) => names[id]);
const order = [];
for (let n of taxa.slice().reverse()) {
  n.section = anchors.indexOf(n);
  n.branches = n.kids.slice().sort((a, b) => a.section - b.section);
  if (n.section < 0) n.section = n.branches.find((q) => q.section >= 0)?.section ?? -1;
}
function walkPoster(n) {
  n.start = order.length;
  if (n.leaf) order.push(n);
  else n.branches.forEach(walkPoster);
  n.end = order.length;
  n.centre = (n.start + n.end) / 2;
}
walkPoster(life);
const priority = new Map();
for (const [id, list] of Object.entries(specimens)) {
  const group = names[id];
  for (const [i, key] of list.split(/\s+/).entries()) {
    const n = names[key];
    if (!n?.leaf || !contains(group, n)) throw Error("Unknown exemplar " + key);
    priority.set(n, 100 - i);
  }
}
for (const list of Object.values(moreSpecimens))
  for (const [i, id] of list.split(/\s+/).entries()) {
    const n = names[id];
    if (!priority.has(n)) priority.set(n, 60 - i);
  }
const choices = [...priority.keys()].sort((a, b) => priority.get(b) - priority.get(a));
// Only a few species have editorial priority. The remaining places go
// to representatives of different branches within the same interval.
// A split is a division of paper, never a proposed biological fork.
// Prefer a real branch boundary near the centre and avoid cutting into
// a large child when a slightly unequal split would keep it together.
function splitIndex(lo, hi) {
  const mid = (lo + hi) / 2,
    radius = (hi - lo) * 0.115;
  let best = Math.floor(mid),
    bestCost = Infinity;
  for (
    let i = Math.max(lo + 1, Math.ceil(mid - radius));
    i <= Math.min(hi - 1, Math.floor(mid + radius));
    i++
  ) {
    const cost = shared(order[i - 1], order[i]).depth + (Math.abs(mid - i) / radius) * 1.7;
    if (cost < bestCost) {
      best = i;
      bestCost = cost;
    }
  }
  return best;
}
// A specimen keeps its column in both halves of a magnification. Each
// successive cut only fills the vacant places. This makes it impossible
// for a popular species or a hovered label to evict an earlier portrait.
function fillRow(row, inherited) {
  const { lo, hi } = row;
  const samples = Array(columns).fill(null);
  for (const [i, n] of (inherited || []).entries()) if (n && n.start >= lo && n.start < hi) samples[i] = n;
  const count = Math.min(columns, hi - lo);
  let need = count - samples.filter(Boolean).length;
  if (need) {
    if (hi - lo > 96) {
      for (const n of choices)
        if (n.start >= lo && n.start < hi && !samples.includes(n)) {
          samples[samples.indexOf(null)] = n;
          if (!--need) break;
        }
    }
    while (need--) {
      let pick = null,
        best = -Infinity;
      const filled = samples.filter(Boolean);
      for (let index = lo; index < hi; index++) {
        const n = order[index];
        if (samples.includes(n)) continue;
        let score = priority.get(n) * 100;
        if (!score) {
          let distance = hi - lo;
          for (const k of filled) distance = Math.min(distance, shared(n, k).size);
          score = Math.log2(distance) + (n.source ? 3 : 0) + Math.log2(1 + n.weight) * 0.08;
        }
        if (score > best) {
          pick = n;
          best = score;
        }
      }
      samples[samples.indexOf(null)] = pick;
    }
  }
  row.samples = samples;
  return row;
}
function makeRow(lo, hi, parent) {
  let n = shared(order[lo], order[hi - 1]);
  if (n.leaf) n = n.up;
  return { lo, hi, n, parent };
}
function divide(row) {
  if (row.parts) return row.parts;
  const { lo, hi } = row;
  const i = splitIndex(lo, hi);
  return (row.parts = [makeRow(lo, i, row), makeRow(i, hi, row)]);
}
function initPoster() {
  // Each subsection of a branch has one permanent address. A short
  // display combines contiguous sections under their actual shared clade.
  const cuts = [0, 1, 2, 3, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
  const max = Math.max(3, Math.floor((h - 4) / 48));
  if (max >= 16) cuts.splice(4, 0, 4);
  if (max >= 17) cuts.splice(5, 0, 5);
  for (const i of [9, 8, 14, 12, 10, 13, 2, 15, 3, 16, 7, 1]) {
    if (cuts.length <= max) break;
    cuts.splice(cuts.indexOf(i), 1);
  }
  slot = (h - 4) / cuts.length;
  tipSpacing = clamp(h * 0.16, 64, 132);
  bands = cuts.map((k, i) => {
    const lo = anchors[k].start,
      hi = anchors[cuts[i + 1]]?.start ?? order.length;
    const row = makeRow(lo, hi, null);
    return { lo, hi, base: slot / (hi - lo), row };
  });
  landmarks = bands.map((b) => b.row.n);
  limit = Math.max(...bands.map((b) => Math.log2(tipSpacing / b.base)));
}
function measure(z) {
  total = 0;
  const zoom = 2 ** z;
  for (const b of bands) {
    b.offset = total;
    b.step = Math.min(tipSpacing, b.base * zoom);
    total += (b.hi - b.lo) * b.step;
  }
}
function pos(i) {
  for (const b of bands) if (i <= b.hi) return b.offset + (i - b.lo) * b.step;
  return total;
}
function coord(x) {
  for (const b of bands) if (x <= b.offset + b.step * (b.hi - b.lo)) return b.lo + (x - b.offset) / b.step;
  return order.length;
}
function place(n) {
  return (pos(n.start) + pos(n.end)) / 2;
}
function spanOf(n) {
  return pos(n.end) - pos(n.start);
}
function homeCamera() {
  return { z: 0, i: 0, a: 0.5 };
}
function geometry() {
  measure(cam.z);
  oy = clamp(h * cam.a - pos(cam.i), h - total - 2, 2);
}
function pointerIndex(x, y) {
  return coord(clamp(y - oy, 0, total));
}
function getScope() {
  if (navigationTarget) return navigationTarget.leaf ? navigationTarget.up : navigationTarget;
  if (cam.z < 0.5) return life;
  // The breadcrumb names the branch under the middle of the window.
  const n = order[clamp(Math.floor(pointerIndex(0, h / 2)), 0, order.length - 1)];
  let g = n.up;
  while (g.up && spanOf(g) < h * 0.7) g = g.up;
  return g;
}

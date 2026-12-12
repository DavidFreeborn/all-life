"use strict";
// Small independent gzip packets keep file:// use possible, including in Safari.
// Only names at the start of each packet are needed for a prefix lookup.
const reg = window.register;
const pages = new Map(),
  loading = new Map();
window.catalogPack = async function (key, encoded) {
  const handler = loading.get(key);
  if (!handler) return;
  try {
    const data = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"));
    const rows = await new Response(stream).json();
    pages.set(key, rows);
    if (pages.size > 16) pages.delete(pages.keys().next().value);
    handler.resolve(rows);
  } catch (error) {
    handler.reject(error);
  }
};
function packet(key) {
  if (pages.has(key)) return Promise.resolve(pages.get(key));
  if (loading.has(key)) return loading.get(key).request;
  const tag = document.createElement("script");
  const state = {};
  const task = new Promise((resolve, reject) => {
    state.resolve = resolve;
    state.reject = reject;
    tag.src = `catalog/${key}.js?v=${reg.version}`;
    tag.onerror = () => reject(Error("The catalogue file could not be opened."));
  });
  const timeout = setTimeout(
    () => state.reject(Error("The catalogue is taking too long to open.")),
    18000,
  );
  state.request = task.finally(() => {
    clearTimeout(timeout);
    tag.remove();
    loading.delete(key);
  });
  loading.set(key, state);
  document.head.append(tag);
  return state.request;
}
function lowerBound(array, test) {
  let l = 0,
    h = array.length;
  while (l < h) {
    const mid = (l + h) >> 1;
    if (test(array[mid])) l = mid + 1;
    else h = mid;
  }
  return l;
}
const sciKey = (s) => "s~" + s.toLowerCase().replaceAll(" ", "_");
function subclade(anchor, trail) {
  let up = anchor;
  let part = "";
  for (const key of trail.split("/").filter(Boolean)) {
    part += (part ? "/" : "") + key;
    const id = "g~" + anchor.id + "~" + part.replaceAll("/", "_");
    if (!names[id]) {
      names[id] = {
        id,
        name: key,
        sci: key,
        up,
        anchor,
        trail: part,
        colour: anchor.colour,
        extra: true,
        leaf: false,
        kids: [],
        leaves: [],
        extinct: false,
      };
      names[id].path = [...up.path, names[id]];
    }
    up = names[id];
  }
  return up;
}
// Where the parent agrees with the illustrated tree, retain the finer
// classification for comparisons with non-illustrated neighbours.
function editorialRoute(id) {
  const node = names[id],
    anchor = reg.spine.indexOf(node.parent),
    link = reg.links[id];
  return [anchor, link?.[0] === anchor ? link[1] : ""];
}
function getEntry(row, slot) {
  if (typeof row === "string") return names[row];
  const [sci, label, a, trail, taxon, interval] = row;
  const id = sciKey(sci);
  if (!names[id]) {
    const anchor = names[reg.spine[a]],
      up = subclade(anchor, trail);
    const n = (names[id] = {
      id,
      name: label || sci,
      sci,
      leaf: true,
      extra: true,
      extinct: slot < 0,
      taxon,
      interval,
      slot,
      up,
      anchor,
      trail,
      total: 1,
      dead: +(slot < 0),
      colour: anchor.colour,
      kids: [],
    });
    n.path = [...up.path, n];
    n.leaves = [n];
  }
  return names[id];
}
async function entryAt(slot) {
  const i = Math.abs(slot) - 1;
  const rows = await packet((slot < 0 ? "x" : "b") + Math.floor(i / reg.block));
  return getEntry(rows[i % reg.block], slot);
}
// Alphabetical index positions are signed, one-based offsets in the branch files.
async function lookupPart(prefix, term, limit = 14, extinctOnly = false) {
  const results = [],
    keys = reg[prefix];
  if (!keys.length) return results;
  const norm = (k) => (prefix === "s" ? k.toLowerCase() : k);
  let block = Math.max(0, lowerBound(keys, (k) => k < term) - 1);
  for (; block < keys.length && results.length < limit; block++) {
    if (keys[block] > term && !keys[block].startsWith(term)) break;
    const rows = await packet(prefix + block);
    for (let i = lowerBound(rows, (row) => norm(row[0]) < term); i < rows.length; i++) {
      const row = rows[i],
        slot = row.at(-1);
      if (!norm(row[0]).startsWith(term)) return results;
      if (extinctOnly && slot > 0) continue;
      results.push({
        slot,
        sci: row.at(-2),
        name: prefix === "s" ? row[0] : row[1],
        extinct: slot < 0,
        leaf: true,
      });
      if (results.length >= limit) return results;
    }
  }
  return results;
}
async function extraResults(term, dead = false) {
  if (term.trim().length < 2) return [];
  const [a, b] = await Promise.all([
    lookupPart("s", term.trim().toLowerCase(), 18, dead),
    dead ? [] : lookupPart("c", flat(term)),
  ]);
  return [...new Map([...a, ...b].map((n) => [n.slot, n])).values()];
}
async function resolveId(id) {
  if (Object.hasOwn(names, id)) return names[id];
  if (/^s~[a-z-]+_[a-z-]+$/.test(id)) {
    const term = id.slice(2).replace("_", " ");
    const list = await lookupPart("s", term, 1);
    if (list[0]?.sci.toLowerCase() === term) return entryAt(list[0].slot);
  }
  if (/^g~[a-z-]+~[A-Za-z_-]+$/.test(id) && id.length < 500) {
    const [, base, key] = id.split("~");
    if (reg.spine.includes(base)) {
      const group = subclade(names[base], key.replaceAll("_", "/"));
      await hydrate(group);
      if (group.total) return group;
    }
  }
  return null;
}
async function boundary(prefix, a, trail) {
  const before = ([key, path]) => key < a || (key === a && path < trail);
  const b = Math.max(0, lowerBound(reg[prefix + "start"], before) - 1);
  const rows = await packet(prefix + b);
  return (
    b * reg.block +
    lowerBound(rows, (r) => before(typeof r === "string" ? editorialRoute(r) : r.slice(2, 4)))
  );
}
function setTotals(n, b, x) {
  n.b = b;
  n.x = x;
  n.dead = x[1] - x[0];
  n.total = n.dead + b[1] - b[0];
  n.extinct = n.total > 0 && n.dead === n.total;
}
async function hydrate(n) {
  if (!n || n.total !== undefined) return;
  const a = reg.spine.indexOf(n.anchor.id);
  const [b, x] = await Promise.all(
    ["b", "x"].map((t) => Promise.all([boundary(t, a, n.trail), boundary(t, a, n.trail + "0")])),
  );
  setTotals(n, b, x);
}
async function sliceOf(n, offset, count, dead = false) {
  const slots = [];
  for (const prefix of dead ? ["x"] : ["b", "x"]) {
    const [start, stop] = n[prefix],
      take = stop - start;
    for (let i = offset; i < take && slots.length < count; i++)
      slots.push((start + i + 1) * (prefix === "x" ? -1 : 1));
    offset = Math.max(0, offset - take);
  }
  return Promise.all(slots.map(entryAt));
}

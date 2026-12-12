"use strict";

// Preserve traversal order within each fourfold range of clade sizes.
// Groups encountered on the same stretch of the map tend to arrive together.
function groupSheetOrder() {
  const bands = [];
  for (const n of taxa) {
    if (n.leaf || plateIds[n.id]) continue;
    const band = Math.floor(Math.log2(n.size) / 2);
    (bands[band] ??= []).push(n);
  }
  return bands.reverse().flat();
}

const getGroupSheet = (() => {
  const slots = new Map(groupSheetOrder().map((n, i) => [n.id, i]));
  const cache = new Map();
  const pending = new Set();
  let frame;

  function repaint() {
    frame = 0;
    if (typeof previewReady === "function") previewReady();
  }

  function load(key) {
    pending.add(key);
    const img = new Image();
    img.decoding = "async";
    img.src = "groupsheets/" + key + ".webp";
    img.decode().then(
      () => {
        pending.delete(key);
        const cells = Array.from({ length: 64 }, (_, i) => ({
          img,
          x: (i % 8) * 80 + 2,
          y: (i >> 3) * 80 + 2,
          s: 76,
        }));
        cache.set(key, { cells, used: performance.now() });
        if (cache.size > 24) {
          const cut = performance.now() - 1000;
          for (const [k, entry] of cache) {
            if (entry.used < cut) cache.delete(k);
            if (cache.size <= 24) break;
          }
        }
        if (!frame) frame = requestAnimationFrame(repaint);
      },
      () => setTimeout(() => pending.delete(key), 5000),
    );
  }
  return function getGroupSheet(n) {
    const slot = slots.get(n.id);
    if (slot === undefined) return null;
    const key = slot >> 6;
    const sheet = cache.get(key);
    if (!sheet) {
      if (!pending.has(key)) load(key);
      return null;
    }
    sheet.used = performance.now();
    return sheet.cells[slot & 63];
  };
})();

"use strict";
// tools/previews.py uses the same order when packing the WebP sheets.
// Keep the home portraits together. A visit to another branch then only
// needs the sheets containing that portion of the underlying tip order.
function previewSlots() {
  const slots = new Uint32Array(tips.length);
  let count = 0;
  function include(n) {
    if (!slots[n.lo]) slots[n.lo] = ++count;
  }
  const first =
    "bacteria halo sar ferns flowers fungi cnidaria molluscs insects echino rayfins amphibians lepido ornithischia birds mammals green arthropods";
  for (const id of first.split(" ")) {
    for (const key of names[id].ids.slice(0, 3)) include(names[key]);
  }
  for (const n of tips) if (n.source) include(n);
  for (const n of tips) include(n);
  return slots;
}

// Two pixels around each 60px source rectangle keep adjacent photographs
// out of the filter kernel. The editorial sheets have double resolution.
const getPreview = (() => {
  const slots = previewSlots();
  const loaded = new Map();
  const waiting = new Map();
  const failed = new Map();
  const active = new Set();
  let tick = 0;

  function repaint() {
    tick = 0;
    if (typeof previewReady === "function") previewReady();
  }

  function pump() {
    while (active.size < 8 && waiting.size) {
      // Serve the latest visible parts of the tree before older requests.
      let key,
        latest = -1;
      for (const [id, timestamp] of waiting) {
        if (timestamp > latest) {
          key = id;
          latest = timestamp;
        }
      }
      waiting.delete(key);
      active.add(key);
      const img = new Image();
      img.decoding = "async";
      img.src = "previews/" + key + ".webp";
      img.decode().then(
        () => {
          const stride = key < 8 ? 128 : 64;
          const cells = Array.from({ length: 64 }, (_, i) => ({
            img,
            x: (i % 8) * stride + stride / 32,
            y: (i >> 3) * stride + stride / 32,
            s: (stride * 15) / 16,
          }));
          loaded.set(key, { cells, used: performance.now() });
          active.delete(key);
          if (loaded.size > 52) {
            for (const [old, sheet] of loaded) {
              if (old > 0 && performance.now() - sheet.used > 750) loaded.delete(old);
              if (loaded.size <= 52) break;
            }
          }
          if (!tick) tick = requestAnimationFrame(repaint);
          pump();
        },
        () => {
          active.delete(key);
          failed.set(key, performance.now());
          pump();
        },
      );
    }
  }

  function request(key) {
    if (active.has(key)) return;
    if (failed.has(key) && performance.now() - failed.get(key) < 5000) return;
    waiting.set(key, performance.now());
    pump();
  }
  request(0);
  return function getPreview(n) {
    const slot = slots[(n.leaf ? n : n.rep).lo] - 1;
    const key = slot >> 6;
    const sheet = loaded.get(key);
    if (sheet) {
      sheet.used = performance.now();
      return sheet.cells[slot & 63];
    }
    request(key);
    return null;
  };
})();

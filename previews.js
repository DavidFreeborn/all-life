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
  // A 512px sheet costs 1 MiB decoded, and the first eight cost 4 MiB
  // each. Keep at most 72 MiB of decoded sheets, plus six in flight.
  const capacity = 48,
    parallel = 6;
  const loaded = new Map();
  const waiting = new Set();
  const active = new Map();
  const retryAt = new Float64Array(Math.ceil(tips.length / 64));
  let frame,
    tick = 0;

  function repaint() {
    tick = 0;
    if (typeof previewReady === "function") previewReady();
  }

  // Map insertion order is the eviction order. In a canvas frame only
  // promote the chosen sheets, or a crowded view could evict its own
  // portraits on every repaint.
  function touch(key) {
    const cells = loaded.get(key);
    loaded.delete(key);
    loaded.set(key, cells);
  }

  function pump() {
    for (const key of waiting) {
      if (active.size >= parallel) break;
      waiting.delete(key);
      const img = new Image();
      active.set(key, img);
      img.decoding = "async";
      img.src = "previews/" + key + ".webp";
      img.decode().then(
        () => {
          if (active.get(key) !== img) return;
          active.delete(key);
          const stride = key < 8 ? 128 : 64;
          const cells = Array.from({ length: 64 }, (_, i) => ({
            img,
            x: (i % 8) * stride + stride / 32,
            y: (i >> 3) * stride + stride / 32,
            s: (stride * 15) / 16,
          }));
          if (loaded.size >= capacity) loaded.delete(loaded.keys().next().value);
          loaded.set(key, cells);
          if (!tick) tick = requestAnimationFrame(repaint);
          pump();
        },
        () => {
          if (active.get(key) !== img) return;
          active.delete(key);
          retryAt[key] = performance.now() + 5000;
          pump();
        },
      );
    }
  }

  // Pass the diameter in CSS pixels. Tiny portraits may reuse a sheet
  // that is already here but never initiate an image request.
  function preview(n, diameter = 32) {
    const slot = slots[(n.leaf ? n : n.rep).lo] - 1;
    const key = slot >> 6;
    const cells = loaded.get(key);
    if (diameter >= 8) {
      if (frame) {
        const entry = frame.get(key);
        if (entry) {
          entry.diameter = Math.max(entry.diameter, diameter);
          entry.count++;
        } else frame.set(key, { key, diameter, count: 1 });
      } else if (cells) touch(key);
      else if (!active.has(key) && !waiting.has(key) && retryAt[key] <= performance.now()) {
        // The original DOM charts request portraits individually.
        if (waiting.size >= capacity) waiting.delete(waiting.values().next().value);
        waiting.add(key);
        pump();
      }
    }
    return cells?.[slot & 63] ?? null;
  }

  // Bracket a complete canvas draw, including cache hits. Rank whole
  // sheets before starting work, giving the largest portraits priority
  // and breaking ties in favour of those covering more visible species.
  preview.beginFrame = () => {
    frame = new Map();
  };
  preview.endFrame = () => {
    const ranked = [...frame.values()].sort(
      (a, b) => b.diameter - a.diameter || b.count - a.count || a.key - b.key,
    );
    frame = null;
    waiting.clear();
    const now = performance.now();
    const keep = new Set();
    for (const { key } of ranked) {
      if (retryAt[key] > now) continue;
      keep.add(key);
      if (loaded.has(key)) touch(key);
      else if (!active.has(key)) waiting.add(key);
      if (keep.size === capacity) break;
    }
    for (const [key, img] of active) {
      if (keep.has(key)) continue;
      // An aborted decode may settle after another request for the same
      // sheet. Both callbacks above check identity, including on failure.
      active.delete(key);
      img.removeAttribute("src");
    }
    pump();
  };
  waiting.add(0);
  pump();
  return preview;
})();

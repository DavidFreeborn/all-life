"use strict";
// A zoomable dendrogram. Every leaf has a permanent position in the same
// traversal. Piecewise-linear bands allocate space to the landmarks at rest.
// As the scale increases, each band grows until its tips reach reading size.
const plot = $("plot"),
  canvas = plot.querySelector("canvas"),
  ctx = canvas.getContext("2d");
const tau = 2 * Math.PI,
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
const homeKeys =
  "bacteria halo sar ferns flowers fungi cnidaria molluscs insects echino rayfins amphibians lepido ornithischia birds mammals".split(
    " ",
  );
let circle = innerWidth >= 760 && innerHeight >= 560 && innerWidth > innerHeight * 0.93;
let highlight = null;
function routeColour(n) {
  if (!highlight) return null;
  const a = contains(n, highlight[0]),
    b = contains(n, highlight[1]);
  return a && b ? "#246342" : a ? "#075e9e" : b ? "#b54510" : null;
}
let namedForks = [],
  hovered = null,
  navigationGroup = null;
let w, h, slot, dot, r0, graph, landmarks, bands, limit, total, radius, ox, oy, focus, detail;
let cam = { z: 0, i: 0, a: 0 },
  flight,
  frame,
  selection,
  picking,
  scope = life;
const active = new Map(),
  forks = new Map();
const angleDiff = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (t) => t * t * (3 - 2 * t);
const ramp = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
const wrap = (x, m) => ((x % m) + m) % m;
const order = (x) => clamp(x, 0, tips.length);
function setup() {
  w = plot.clientWidth;
  h = plot.clientHeight;
  const dpr = Math.min(devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const narrow = w < 720;
  const capacity = circle ? Math.min(h, w - 2 * clamp(w * 0.17, 100, 210)) : h;
  let keys = homeKeys;
  if (!circle || capacity < 535 || w < 935)
    keys =
      capacity >= 700
        ? "bacteria halo sar green fungi cnidaria molluscs arthropods rayfins amphibians ornithischia birds mammals".split(
            " ",
          )
        : capacity >= 520
          ? "bacteria halo sar green fungi arthropods rayfins ornithischia birds mammals".split(" ")
          : capacity >= 370
            ? "bacteria green fungi insects rayfins birds mammals".split(" ")
            : "bacteria green insects birds mammals".split(" ");
  landmarks = keys.map((k) => names[k]).sort((a, b) => a.lo - b.lo);
  const count = landmarks.length;
  dot = circle ? clamp(capacity * 0.105, 34, 108) : clamp(((h - 26) / count) * 0.83, 30, 92);
  r0 = Math.max(70, Math.min((h - dot - 36) / 2, (w - dot - (narrow ? 164 : 390)) / 2));
  if (circle && narrow) r0 = Math.max(49, Math.min((w - 96 - dot) / 2, (h - 110 - dot) / 2));
  slot = circle ? (tau * r0) / count : (h - 18) / count;
  graph = circle ? r0 - dot / 2 - 16 : Math.max(72, w * 0.82 - dot * 1.1 - 60);
  if (!circle)
    graph = Math.max(
      60,
      w - (narrow ? clamp(w * 0.42, 130, 215) : clamp(w * 0.24, 208, 330)) - dot * 0.62 - 34,
    );
  bands = [];
  function band(lo, hi, base) {
    if (hi > lo) bands.push({ lo, hi, base: base / (hi - lo) });
  }
  landmarks.forEach((n, j) => {
    const prev = landmarks[j - 1]?.hi || 0,
      next = landmarks[j + 1]?.lo ?? tips.length;
    const left = n.lo > prev ? (j === 0 ? 0.08 : 0.045) : 0,
      right = next > n.hi ? (j === count - 1 ? 0.08 : 0.045) : 0;
    band(prev, n.lo, slot * (j ? 0.09 : left));
    band(n.lo, n.hi, slot * (1 - left - right));
    if (j === count - 1) band(n.hi, next, slot * right);
  });
  limit = Math.max(...bands.map((b) => Math.log2(128 / b.base)));
  $("treeView").setAttribute("aria-pressed", !circle);
  $("ringView").setAttribute("aria-pressed", circle);
  plot.classList.toggle("small", w < 720);
  plot.classList.toggle("round", circle);
  if (cam.z === 0) cam = homeCamera();
  render(true);
}
function homeCamera() {
  return { z: 0, i: 0, a: -Math.PI / 2 };
}
function measure(z) {
  total = 0;
  const zoom = 2 ** z;
  for (let b of bands) {
    b.offset = total;
    b.step = Math.min(128, b.base * zoom);
    total += (b.hi - b.lo) * b.step;
  }
  radius = total / tau;
}
function pos(i) {
  for (let b of bands) if (i <= b.hi) return b.offset + (i - b.lo) * b.step;
  return total;
}
function coord(x) {
  for (let b of bands) if (x <= b.offset + b.step * (b.hi - b.lo)) return b.lo + (x - b.offset) / b.step;
  return tips.length;
}
function geometry() {
  measure(cam.z);
  detail = ramp(0, 1.35, cam.z);
  focus = pos(cam.i);
  if (circle) {
    ox = w / 2 - (radius - r0 - detail * Math.max(0, w / 2 - r0 - 300)) * Math.cos(cam.a);
    oy = h / 2 - (radius - r0 + detail * Math.min(112, h * 0.13)) * Math.sin(cam.a);
  } else {
    const target = cam.a || 0.5;
    ox = 26;
    oy = clamp(h * target - focus, h - total - 9, 9);
  }
}
function point(t, d = 0) {
  if (!circle) return [ox + graph - d, oy + t];
  const a = cam.a + (t - focus) / radius;
  return [ox + (radius - d) * Math.cos(a), oy + (radius - d) * Math.sin(a)];
}
function pointerIndex(x, y) {
  if (!circle) return coord(clamp(y - oy, 0, total));
  const a = Math.atan2(y - oy, x - ox);
  return coord(wrap(focus + angleDiff(a - cam.a) * radius, total));
}
function screenGap(a, b) {
  let d = Math.abs(a - b);
  return circle ? Math.min(d, total - d) : d;
}
function getScope() {
  if (navigationGroup && !flight) return navigationGroup;
  if (cam.z < 0.14) return life;
  const i = Math.floor(circle ? cam.i : coord(h / 2 - oy)),
    n = tips[clamp(i, 0, tips.length - 1)];
  const span = circle ? Math.min(w, h) * 0.91 : h;
  let g = n.up;
  while (g.up && pos(g.hi) - pos(g.lo) < span * 0.72) g = g.up;
  return g;
}
function render(sync = false) {
  geometry();
  ctx.clearRect(0, 0, w, h);
  const pad = dot / 2 + 14,
    ring = circle,
    small = w < 720;
  const reach = ring ? Math.min(radius - pad - 9, Math.max(110, r0 + 100 * detail)) : graph;
  const maxY = ring ? Math.min(total / 2, Math.hypot(w, h) * 1.2) : h;
  const centre = ring ? focus : h / 2 - oy;
  const half = ring ? maxY : h / 2 + 130;
  let pick = [],
    junctions = [],
    lines = [],
    stems = [];
  const goal = ring ? clamp(dot + 44, 84, 136) : clamp(slot * 1.08, 68, 95);
  const L = cam.z;
  const interval = (n) => pos(n.hi) - pos(n.lo);
  const rmin = ring ? clamp(radius * 0.09, 18, 42) : 0;
  const levels = Math.log1p(Math.min(total, Math.max(h, 720) * 3) / 24);
  const edge = ring ? pad : 0;
  function walk(n, prev) {
    const low = pos(n.lo),
      high = pos(n.hi),
      mid = (low + high) / 2,
      span = high - low;
    if (screenGap(mid, centre) > half + span / 2 + 60) return;
    const last = n.leaf || (span < 5 && !routeColour(n));
    const spread = Math.log1p(span / 24) / levels;
    let deep = last ? 0 : spread * reach;
    // Named forks at similar scales still need room to branch.
    if (prev) deep = Math.min(deep, Math.max(0, prev.d - edge - Math.max(2, reach * 0.026)));
    if (!prev) deep = ring ? Math.min(radius - edge - rmin, deep + Math.min(150, radius * 0.15)) : reach;
    let d = deep + edge;
    const p = { n, t: mid, d, span, low, high };
    if (prev && ring) lines.push([prev, p]);
    if (!last && deep > 0 && screenGap(mid, centre) < half) junctions.push(p);
    let index = landmarks.indexOf(n);
    const home = index !== -1;
    // Rank nearby names at the current reading scale. The tree itself is
    // independent of the labels, even through a change of label priority.
    if ((L > 0.08 || home || highlight?.includes(n)) && screenGap(mid, centre) <= half + 15) {
      const forced = highlight?.includes(n);
      const priority =
        (forced ? 100 : 0) +
        (n === selection && n.leaf && span > 30 ? 12 : 0) +
        (home ? 7 * (1 - ramp(0.28, 1.72, L)) : 0) +
        (n.source ? 0.8 : n.added ? 0 : 0.31) +
        Math.log10(n.weight + 1) * 0.055;
      const target = Math.abs(Math.log2(Math.max(0.2, span) / goal));
      const score = priority - target * (n.leaf ? 0.36 : 1);
      if (forced || (home && L < 0.9) || ((span > 4 || n.leaf) && span < goal * 1.75))
        pick.push({ ...p, home, score, forced });
    }
    if (last) return;
    const first = n.kids[0],
      end = n.kids.at(-1);
    const a = (pos(first.lo) + pos(first.hi)) / 2,
      b = (pos(end.lo) + pos(end.hi)) / 2;
    if (ring && b > a) stems.push([n, d, a, b]);
    for (const c of n.kids) walk(c, p);
  }
  walk(life, null);
  const tint = hovered || selection;
  function draw(n, width, alpha = 1) {
    const path = routeColour(n);
    if (highlight) {
      ctx.globalAlpha = path ? 1 : 0.17;
      ctx.strokeStyle = path || n.colour;
      ctx.lineWidth = path ? Math.max(3.5, width) : width;
      ctx.stroke();
      return;
    }
    ctx.globalAlpha = alpha * (tint && !contains(tint, n) && !contains(n, tint) ? 0.43 : 1);
    ctx.strokeStyle = n.colour;
    ctx.lineWidth = tint && contains(n, tint) ? Math.max(2.3, width * 1.4) : width;
    ctx.stroke();
  }
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (ring) {
    for (let [n, d, a, b] of stems) {
      const r = radius - d;
      if (d > 2 * Math.hypot(w, h)) continue;
      if (r < 0) continue;
      ctx.beginPath();
      ctx.arc(ox, oy, r, cam.a + (a - focus) / radius, cam.a + (b - focus) / radius);
      draw(n, clamp(2.2 - d * 0.0008, 0.85, 2), 0.85);
    }
  }
  for (const [p, q] of lines) {
    const [x, y] = point(q.t, p.d),
      [u, v] = point(q.t, q.d);
    if (q.d > 2 * Math.hypot(w, h)) continue;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    draw(q.n, clamp(0.74 + Math.log1p(q.span) * 0.41, 0.82, 3.4), clamp(0.53 + q.span * 0.022, 0.48, 1));
  }
  ctx.globalAlpha = 1;
  // Open circles distinguish forks from photographs.
  if (ring)
    for (const p of junctions) {
      const [x, y] = point(p.t, p.d);
      if (x < 0 || x > w || y < 0 || y > h || p.span < (ring ? 22 : 16)) continue;
      ctx.beginPath();
      ctx.arc(x, y, clamp(Math.sqrt(p.span) * 0.34, 1.6, ring ? 3.3 : 5.4), 0, tau);
      ctx.fillStyle = "#fcfbf6";
      ctx.fill();
      draw(p.n, ring ? 1.25 : 1.8);
    }
  ctx.globalAlpha = 1;
  const picks = [],
    rects = [];
  const atHome = 1 - ramp(0.02, 0.95, L);
  const size0 = dot * atHome + (ring ? 74 : 66) * (1 - atHome);
  const size = Math.min(size0, small ? 55 : 102);
  const margin = ring ? size + 14 : size + 10;
  pick.sort((a, b) => b.score - a.score || a.t - b.t);
  for (let p of pick) {
    if (L < 0.075 && !p.home && !p.forced) continue;
    const { n, t, span } = p;
    if (
      !p.forced &&
      picks.some(
        (b) =>
          screenGap(b.t, t) < margin * (p.home && b.home ? 0.63 : 1) ||
          contains(n, b.n) ||
          contains(b.n, n),
      )
    )
      continue;
    let [x, y] = point(t);
    if (!ring && p.forced) y = clamp(y, size / 2 + 8, h - size / 2 - 8);
    let dir = ring && x < ox ? -1 : 1;
    const a = cam.a + (t - focus) / radius;
    const side = ring && Math.abs(Math.cos(a)) < 0.52;
    let width = small ? Math.min(166, w * 0.42) : clamp(w * 0.16, 160, 268);
    const fs = clamp(size * 0.345, 16, ring ? 24 : 23);
    const tw = Math.min(width, Math.max(90, title(n).length * fs * 0.52 + 16));
    const tall = title(n).length * fs * 0.47 > width ? fs * 2 + 22 : fs + 23;
    const shift = size / 2 + 11;
    let b = { x, y, dir, width, size, fs, ...p };
    if (ring && (small || (side && detail > 0.24))) {
      // Compact circle on phones uses labels above or below the portrait.
      width = b.width = Math.min(
        small ? 102 : n.leaf && span >= 88 ? Math.max(84, span * 0.87) : 171,
        w * 0.29,
      );
      b.fs = small ? 14 : n.leaf && span >= 88 ? 16 : 19;
      b.stack = true;
      b.below = y > oy;
    }
    if (ring && !small && !b.stack) {
      width = b.width = Math.min(width, Math.max(90, dir > 0 ? w - x - shift - 10 : x - shift - 10));
    }
    const l = b.stack ? x - width / 2 : dir === 1 ? x - size / 2 : x - shift - tw;
    const r = b.stack ? x + width / 2 : dir === 1 ? x + shift + tw : x + size / 2;
    const top = y - (b.stack ? size : Math.max(tall, size)) / 2 - (b.stack && !b.below ? 31 : 0);
    const bottom = y + (b.stack ? size : Math.max(tall, size)) / 2 + (b.stack && b.below ? 31 : 0);
    if (r < 0 || l > w || bottom < 0 || top > h) continue;
    if (ring && L > 0.42 && n !== selection && !p.forced && (!p.home || L > 0.8)) {
      const hgap = b.stack
        ? size / 2 + (title(n).length * b.fs * 0.49 > width ? 52 : 31)
        : Math.max(size / 2, tall / 2) + 4;
      if (y < hgap || y > h - hgap || l < 3 || r > w - 3) continue;
    }
    if (
      !p.forced &&
      L > 0.55 &&
      (x < size * 0.36 || x > w - size * 0.36 || y < size * 0.36 || y > h - size * 0.36)
    )
      continue;
    if (
      !p.forced &&
      !(p.home && L < 0.6) &&
      rects.some((c) => c.l < r + 4 && l < c.r + 4 && c.top < bottom + 4 && top < c.bottom + 4)
    )
      continue;
    let enter = p.home || p.forced ? 1 : ramp(0.1, 0.56, L);
    if (L > 0.55 && !p.forced)
      enter *= ramp(0, Math.min(17, size * 0.36), Math.min(x, y, w - x, h - y) - size * 0.35);
    b.dy = ring && side && !b.stack ? Math.sign(y - oy) * size * 0.335 : 0;
    if (enter < 0.01) continue;
    b.alpha = enter * (highlight && !p.forced ? 0.36 : 1);
    rects.push({ l, r, top, bottom });
    picks.push(b);
  }
  // Thin arcs tie the photographs to the clades they represent.
  if (ring)
    for (let b of picks) {
      const { n, t, span, size, alpha } = b;
      const r = Math.max(1, radius - size / 2 - 7);
      const sweep = Math.min(span * 0.46, slot * 0.55) / radius;
      const a = cam.a + (t - focus) / radius;
      ctx.beginPath();
      ctx.arc(ox, oy, r, a - sweep, a + sweep);
      draw(n, 3, alpha);
    }
  ctx.globalAlpha = 1;
  // At specimen scale every visible, well-separated terminal gets a
  // portrait, even where the name would extend beyond the window.
  if (ring && L > 1 && !highlight) {
    for (const p of pick) {
      if (!p.n.leaf || p.span < 64 || picks.some((b) => screenGap(b.t, p.t) < size * 0.96)) continue;
      const [x, y] = point(p.t);
      const s = Math.min(size, p.span * 0.78);
      if (x < s / 2 || x > w - s / 2 || y < s / 2 || y > h - s / 2) continue;
      if (
        rects.some((r) => x + s / 2 > r.l && x - s / 2 < r.r && y + s / 2 > r.top && y - s / 2 < r.bottom)
      )
        continue;
      picks.push({
        ...p,
        x,
        y,
        dir: 1,
        width: 1,
        size: s,
        fs: 16,
        alpha: ramp(64, 88, p.span),
        mini: true,
        dy: 0,
      });
    }
  }
  syncPins(picks, sync);
  const flabels = [];
  namedForks = [];
  if (ring) {
    const ranked = junctions.filter((p) => p.n !== life && p.span > 68).sort((a, b) => b.span - a.span);
    for (const p of ranked) {
      const [x, y] = point(p.t, p.d);
      if (x < 9 || x > w - 9 || y < 9 || y > h - 9) continue;
      namedForks.push({ x, y, n: p.n });
      if (L < 1.35 || flabels.length >= 7 || p.span < 180 || picks.some((v) => v.n === p.n)) continue;
      const text = title(p.n);
      ctx.font = '16px "EB Garamond",serif';
      const width = ctx.measureText(text).width + 13;
      const l = x - width / 2,
        r = l + width,
        top = y - 31,
        bottom = top + 22;
      if (l < 12 || r > w - 12 || top < 14 || bottom > h - 12) continue;
      if (rects.some((c) => c.l < r + 22 && l < c.r + 22 && c.top < bottom + 24 && top < c.bottom + 24))
        continue;
      if (
        junctions.some((q) => {
          if (q === p || q.span < 35) return false;
          const [u, v] = point(q.t, q.d);
          return u > l - 4 && u < r + 4 && v > top - 5 && v < bottom + 6;
        })
      )
        continue;
      rects.push({ l, r, top, bottom });
      flabels.push({ n: p.n, x: l, y: top, text, width });
    }
  }

  if (!ring) {
    straight(picks, flabels, sync);
  } else if (ox > 0 && ox < w && oy > 0 && oy < h && radius < r0 * 2.2)
    flabels.push({ n: life, x: ox - rmin, y: oy - rmin, width: rmin * 2, text: "Life", root: true });
  syncForks(flabels, sync);
  scope = navigationGroup && flight && cam === flight ? navigationGroup : getScope();
  updateBar();
}
function syncPins(list, sync) {
  for (const p of active.values()) p.live = false;
  for (const b of list) {
    const { n, x, y, size, dir, width, fs, alpha } = b;
    let entry = active.get(n);
    if (!entry) {
      const el = document.createElement("button");
      el.className = "pin";
      el.dataset.id = n.id;
      el.innerHTML =
        '<span class="roundpic"></span><span class="caption"><b>' +
        esc(label(n)) +
        "</b><small>" +
        esc(line(n)) +
        "</small></span>";
      if (flight && (n.added || n.inat)) {
        const timer = setTimeout(() => {
          if (el.isConnected) picture(el.firstChild, n);
        }, 65);
      } else picture(el.firstChild, n);
      el.style.setProperty("--tone", n.colour);
      $("pins").append(el);
      entry = { el };
      active.set(n, entry);
    }
    const el = entry.el;
    entry.live = true;
    el.className =
      "pin" +
      (b.mini ? " thumbnail" : "") +
      (b.forced ? " traced" : "") +
      (dir < 0 ? " left" : "") +
      (b.stack ? " stack" : "") +
      (b.below ? " below" : "") +
      (n === selection ? " selected" : "");
    el.dataset.trace = b.forced ? (n === highlight[0] ? "A" : "B") : "";
    el.style.cssText =
      "--lift:" +
      b.dy +
      "px;--tone:" +
      (routeColour(n) || n.colour) +
      ";--dia:" +
      size +
      "px;--fs:" +
      fs +
      "px;--space:" +
      width +
      "px;transform:translate(" +
      (x - size / 2) +
      "px," +
      (y - size / 2) +
      "px);opacity:" +
      alpha;
    entry.t = b.t;
    if (!entry.placed && !sync && !reduced.matches)
      el.animate([{ opacity: 0 }, { opacity: alpha }], { duration: 165, easing: "ease-out" });
    entry.placed = true;
  }
  for (const [n, p] of active)
    if (!p.live) {
      active.delete(n);
      if (sync || reduced.matches) p.el.remove();
      else {
        p.el.style.pointerEvents = "none";
        p.el
          .animate([{ opacity: p.el.style.opacity }, { opacity: 0 }], { duration: 110, fill: "forwards" })
          .finished.then(() => p.el.remove())
          .catch(() => p.el.remove());
      }
    }
}
function syncForks(list, sync) {
  const needed = new Set(list.map((b) => b.n));
  for (let [n, el] of forks)
    if (!needed.has(n)) {
      el.remove();
      forks.delete(n);
    }
  for (const { n, x, y, width, text, root } of list) {
    let el = forks.get(n);
    if (!el) {
      el = document.createElement("button");
      el.dataset.id = n.id;
      el.textContent = text;
      $("forks").append(el);
      forks.set(n, el);
    }
    el.className = root ? "hub" : "fork";
    el.style.cssText =
      "--tone:" +
      n.colour +
      ";transform:translate(" +
      x +
      "px," +
      y +
      "px);width:" +
      width +
      "px;" +
      (root ? "height:" + width + "px;" : "");
  }
}

// Prune the straight tree at the labels that fit on this screen. A fork
// is the actual smallest shared group of its descendants. Unary paths
// stay available in Full lineage without producing extra bends.
let lastForks = new Map(),
  settle = 0,
  drawAt = 0;
function straight(picks, labels, sync) {
  const previous = lastForks;
  lastForks = new Map();
  const stamp = performance.now(),
    dt = Math.min(65, Math.max(6, stamp - drawAt));
  drawAt = stamp;
  const blend = sync || reduced.matches ? 1 : 1 - Math.exp(-dt / 48);
  let moving = false;
  if (!picks.length) return;
  const rows = picks.slice().sort((a, b) => a.n.lo - b.n.lo);
  function build(list) {
    if (list.length === 1) return { ...list[0], kids: [], depth: 0 };
    const n = list.map((p) => p.n).reduce(shared);
    const bins = new Map();
    for (const item of list) {
      let k = item.n;
      while (k.up && k.up !== n) k = k.up;
      if (!bins.has(k)) bins.set(k, []);
      bins.get(k).push(item);
    }
    const kids = [...bins.values()].map(build);
    return {
      n,
      kids,
      y: (kids[0].y + kids.at(-1).y) / 2,
      depth: 1 + Math.max(...kids.map((p) => p.depth)),
    };
  }
  const tree = build(rows),
    nodes = [];
  const width = graph + ox - rows[0].size * 0.7;
  const spread = (width - ox) / Math.max(1, tree.depth);
  function draw(p, level) {
    p.x = p.kids.length ? ox + (tree.depth - p.depth) * spread : graph + ox;
    if (p.kids.length) {
      const prev = previous.get(p.n);
      if (prev && blend < 1) {
        const dx = p.x - prev.x,
          dy = p.y - prev.y;
        if (Math.abs(dx) + Math.abs(dy) > 0.45) {
          p.x = prev.x + dx * blend;
          p.y = prev.y + dy * blend;
          moving = true;
        }
      }
      lastForks.set(p.n, p);
    }
    for (const k of p.kids) {
      draw(k, level + 1);
      const bend = Math.min((k.x - p.x) * 0.49, spread * 0.9);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.bezierCurveTo(p.x + bend, p.y, p.x + bend * 0.74, k.y, p.x + bend * 2, k.y);
      ctx.lineTo(k.x, k.y);
      ctx.lineWidth = clamp(3.7 - level * 0.17, 2.1, 3.7);
      ctx.strokeStyle = routeColour(k.n) || k.n.colour;
      const tint = hovered || selection;
      ctx.globalAlpha = tint && contains(tint, k.n) ? 1 : tint && !contains(k.n, tint) ? 0.36 : 0.93;
      if (highlight) {
        ctx.globalAlpha = routeColour(k.n) ? 1 : 0.2;
        if (routeColour(k.n)) ctx.lineWidth = 4;
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (p.kids.length) {
      nodes.push(p);
    }
  }
  draw(tree, 0);
  if (moving && !settle)
    settle = requestAnimationFrame(() => {
      settle = 0;
      if (!circle && !flight) render();
    });
  for (const p of nodes) {
    namedForks.push({ x: p.x, y: p.y, n: p.n });
    ctx.beginPath();
    ctx.arc(p.x, p.y, w < 650 ? 4 : 5.8, 0, tau);
    ctx.fillStyle = "#fcfbf5";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = routeColour(p.n) || p.n.colour;
    ctx.stroke();
  }
  const boxes = [];
  ctx.font = (w < 720 ? "14" : "17") + 'px "EB Garamond",serif';
  const collision = (a, b) => a.l < b.r + 5 && a.r + 5 > b.l && a.t < b.b + 3 && a.b + 3 > b.t;
  for (const p of nodes.reverse()) {
    if (highlight && !routeColour(p.n)) continue;
    if (w < 720 && p !== tree) continue;
    const text = p.n === life ? "Life" : title(p.n);
    let width = Math.ceil(ctx.measureText(text).width) + 12;
    if (width > graph - 22) continue;
    let x = clamp(p.x - width + 10, 4, graph - width - 24);
    for (const y of p === tree && w > 720 ? [p.y - 34, p.y + 11] : [p.y + 11, p.y - 34]) {
      const box = { l: x, r: x + width, t: y, b: y + 23 };
      if (
        y < 2 ||
        y + 23 > h - 2 ||
        boxes.some((b) => collision(b, box)) ||
        nodes.some((a) => a.x > x - 6 && a.x < x + width + 6 && a.y > y - 9 && a.y < y + 32)
      )
        continue;
      boxes.push(box);
      labels.push({ x, y, n: p.n, text, width });
      break;
    }
  }
}

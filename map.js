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
let tipSpacing;
let notesEdge = 0;
function measureNotes() {
  notesEdge = !circle && w >= 720 && !notes.hidden ? notes.offsetLeft + notes.offsetWidth : 0;
}
function routeColour(n) {
  if (!highlight) return null;
  const a = contains(n, highlight[0]),
    b = contains(n, highlight[1]);
  return a && b ? "#246342" : a ? "#075e9e" : b ? "#b54510" : null;
}
let namedForks = [],
  hovered = null,
  navigationTarget = null;
let heading,
  plotLeft,
  plotTop,
  w,
  h,
  slot,
  dot,
  r0,
  graph,
  landmarks,
  bands,
  limit,
  total,
  radius,
  ox,
  oy,
  focus,
  detail;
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
function setup(draw = true) {
  const bounds = plot.getBoundingClientRect();
  plotLeft = bounds.left;
  plotTop = bounds.top;
  w = plot.clientWidth;
  h = plot.clientHeight;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const narrow = w < 720;
  const capacity = circle ? Math.min(h, w - 2 * clamp(w * 0.17, 100, 210)) : h;
  let keys = homeKeys;
  if (!circle || capacity < 572 || w < 1000)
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
  if (h < 217 && w < 720) keys = "bacteria green insects birds".split(" ");
  landmarks = keys.map((k) => names[k]).sort((a, b) => a.lo - b.lo);
  const count = landmarks.length;

  dot = circle ? clamp(capacity * 0.105, 34, 108) : clamp(((h - 26) / count) * 0.83, 30, 92);
  r0 = Math.max(70, Math.min((h - dot - 36) / 2, (w - dot - (narrow ? 164 : 390)) / 2));
  if (circle && narrow) r0 = Math.max(39, Math.min((w - 96 - dot) / 2, (h - (h < 280 ? 35 : 110) - dot) / 2));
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
  // Every node that lies inside one band needs only a multiply and add.
  // Only the ancestors of the overview groups ever straddle a boundary.
  let bandIndex = 0;
  for (const n of taxa) {
    while (n.lo >= bands[bandIndex].hi) bandIndex++;
    const b = bands[bandIndex];
    n.band = n.hi <= b.hi ? b : null;
    n.home = landmarks.includes(n);
    // Large clades reveal subdivisions earlier than sparse ones.
    if (n.home) n.handoff = clamp((3.4 - Math.log10(n.size)) * 0.18, -0.11, 0.33);
  }
  // Leave room for neighbours even on a phone held in landscape.
  tipSpacing = clamp((h - 86) / 2, 55, 128);
  limit = Math.max(...bands.map((b) => Math.log2(tipSpacing / b.base)));
  $("treeView").setAttribute("aria-pressed", !circle);
  $("ringView").setAttribute("aria-pressed", circle);
  plot.classList.toggle("small", w < 720);
  plot.classList.toggle("round", circle);
  measureNotes();
  if (cam.z === 0) cam = homeCamera();
  if (draw) render(true);
  else geometry();
}
function homeCamera() {
  return { z: 0, i: 0, a: -Math.PI / 2 };
}
function measure(z) {
  total = 0;
  const zoom = 2 ** z;
  for (let b of bands) {
    b.offset = total;
    b.step = Math.min(tipSpacing, b.base * zoom);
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
  // Ease the local tangent towards a reading baseline as curvature recedes.
  // The fourfold symmetry keeps this continuous through diagonal sectors.
  heading = cam.a - 0.245 * Math.sin(4 * cam.a) * ramp(0.65, 4.4, cam.z);
  if (circle) {
    ox = w / 2 - (radius - r0 - detail * Math.max(0, w / 2 - r0 - 300)) * Math.cos(heading);
    const inset = Math.min(r0 - 12, 127, Math.max(87, h * 0.17));
    oy = h / 2 - (radius - r0 + detail * inset) * Math.sin(heading);
  } else {
    const target = cam.a;
    ox = 26;
    oy = clamp(h * target - focus, h - total - 9, 9);
  }
}
function point(t, d = 0) {
  if (!circle) return [ox + graph - d, oy + t];
  const a = heading + (t - focus) / radius;
  return [ox + (radius - d) * Math.cos(a), oy + (radius - d) * Math.sin(a)];
}
function pointerIndex(x, y) {
  if (!circle) return coord(clamp(y - oy, 0, total));
  const a = Math.atan2(y - oy, x - ox);
  return coord(wrap(focus + angleDiff(a - heading) * radius, total));
}
function screenGap(a, b) {
  let d = Math.abs(a - b);
  return circle ? Math.min(d, total - d) : d;
}
function getScope() {
  if (navigationTarget) return navigationTarget.leaf ? navigationTarget.up : navigationTarget;
  if (cam.z < 0.65) return life;
  const i = Math.floor(circle ? cam.i : coord(h / 2 - oy)),
    n = tips[clamp(i, 0, tips.length - 1)];
  const span = circle ? Math.min(w, h) * 0.91 : h;
  let g = n.up;
  while (g.up && pos(g.hi) - pos(g.lo) < span * 0.72) g = g.up;
  return g;
}

// Both projections use the same ordered branch spans. The positions of
// individual tips stay independent of the labels chosen for this frame.
function place(n) {
  const b = n.band;
  return b ? b.offset + (n.mid - b.lo) * b.step : (pos(n.lo) + pos(n.hi)) / 2;
}
function spanOf(n) {
  return n.band ? n.size * n.band.step : pos(n.hi) - pos(n.lo);
}
function render(sync = false) {
  geometry();
  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = ctx.lineCap = "round";
  const small = w < 720,
    ring = circle,
    L = cam.z;
  const size0 = Math.min(dot, small ? 52 : 100, ring ? slot * 0.7 : slot * 0.92);
  const size = size0 + (Math.min(small ? 52 : ring ? 76 : 66, h * 0.18) - size0) * ramp(0.2, 1.5, L);
  const pad = size * 0.5 + 12,
    rootHole = clamp(radius * 0.09, 18, 44);
  const reach = ring ? Math.min(radius - pad - rootHole, Math.max(110, r0 + detail * 128)) : graph - pad;
  const diagonal = Math.hypot(w, h);
  const centre = ring ? focus : h / 2 - oy;
  const half = ring ? Math.min(total / 2 + 0.5, diagonal * 0.91 + 90) : h / 2 + 90;
  const minBranch = ring ? 8 : Math.min(16, size * 0.27);
  const levels = Math.log1p(Math.min(total, Math.max(h, 620) * 3) / 26);
  const goal = ring ? clamp(size + 46, 83, 139) : clamp(size + 19, 50, 93);
  const picks = [],
    junctions = [],
    layout = [],
    labels = [],
    boxes = [];
  const tint = hovered || selection;
  const emphasized = highlight ? new Set([...lineage(highlight[0]), ...lineage(highlight[1])]) : null;
  function stroke(n, width, alpha = 1) {
    const path = routeColour(n);
    ctx.globalAlpha = highlight
      ? path
        ? 1
        : 0.18 * alpha
      : alpha * (tint && !contains(tint, n) && !contains(n, tint) ? 0.42 : 1);
    ctx.lineWidth = path
      ? Math.max(3.6, width)
      : tint && contains(n, tint)
        ? Math.max(2.2, width * 1.34)
        : width;
    ctx.strokeStyle = path || n.colour;
    ctx.stroke();
  }
  function connector(n, d, first, end, alpha) {
    if (first >= end) return;
    ctx.beginPath();
    const r = radius - d;
    if (r < 0.5 || d > diagonal * 1.2) return;
    // Keep the canvas path short even if the underlying radius is millions
    // of pixels. Arc endpoints still coincide with their radial connectors.
    if (radius > diagonal * 2) {
      const at = (first + end) * 0.5;
      const offset = angleDiff((at - focus) / radius) * radius;
      const left = Math.max(-half, offset + (first - at)),
        right = Math.min(half, offset + (end - at));
      if (right <= left) return;
      ctx.arc(ox, oy, r, heading + left / radius, heading + right / radius);
    } else ctx.arc(ox, oy, r, heading + (first - focus) / radius, heading + (end - focus) / radius);
    stroke(n, 1.75, alpha * 0.94);
  }
  function walk(n, parentD, opacity) {
    const t = place(n),
      span = spanOf(n);
    const dist = screenGap(t, centre);
    if (dist > half + span * 0.5) return;
    const trace = emphasized?.has(n);
    const forced = trace && n.leaf;
    const home = n.home,
      previous = active.has(n);
    // A fork opens continuously as its full width becomes legible.
    const open = n.leaf ? 0 : trace ? 1 : ramp(minBranch * 0.55, minBranch * 1.35, span);
    let d = pad;
    if (ring && open) {
      const spread = Math.log1p(span / 26) / levels;
      d += open * spread * reach;
      if (n === life) d = Math.min(radius - rootHole, d + Math.min(150, radius * 0.15));
      else d = Math.min(d, Math.max(pad, parentD - Math.max(2, reach * 0.024)));
    }
    if (ring && n !== life && dist < half && parentD > d + 0.03 && d < diagonal) {
      const a = heading + (t - focus) / radius,
        dx = Math.cos(a),
        dy = Math.sin(a);
      const r = radius - d;
      const x = ox + r * dx,
        y = oy + r * dy;
      const len = parentD - d;
      const u = x - dx * len,
        v = y - dy * len;
      if (Math.max(x, u) > -3 && Math.min(x, u) < w + 3 && Math.max(y, v) > -3 && Math.min(y, v) < h + 3) {
        ctx.beginPath();
        ctx.moveTo(u, v);
        ctx.lineTo(x, y);
        stroke(
          n,
          clamp(0.76 + Math.log1p(span) * 0.4, 0.8, 3.4),
          opacity * clamp(0.43 + span * 0.045, 0.46, 1),
        );
      }
    }
    if (ring && open && dist < half && span > 18 && n !== life) {
      const [x, y] = point(t, d);
      if (x > 1 && x < w - 1 && y > 1 && y < h - 1)
        junctions.push({ n, t, x, y, d, span, alpha: open * opacity });
    }
    if (
      n !== life &&
      dist < half &&
      (forced ||
        (home && L - n.handoff < 1.23) ||
        (L > 0.17 && span <= goal * 2.35 && (span > goal * 0.1 || (n.leaf && span > 1.5) || n.source)))
    ) {
      const ratio = span / goal;
      const score = forced
        ? 100
        : n.leaf && span > 42 && (n === selection || n === navigationTarget)
          ? 92
          : (home ? 4 * (1 - ramp(0.37, 1.18, L - n.handoff)) - 0.75 * ramp(0.74, 1.2, L - n.handoff) : 0) +
            (previous ? 0.25 : 0) +
            (n.source ? 0.76 : n.added ? 0 : n.leaf ? 0 : 0.52) +
            Math.log10(n.weight + 1) * 0.045 -
            Math.abs(Math.log2(ratio)) * (n.leaf ? 0.53 : 1);
      if (forced || home || score > -3.6) picks.push({ n, t, span, score, forced, home });
    }
    if (!open) return;
    const alpha = opacity * open;
    if (ring && n.kids.length > 1) connector(n, d, place(n.kids[0]), place(n.kids.at(-1)), alpha);
    let prev = -Infinity;
    for (const c of n.kids) {
      // Dense polytomies can hold hundreds of tips in one pixel.
      const mid = place(c);
      if (mid - prev < 1.75 && !c.home && !emphasized?.has(c) && spanOf(c) < 1.5) continue;
      prev = mid;
      walk(c, d, alpha);
    }
  }
  walk(life, Infinity, 1);
  namedForks = [];
  for (const p of junctions) {
    const { n, x, y, span } = p;
    const alpha = p.alpha * ramp(18, 47, span);
    ctx.beginPath();
    ctx.arc(x, y, clamp(Math.sqrt(span) * 0.31, 1.5, 3.5), 0, tau);
    ctx.fillStyle = "#fbfaf5";
    ctx.globalAlpha = alpha;
    ctx.fill();
    stroke(n, 1.4, alpha);
    if (span > 47) namedForks.push(p);
  }
  ctx.globalAlpha = 1;
  // Rank visible subtrees at their projected size. Stable incumbent labels
  // have a small lead to prevent oscillation at near ties.
  picks.sort((a, b) => b.score - a.score || a.t - b.t);

  const collides = (b, gap = 5) =>
    boxes.some((c) => c.l < b.r + gap && b.l < c.r + gap && c.top < b.bottom + gap && b.top < c.bottom + gap);
  for (const p of picks) {
    const { n, t, span, forced, home } = p;
    const atHome = home && L - n.handoff < 1.23;
    const [x, y0] = point(t);
    const y = forced && !ring ? clamp(y0, size / 2 + 7, h - size / 2 - 7) : y0;
    if (!forced && (x < -size / 2 || x > w + size / 2 || y < -size / 2 || y > h + size / 2)) continue;
    const alpha = forced
      ? 1
      : atHome
        ? 1 - ramp(0.8, 1.4, L - n.handoff) * ramp(goal * 1.36, goal * 2.26, span)
        : ramp(0.2, 0.68, L);
    if (alpha < 0.01) continue;
    const angle = heading + (t - focus) / radius;
    const vertical = ring && Math.abs(Math.cos(angle)) < 0.67;
    const stack = ring && h >= 280 && (small || (!atHome && vertical));
    const below = y > oy;
    const left = ring && x < ox && !stack;
    const s = Math.min(size, small ? 52 : 100);
    const gap = s * 0.5 + (small ? 7 : 11);
    const space = stack
      ? Math.min(w * 0.28, small ? 108 : clamp(span * 0.915, 99, 154))
      : Math.min(small ? 208 : 275, (left ? x : w - x) - gap - (small ? 6 : 12));
    let fs = small ? (stack ? 14 : 17) : stack ? 17 : clamp(s * 0.36, 17, 24);
    if (space < 50 && !forced) continue;
    const width = Math.max(38, Math.floor(space));
    const key = label(n);
    const chars = key.length;
    if (stack && chars > 12)
      fs = Math.min(fs, Math.max(14, width / (Math.max(...key.split(" ").map((x) => x.length)) * 0.46)));
    if (!stack && chars > width / (fs * 0.49))
      fs = Math.max(small ? 14 : 17, Math.min(fs, width / (chars * 0.47)));
    const desired = Math.max(chars * fs * 0.49 + 8, line(n).length * (small ? 6.5 : 7.25) + 8);
    const tw = Math.min(width, Math.ceil(desired));
    const tall =
      (chars * fs * 0.48 > width ? 2.1 : 1.1) * fs +
      (line(n) ? (stack && line(n).length * 6 > width ? 31 : 20) : 0);
    const lift =
      vertical && !stack ? Math.sign(y - oy) * size * (Math.abs(Math.cos(angle)) < 0.32 ? 0.34 : 0.035) : 0;
    const cap = Math.max(s * 0.5, tall * 0.5);
    let box = {
      l: stack ? x - tw * 0.5 : left ? x - gap - tw : x - s * 0.5,
      r: stack ? x + tw * 0.5 : left ? x + s * 0.5 : x + gap + tw,
      top: y - (stack && !below ? gap + tall : stack ? s * 0.5 : Math.max(cap, tall / 2 - lift)),
      bottom: y + (stack && below ? gap + tall : stack ? s * 0.5 : Math.max(cap, tall / 2 + lift)),
    };
    if (
      !forced &&
      !atHome &&
      n !== selection &&
      (box.top < -8 || box.bottom > h + 8 || box.l < -4 || box.r > w + 4 || collides(box))
    )
      continue;
    if (
      !forced &&
      layout.some(
        (b) =>
          screenGap(b.t, t) < (s + 12) * (atHome && b.home ? 0.65 : 1) ||
          contains(n, b.n) ||
          contains(b.n, n),
      )
    )
      continue;
    const boundary = Math.min(box.l + 12, w - box.r + 12, box.top + 12, h - box.bottom + 12);
    // The first labels can reach an edge before they divide into smaller
    // groups. Fade them out as the whole caption leaves the viewport.
    const fade =
      forced || n === selection
        ? 1
        : atHome
          ? ramp(9, 12 + 17 * ramp(0, 0.4, L), boundary)
          : ramp(4, 29, boundary);
    if (fade < 0.035) continue;
    const entry = {
      ...p,
      x,
      y,
      left,
      stack,
      below,
      size: s,
      width,
      fs,
      lift,
      alpha: alpha * fade * (highlight && !forced ? 0.34 : 1),
    };
    layout.push(entry);
    boxes.push(box);
  }
  // At tip scale, keep the portrait even if its caption won't fit.
  if (ring && !highlight && L > 0.9) {
    for (const p of picks) {
      if (!p.n.leaf || p.span < 60 || layout.some((b) => screenGap(b.t, p.t) < size * 0.96)) continue;
      const [x, y] = point(p.t),
        s = Math.min(size, p.span * 0.75),
        r = s / 2;
      if (x < r || x > w - r || y < r || y > h - r) continue;
      const box = { l: x - r, r: x + r, top: y - r, bottom: y + r };
      if (collides(box)) continue;
      layout.push({
        ...p,
        x,
        y,
        size: s,
        width: 1,
        fs: 16,
        alpha: ramp(60, 91, p.span),
        mini: true,
        lift: 0,
      });
      boxes.push(box);
    }
  }
  // Narrow arcs mark the extent of a representative portrait on the rim.
  if (ring)
    for (const p of layout) {
      const sweep = Math.min(p.span * 0.46, slot * 0.55) / radius;
      const a = heading + (p.t - focus) / radius;
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(1, radius - p.size / 2 - 6), a - sweep, a + sweep);
      stroke(p.n, 2.8, p.alpha);
    }
  ctx.globalAlpha = 1;
  syncPins(layout, sync);
  const meeting = highlight && shared(...highlight);
  const inset = selection ? notesEdge : 0;
  if (!ring) drawStraight(layout, junctions, sync, stroke, meeting, inset);
  // Keep the point where A and B meet labelled, even when there is only
  // space for one name. Otherwise the much older forks can take its place.
  junctions.sort((a, b) => (b.n === meeting) - (a.n === meeting) || b.span - a.span);
  const font = small ? 14 : 17;
  ctx.font = "500 " + font + 'px "EB Garamond",serif';
  for (const p of junctions) {
    if (labels.length >= (small ? 2 : 7)) break;
    const { n, x, y, span } = p;
    if (
      span < (ring ? 143 : 55) ||
      (ring && L < 0.7) ||
      (!ring && p.alpha < 0.72) ||
      layout.some((e) => e.n === n) ||
      (highlight && (small ? n !== meeting : !routeColour(n)))
    )
      continue;
    const text = label(n);
    const natural = Math.ceil(ctx.measureText(text).width) + 17;
    const compact = n === meeting && natural > graph - inset - 28;
    const width = compact ? 60 : natural;
    // Prefer the incoming side of the shared fork. Leave the two outgoing
    // paths unobstructed, especially for a long pair of species names.
    const ideal = n === meeting ? x - width + 18 : x - width / 2;
    const l = ring ? ideal : Math.max(inset + 7, Math.min(ideal, graph - width - 21));
    if (l < 7 || l + width > w - 7 || (!ring && l + width > graph - 4)) continue;
    const height = small && n === meeting ? 18 : 23;
    for (const top of [y - height - 10, y + 10]) {
      const box = { l, r: l + width, top, bottom: top + height };
      if (top < 5 || box.bottom > h - 5 || collides(box, 12)) continue;
      if (
        junctions.some(
          (q) => q !== p && q.x > l - 5 && q.x < l + width + 5 && q.y > top - 5 && q.y < box.bottom + 5,
        )
      )
        continue;
      boxes.push(box);
      labels.push({ n, x: l, y: top, width, alpha: p.alpha, meeting: n === meeting, compact });
      break;
    }
  }
  if (ring && ox > 0 && ox < w && oy > 0 && oy < h && radius < r0 * 1.92)
    labels.push({
      n: life,
      x: ox - rootHole,
      y: oy - rootHole,
      width: rootHole * 2,
      root: true,
      alpha: 1 - ramp(1.32, 1.92, radius / r0),
    });
  syncForks(labels, sync);
  scope = getScope();
  updateBar();
}

// A portrait is drawn once, at a fixed resolution. Moving the tree only
// changes a compositor transform; no photographs are decoded in render().
function paintPortrait(entry, n) {
  const cell = n.leaf ? getPreview(n) : plateIds[n.id] ? getMosaic(n) : getGroupSheet(n);
  if (!cell) return false;
  const { img, x, y, s } = cell;
  const w = img.naturalWidth,
    h = img.naturalHeight;
  const style = entry.crop.style;
  style.backgroundImage = "url('" + img.src + "')";
  style.backgroundSize = (w * 100) / s + "% " + (h * 100) / s + "%";
  style.backgroundPosition = (x * 100) / (w - s) + "% " + (y * 100) / (h - s) + "%";
  return true;
}
// The overview portraits arrive together on one small sheet. Blend the
// images into their empty frames when that sheet is ready. This also lets
// the browser prepare compositing here, before the first moving handover.
// Keep the labels stationary and skip the effect if navigation has begun.
let openingSheet = true;
function showOpeningSheet() {
  if (!openingSheet || !active.size) return;
  if (cam.z || flight || pointers.size || reduced.matches) {
    openingSheet = false;
    return;
  }
  if (![...active.values()].every((p) => p.loaded)) return;
  openingSheet = false;
  for (const p of active.values())
    p.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 100, easing: "ease-out" });
}
function previewReady() {
  for (const [n, p] of active) {
    if (!p.loaded && paintPortrait(p, n)) {
      p.loaded = true;
      p.crop.classList.add("ready");
    }
  }
  showOpeningSheet();
}
const leaving = new Map();
function marker(n) {
  const el = document.createElement("div");
  el.className = "marker";
  const info = [label(n), line(n)].filter(Boolean).join(", ");
  const pin = document.createElement("button");
  pin.dataset.id = n.id;
  pin.className = n.leaf ? "pin" : "pin group";
  pin.setAttribute("aria-label", (n.leaf ? "Read about " : "Explore ") + info);
  pin.title = n.leaf ? info : "Explore " + label(n) + " · " + fmt(n.size) + " species";
  pin.innerHTML = '<span class="roundpic"><span class="crop" aria-hidden="true"></span></span>';
  if (!n.leaf)
    pin.insertAdjacentHTML(
      "beforeend",
      '<span class="explore" aria-hidden="true">' + icon("plus") + "</span>",
    );
  const cap = document.createElement("button");
  cap.className = "caption";
  cap.dataset.id = n.id;
  cap.setAttribute("aria-label", "Read about " + info);
  cap.title = "Read about " + info;
  if (n.leaf) cap.tabIndex = -1;
  cap.innerHTML = "<b>" + scientific(n) + "</b>" + (line(n) ? "<small>" + esc(line(n)) + "</small>" : "");
  el.append(pin, cap);
  const crop = pin.querySelector(".crop");
  const entry = { el: pin, wrap: el, cap, crop };
  entry.loaded = paintPortrait(entry, n);
  if (entry.loaded) crop.classList.add("ready");
  else
    setTimeout(function fallback() {
      // A missing sheet must not strand a visible portrait. Ask for the
      // original only if the visitor has stopped on this particular branch.
      if (entry.loaded || active.get(n) !== entry) return;
      if (flight || pointers.size) {
        setTimeout(fallback, 900);
        return;
      }
      picture(crop, n);
      crop.classList.add("ready");
      entry.loaded = true;
    }, 2600);
  $("pins").append(el);
  return entry;
}
function translate(p, x, y) {
  if (!flight && !pointers.size) {
    x = Math.round(x);
    y = Math.round(y);
  }
  p.wrap.style.transform = "translate3d(" + x.toFixed(2) + "px," + y.toFixed(2) + "px,0)";
}
// Use one reversible fade per marker. Its implicit end value follows the
// current edge opacity. A label can lose its place after just one frame,
// before it has even begun to appear. Starting a new fade from full opacity
// at that point would make it flash brightly as it left the screen.
function fadeMarker(n, p, entering) {
  const duration = 122;
  if (!p.fade) {
    const fade = p.wrap.animate([{ opacity: 0, offset: 0 }], {
      duration,
      fill: "backwards",
      easing: "ease-in-out",
    });
    p.fade = fade;
    fade.onfinish = () => {
      if (p.fade !== fade) return;
      p.fade = null;
      if (leaving.get(n) === p) {
        leaving.delete(n);
        p.wrap.remove();
      }
    };
    if (entering) return;
    fade.currentTime = duration;
  }
  // play() in reverse at time zero would seek to the opposite end.
  if (!entering && !p.fade.currentTime) {
    p.fade.cancel();
    p.fade = null;
    leaving.delete(n);
    p.wrap.remove();
    return;
  }
  p.fade.playbackRate = entering ? 1 : -1.45;
  p.fade.play();
}
function syncPins(list, sync) {
  const instant = sync || reduced.matches;
  for (const p of active.values()) p.live = false;
  for (const b of list) {
    const { x, y, size, n, width, fs, alpha, stack, left, below } = b;
    let p = active.get(n);
    if (!p) {
      p = leaving.get(n);
      if (p) {
        leaving.delete(n);
        p.wrap.inert = false;
      } else p = marker(n);
      if (!instant) fadeMarker(n, p, true);
      active.set(n, p);
    }
    if (instant && p.fade) {
      p.fade.cancel();
      p.fade = null;
    }
    p.t = b.t;
    p.live = true;
    const dia = +size.toFixed(1),
      tone = routeColour(n) || n.colour;
    const cls =
      "marker" +
      (left ? " left" : "") +
      (stack ? " stack" : "") +
      (below ? " below" : "") +
      (b.mini ? " thumbnail" : "") +
      (n === selection ? " selected" : "");
    const key =
      cls +
      tone +
      dia +
      " " +
      Math.round(fs) +
      " " +
      width +
      " " +
      Math.round(b.lift) +
      (b.forced ? "!" : "");
    if (key !== p.key) {
      if (!instant && p.key && (p.stack !== stack || p.left !== left || p.mini !== b.mini)) {
        p.cap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: "ease-out" });
      }
      p.stack = stack;
      p.left = left;
      p.mini = b.mini;
      p.key = key;
      p.wrap.className = cls;
      p.el.classList.toggle("traced", !!b.forced);
      p.el.dataset.trace = b.forced ? (n === highlight[0] ? "A" : "B") : "";
      Object.assign(p.wrap.style, { width: dia + "px", height: dia + "px" });
      p.wrap.style.setProperty("--tone", tone);
      p.wrap.style.setProperty("--space", width + "px");
      p.wrap.style.setProperty("--fs", Math.round(fs) + "px");
      p.wrap.style.setProperty("--lift", Math.round(b.lift) + "px");
    }
    p.size = dia;
    if (p.alpha !== alpha) {
      p.wrap.style.opacity = alpha;
      p.alpha = alpha;
    }
    translate(p, x - dia / 2, y - dia / 2);
  }
  for (const [n, p] of active)
    if (!p.live) {
      active.delete(n);
      if (instant) {
        p.wrap.remove();
        continue;
      }
      // Retiring labels travel on the same moving branch as their successors.
      leaving.set(n, p);
      p.wrap.inert = true;
      fadeMarker(n, p, false);
    }
  for (const [n, p] of leaving) {
    if (instant) {
      p.wrap.remove();
      leaving.delete(n);
      continue;
    }
    const [x, y] = point(place(n));
    translate(p, x - p.size / 2, y - p.size / 2);
  }
  if (openingSheet) showOpeningSheet();
}
function syncForks(list, sync) {
  for (const [n, el] of forks)
    if (!list.some((p) => p.n === n)) {
      el.remove();
      forks.delete(n);
    }
  for (const { n, x, y, width, root, alpha, meeting, compact } of list) {
    let el = forks.get(n);
    if (el && (el.classList.contains("hub") !== !!root || el.compact !== compact || el.meeting !== meeting)) {
      el.remove();
      el = null;
    }
    if (!el) {
      el = document.createElement("button");
      el.dataset.id = n.id;
      el.compact = compact;
      el.meeting = meeting;
      el.innerHTML = compact ? "A + B" : scientific(n);
      el.className = root ? "hub" : meeting ? "fork meeting" : "fork";
      if (meeting) el.setAttribute("aria-label", "Closest shared group, " + label(n));
      el.style.setProperty("--tone", n.colour);
      el.title = "Read about " + label(n);
      $("forks").append(el);
      forks.set(n, el);
      if (!sync && !reduced.matches) el.animate([{ opacity: 0 }, { opacity: alpha }], { duration: 135 });
    }
    el.style.transform = "translate3d(" + x + "px," + y + "px,0)";
    el.style.width = width + "px";
    el.style.opacity = alpha;
    if (root) el.style.height = width + "px";
  }
}

// A fork is the shared node of its child branches. Rather than reallocating
// columns when a new taxon appears, let the new split acquire width smoothly.
// Branches stay attached to their projected tips during both zoom and pan.
const straightPaths = new Map();
let progression = 0,
  paintTick = 0;
function drawStraight(layout, junctions, sync, stroke, meeting, inset) {
  const now = performance.now();
  const dt = sync || reduced.matches ? 1 : clamp((now - paintTick) / 155, 0.001, 0.28);
  paintTick = now;
  if (sync) straightPaths.clear();
  let moving = false;
  for (const p of straightPaths.values()) p.show = false;
  for (const p of layout) {
    const entry = straightPaths.get(p.n) || { f: 0 };
    entry.show = true;
    entry.y = p.y;
    entry.n = p.n;
    entry.forced = p.forced;
    straightPaths.set(p.n, entry);
  }
  // Collect the paths in a small subtree. Fading ancestors can have
  // emerging children, so we must retain both ends during a handover.
  const branches = new Map();
  function insert(n) {
    let item = branches.get(n);
    if (item) return item;
    item = { n, children: [] };
    branches.set(n, item);
    if (n.up) insert(n.up).children.push(item);
    return item;
  }
  for (const [n, p] of straightPaths) {
    p.f = clamp(p.f + (p.show ? dt : -dt * 1.45), 0, 1);
    if (!p.f) {
      straightPaths.delete(n);
      continue;
    }
    if (!p.show) p.y = oy + place(n);
    if (p.f < 1 || !p.show) moving = true;
    if (p.y < -h || p.y > 2 * h) continue;
    insert(n).tip = p;
  }
  if (moving && !progression)
    progression = requestAnimationFrame(() => {
      progression = 0;
      if (!circle && !flight) render();
    });
  if (!branches.size || !layout.length) return;
  function fold(item) {
    const { n, tip } = item;
    const kids = item.children.map(fold).sort((a, b) => a.n.lo - b.n.lo);
    const leaf = tip ? ease(tip.f) : 0;
    if (!kids.length) return { n, kids, y: tip.y, strength: leaf, depth: 0 };
    if (kids.length === 1 && !tip) return kids[0];
    let strongest = 0,
      second = 0,
      depth = 0;
    for (let k of kids) {
      if (k.strength > strongest) {
        second = strongest;
        strongest = k.strength;
      } else second = Math.max(second, k.strength);
      depth = Math.max(depth, k.depth);
    }
    let first = kids[0].y,
      last = kids.at(-1).y;
    for (let j = 0; j < kids.length; j++) {
      const a = kids[j],
        b = kids[kids.length - j - 1];
      last += (a.y - last) * (a.strength / strongest);
      first += (b.y - first) * (b.strength / strongest);
    }
    const y = (first + last) / 2;
    return {
      n,
      kids,
      y: leaf ? y + (tip.y - y) * leaf : y,
      strength: Math.max(leaf, strongest),
      depth: depth + second,
      open: second,
      tip,
    };
  }
  const root = fold(branches.get(life));
  const right = ox + graph - layout[0].size / 2;
  // Leave room for the open field notes without moving any portraits.
  const step = (right - ox - inset) / Math.max(1, root.depth);
  function draw(p, level) {
    const x = right - p.depth * step;
    if (!p.kids.length) return;
    // Finish all sibling curves at the same horizontal position. Otherwise
    // the shorter route to an internal fork can cut across a longer route
    // to an adjacent portrait, even when the traversal order is correct.
    const nearest = Math.max(...p.kids.map((k) => k.depth));
    const bend = (p.depth - nearest) * step * 0.48;
    for (const k of p.kids) {
      const u = right - k.depth * step;
      ctx.beginPath();
      ctx.moveTo(x, p.y);
      ctx.bezierCurveTo(x + bend, p.y, x + bend * 0.75, k.y, x + 2 * bend, k.y);
      ctx.lineTo(u, k.y);
      stroke(k.n, clamp(3.65 - level * 0.17, 2.05, 3.65), k.strength);
      draw(k, level + 1);
    }
    if (p.open < 0.02) return;
    ctx.beginPath();
    const marked = p.n === meeting;
    ctx.arc(x, p.y, (marked ? 6 : w < 720 ? 3.6 : 5) * p.open, 0, tau);
    ctx.fillStyle = "#fbfaf5";
    ctx.globalAlpha = p.open;
    ctx.fill();
    stroke(p.n, 1.85, p.open);
    if (marked) {
      ctx.fillStyle = "#246342";
      ctx.beginPath();
      ctx.arc(x, p.y, 2.4 * p.open, 0, tau);
      ctx.fill();
    }
    if (p.y < 3 || p.y > h - 3) return;
    const node = { n: p.n, x, y: p.y, alpha: p.open, span: p.depth * 130 };
    namedForks.push(node);
    junctions.push(node);
  }
  draw(root, 0);
  ctx.globalAlpha = 1;
}

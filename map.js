"use strict";
const plot = $("plot"),
  canvas = plot.querySelector("canvas"),
  ctx = canvas.getContext("2d"),
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
const ease = (t) => t * t * (3 - 2 * t);
const ramp = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
const mix = (a, b, t) => a + (b - a) * t;
const active = new Map(),
  forks = new Map();
let cam = homeCamera(),
  flight,
  frame,
  selection,
  picking,
  scope = life,
  hovered = null,
  navigationTarget = null,
  highlight = null;
let namedForks = [],
  plotLeft,
  plotTop,
  w,
  h,
  slot,
  bands,
  landmarks,
  tipSpacing,
  limit,
  total,
  oy,
  graph,
  columns,
  panel,
  goal;
function setup(draw = true) {
  const box = plot.getBoundingClientRect();
  plotLeft = box.left;
  plotTop = box.top;
  w = plot.clientWidth;
  h = plot.clientHeight;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  graph = Math.round(w < 550 ? Math.max(31, w * 0.155) : w < 920 ? w * 0.21 : w * 0.24);
  panel = Math.round(graph + (w < 550 ? w * 0.39 : clamp(w * 0.245, 197, 306)));
  columns = Math.max(1, Math.min(10, Math.floor((w - panel - 8) / (w > 1350 ? 188 : 174))));
  initPoster();
  goal = clamp(slot, 49.5, 67);
  document.querySelector("main").style.setProperty("--graph", graph + "px");
  document.querySelector("main").style.setProperty("--panel", panel + "px");
  plot.classList.toggle("small", w < 720);
  if (cam.z === 0) cam = homeCamera();
  if (draw) render();
  else geometry();
}
// Keep the camera at the exact magnification requested. As it comes to
// rest, finish any partially drawn rows. On the next gesture the easing
// tapers away with distance from that scale. The same portrait remains
// under the pointer throughout, even when a gesture interrupts the easing.
let resting = null,
  settleFrame = 0;
function clearRest() {
  if (settleFrame) cancelAnimationFrame(settleFrame);
  settleFrame = 0;
  resting = null;
}
function completeRows() {
  if (!cam.z) {
    clearRest();
    return;
  }
  if (
    reduced.matches ||
    flight ||
    pointers.size ||
    (resting?.z === cam.z && (settleFrame || resting.f === 1))
  )
    return;
  const start = performance.now();
  const previous = resting && Math.abs(resting.z - cam.z) < 0.43 ? resting : null;
  if (settleFrame) cancelAnimationFrame(settleFrame);
  resting = { z: cam.z, previous, f: 0 };
  function finish(now) {
    settleFrame = 0;
    if (flight || !resting || resting.z !== cam.z) return;
    resting.f = ramp(0, 145, now - start);
    if (resting.f < 1) settleFrame = requestAnimationFrame(finish);
    else resting.previous = null;
    if (aim?.n) applyZoom(cam.z);
    render();
    if (!settleFrame) refreshWheelHover();
  }
  settleFrame = requestAnimationFrame(finish);
}
function unfold(t, rest) {
  if (!rest || Math.abs(rest.z - cam.z) >= 0.43) return t;
  const origin = ((1.3 + 0.64 * t) * 2 ** (rest.z - cam.z) - 1.3) / 0.64;
  const target =
    origin >= 0.64
      ? Math.min(1, t / Math.min(1, origin))
      : Math.max(0, (t - Math.max(0, origin)) / (1 - Math.max(0, origin)));
  const value = rest.z === cam.z ? +(t >= 0.64) : mix(target, t, ramp(0, 0.43, Math.abs(rest.z - cam.z)));
  return rest.f === 1 ? value : mix(unfold(t, rest.previous), value, rest.f);
}
// Both the pointer and the renderer follow this same continuous function.
// The two halves slide apart before the space between them is filled.
function progress(row, height) {
  if (row.hi - row.lo === 1) return 0;
  divide(row);
  // The largest child occupies at most two thirds of its parent's space.
  // Finish one division before the next begins, including the 3:2 case.
  const t = clamp((height / goal - 1.3) / 0.64, 0, 1);
  if (!t || t === 1) return t;
  if (reduced.matches) return +(t >= 0.64);
  return unfold(t, resting);
}
function specimenY(n) {
  const b = bands.find((b) => n.start < b.hi);
  let row = b.row;
  while (true) {
    const left = pos(row.lo),
      right = pos(row.hi);
    const t = progress(row, right - left);
    const y = (left + right) * 0.5;
    if (!t) return y;
    row = n.start < row.parts[0].hi ? row.parts[0] : row.parts[1];
    if (t < 1) return mix(y, (pos(row.lo) + pos(row.hi)) / 2, ramp(0, 0.73, t));
  }
}
function routeColour(n) {
  if (!highlight) return null;
  const a = contains(n, highlight[0]),
    b = contains(n, highlight[1]);
  return a && b ? "#246342" : a ? "#075e9e" : b ? "#b54510" : null;
}
function render() {
  geometry();
  scope = getScope();
  const groups = new Map(),
    pins = new Map(),
    rules = [],
    links = [],
    runs = [];
  const diameter = clamp(goal * 0.835, 33, 56);
  const rowHeight = clamp(goal * 0.89, 38, 58);
  function group(n, y, opacity, a, b, fold = 0) {
    if (opacity <= 0.001) return;
    const entry = runs.at(-1);
    if (entry?.n !== n || fold || entry.fold) {
      const g = { n, y, opacity, a, b, ys: [y], fold };
      runs.push(g);
      if (!groups.has(n) || Math.abs(y - h / 2) < Math.abs(groups.get(n).y - h / 2)) groups.set(n, g);
    } else {
      entry.a = Math.min(entry.a, a);
      entry.b = Math.max(entry.b, b);
      entry.ys.push(y);
      entry.opacity = Math.max(opacity, entry.opacity);
      entry.fold = Math.min(entry.fold, fold);
    }
  }
  function samples(row) {
    if (!row.samples) fillRow(row, row.parent?.samples);
    if (!highlight) return row.samples;
    const s = row.samples.slice();
    for (const n of highlight) if (n.start >= row.lo && n.start < row.hi && !s.includes(n)) s[0] = n;
    return s;
  }
  function layoutRow(row, cy, height, before, t = 1) {
    const picks = samples(row),
      count = Math.min(row.hi - row.lo, columns);
    const wide = (w - panel - 7) / count;
    const margin = count === 1 ? Math.max(0, (wide - 345) * 0.38) : 0;
    const horizontal = ramp(0.58, 0.91, t);
    let j = 0;
    for (const n of picks) {
      if (!n) continue;
      const x = panel + wide * j + margin;
      const old = before?.get(n);
      const dim = clamp(Math.min(height * 0.79, count === 1 ? 82 : diameter), 26, w < 550 ? 37 : 82);
      const alpha = old ? 1 : ramp(count === columns ? 0.65 : 0.9, 0.99, t);
      const size = old ? mix(old.size, dim, ramp(0, 0.65, t)) : dim;
      const pt = {
        n,
        x: old ? mix(old.x, x, horizontal) : x,
        y: cy,
        opacity: alpha,
        single: count === 1 ? horizontal : 0,
        width: old ? mix(old.width, wide - margin, horizontal) : wide - margin,
        size,
        room: old ? mix(old.room, height, ramp(0, 0.65, t)) : height,
      };
      if (alpha > 0.001) pins.set(n, pt);
      j++;
    }
  }
  function visit(row) {
    const a = oy + pos(row.lo),
      b = oy + pos(row.hi),
      height = b - a,
      y = (a + b) / 2;
    if (a > h + goal * 2 || b < -goal * 2) return;
    const t = progress(row, height);
    if (t === 1) {
      if (!row.samples) fillRow(row, row.parent?.samples);
      for (const child of row.parts) visit(child);
      return;
    }
    if (!t) {
      group(row.n, y, 1, a, b);
      layoutRow(row, y, height);
      rules.push([a, 1, row.n]);
      return;
    }
    const from = new Map();
    layoutRow(row, y, height);
    for (const n of samples(row))
      if (n && pins.has(n)) {
        from.set(n, pins.get(n));
        pins.delete(n);
      }
    const remains = row.parts.some((child) => child.n === row.n);
    if (!remains) group(row.n, y, 1 - ramp(0.68, 0.97, t), a, b, ramp(0.38, 0.79, t));
    for (const child of row.parts) {
      const top = oy + pos(child.lo),
        bottom = oy + pos(child.hi);
      const cy = mix(y, (top + bottom) / 2, ramp(0, 0.73, t));
      const alpha = child.n === row.n ? 1 : ramp(remains ? 0.66 : 0.71, 0.94, t);
      group(child.n, cy, alpha, mix(a, top, t), mix(b, bottom, t));
      layoutRow(child, cy, bottom - top, from, t);
    }
    rules.push([a, 1, row.n], [oy + pos(row.parts[0].hi), ramp(0.63, 0.97, t), row.parts[1].n]);
  }
  for (const b of bands) visit(b.row);
  ctx.clearRect(0, 0, w, h);
  const root = highlight && shared(...highlight);
  for (const g of runs) {
    const { n, a, b, ys } = g;
    const centre = (ys[0] + ys.at(-1)) / 2;
    if (ys.length > 1) {
      // Repeated rows inside one genus carry one heading and a bracket.
      g.y = clamp(clamp(centre, rowHeight / 2 + 2, h - rowHeight / 2 - 2), ys[0], ys.at(-1));
      const x = panel - 12;
      ctx.strokeStyle = n.colour;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.75 * g.opacity;
      ctx.beginPath();
      ctx.moveTo(x + 5, ys[0]);
      ctx.lineTo(x, ys[0]);
      ctx.lineTo(x, ys.at(-1));
      ctx.lineTo(x + 5, ys.at(-1));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const size = clamp(
      Math.min((b - a) * 0.8, diameter + Math.max(0, (b - a - 110) * 0.12)),
      27,
      w < 550 ? 37 : 72,
    );
    const key = groups.get(n) === g ? n : n.id + ":" + runs.indexOf(g);
    const contraction = mix(1, Math.min(0.53, (0.82 * graph) / (panel - graph)), g.fold);
    const offset = g.fold * clamp((panel - graph) * 0.6, 0, graph * 0.94);
    const start = clamp(Math.round(coord(a - oy)), n.start, n.end - 1);
    const end = clamp(Math.round(coord(b - oy)), start + 1, n.end);
    pins.set(key, {
      n,
      x: graph - offset,
      y: g.y,
      size,
      width: panel - graph - 15,
      opacity: g.opacity,
      room: b - a,
      contraction,
      start,
      end,
    });
  }
  // A clipped bracket may leave less room for its heading than the
  // full span would suggest. Fit the mosaic between its actual neighbours.
  const heads = [...pins.values()].filter((p) => !p.n.leaf);
  for (const head of heads)
    for (const other of heads) {
      if (head === other || Math.abs(head.x - other.x) > head.size) continue;
      const distance = Math.abs(head.y - other.y);
      const fit = Math.max(25, distance - 4);
      head.size = Math.min(head.size, mix(head.size, fit, ramp(0, 0.27, other.opacity)));
    }
  for (const [v, alpha, n] of rules) {
    const start = runs.some((g) => g.n === n && g.ys.length > 1 && v > g.a + 0.1 && v < g.b - 0.1)
      ? panel
      : graph - 5;
    ctx.fillStyle = n.colour;
    ctx.globalAlpha = alpha * 0.19;
    ctx.fillRect(start, Math.round(v), w - 9 - start, 1);
  }
  ctx.globalAlpha = 1;
  for (const pt of pins.values()) {
    if (pt.single && pt.x - panel > 16) {
      links.push([panel - 12, pt.x - 6, pt.y, pt.opacity * pt.single, pt.n]);
    }
  }
  for (const [left, right, y, opacity, n] of links) {
    ctx.globalAlpha = 0.56 * opacity;
    ctx.fillStyle = routeColour(n) || n.colour;
    ctx.fillRect(left, y - 0.75, right - left, 1.5);
  }
  ctx.globalAlpha = 1;
  drawBranches(groups, root, runs);
  syncPins(pins);
  updateBar();
  completeRows();
}

// All the ancestors of a row belong to the drawing, including the ones
// without a printed name. A new split can only add to this set. The two
// new ranges have the old range's common ancestor by construction.
function drawBranches(groups, meeting, runs) {
  const lines = new Map(),
    labels = new Map(),
    nodes = [],
    segments = [];
  const left = Math.min(28, graph * 0.1);
  function branch(n) {
    if (lines.has(n)) return lines.get(n);
    const b = { n, arms: [], alpha: 0 };
    lines.set(n, b);
    if (n.up) branch(n.up).arms.push(b);
    return b;
  }
  for (const g of runs) {
    const b = branch(g.n);
    // Off-screen twigs taper out beyond the paper margin. They still
    // determine the bend of the branch as it leaves the visible area.
    const fade = 1 - ramp(goal * 0.1, goal * 1.65, Math.max(-g.y, g.y - h));
    b.arms.push({ x: graph + 2, y: g.y, alpha: g.opacity * fade, n: g.n, tip: true, level: 0, g });
  }
  // Keep every true fork. A straight section with no visible split needs
  // no horizontal step of its own. A new fork grows out of that section
  // in proportion to the space available between the two sets of portraits.
  function size(b) {
    let hi = 0,
      second = 0,
      tail = 0,
      weight = 0,
      sum = 0;
    for (const arm of b.arms) {
      if (!arm.tip) size(arm);
      if (arm.alpha >= hi) {
        second = hi;
        hi = arm.alpha;
      } else second = Math.max(second, arm.alpha);
      tail = Math.max(tail, arm.level);
      sum += arm.y * arm.alpha;
      weight += arm.alpha;
    }
    b.alpha = hi;
    b.fork = second;
    b.level = tail + second;
    b.y = weight ? sum / weight : 0;
  }
  const root = lines.get(life);
  if (!root) return;
  size(root);
  const step = (graph - left) / Math.max(4.45, root.level + 0.96);
  const track = selection || hovered || aim?.n;
  const ink = (n) => routeColour(n) || n.colour;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const weight = clamp(graph * 0.009, 1.2, 3.6);
  function draw(b, from) {
    if (!b.alpha) return;
    const x = b.tip ? graph + 1 : graph - (b.level + 0.94) * step;
    const { n, y } = b;
    b.x = x;
    if (!b.tip && b.fork > 0.002) {
      nodes.push(b);
    }
    // Pass through every unary branch without adding false corners.
    if (from && (x - from.x > 0.001 || Math.abs(from.y - y) > 0.001)) {
      const trace =
        track &&
        contains(n, track) &&
        (!b.tip ||
          track === n ||
          !track.leaf ||
          (oy + pos(track.centre) >= b.g.a && oy + pos(track.centre) < b.g.b));
      ctx.globalAlpha = b.alpha;
      ctx.lineWidth =
        weight * (0.78 + (0.44 * from.level) / Math.max(1, root.level)) + (trace || routeColour(n) ? 1.6 : 0);
      ctx.strokeStyle = ink(n);
      const dx = Math.min((x - from.x) * 0.53, step * 1.05);
      const bend = Math.min(x, from.x + dx * 1.9);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.bezierCurveTo(from.x + dx, from.y, bend - dx, y, bend, y);
      ctx.lineTo(x, y);
      // A fine dotted leader points from a named fork to its own
      // examples when the same group branches further down the page.
      const guide = b.tip && from.fork > 0.5 && from.arms.some((a) => !a.tip && a.alpha > 0.5);
      if (guide) {
        ctx.lineWidth = trace ? 2.7 : Math.min(2, weight);
        ctx.setLineDash([1, 4]);
      }
      ctx.stroke();
      if (guide) ctx.setLineDash([]);
      segments.push([bend, y, x]);
    }
    if (!b.tip) {
      for (const k of b.arms) draw(k, b);
    }
  }
  draw(root, null);
  ctx.globalAlpha = 1;
  const placed = [];
  // Where a large genus fills the viewport, continue the line through its
  // actual ancestors. No artificial forks are needed for a single lineage.
  if (root.x > left + 2 && root.alpha > 0) {
    let trunk = root;
    while (!trunk.fork) {
      const next = trunk.arms.find((a) => a.alpha > 0);
      if (!next || next.tip) break;
      trunk = next;
    }
    const opacity = ramp(102, 164, root.x) * ramp(125, 230, root.y);
    const entry = clamp(root.x * 0.13, 12, 46);
    const curve = clamp(root.x * 0.18, 10, 50);
    ctx.lineWidth = weight;
    ctx.strokeStyle = ink(trunk.n);
    ctx.globalAlpha = ramp(0, 30, root.x - left);
    ctx.beginPath();
    ctx.moveTo(root.x, root.y);
    ctx.lineTo(entry + curve, root.y);
    ctx.quadraticCurveTo(entry, root.y, entry, root.y - curve);
    ctx.lineTo(entry, -5);
    ctx.stroke();
    if (opacity > 0.02 && !meeting) {
      const chain = lineage(trunk.n).slice(0, -1).reverse();
      const interval = clamp(h / 11, 53, 76);
      for (const [i, n] of chain.entries()) {
        const y = root.y - curve - 20 - i * interval;
        if (y < 13) break;
        const alpha = opacity * ramp(13, 38, y);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#fbfaf5";
        ctx.beginPath();
        ctx.arc(entry, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        labels.set(n, {
          left: entry + 9,
          y: y - 17,
          alpha,
          forced: false,
          size: 17,
          rung: root.x - entry - 19,
        });
      }
    }
    ctx.globalAlpha = 1;
  }
  function tag(n, x, y, alpha, forced) {
    if (!forced && (graph < 120 || alpha < 0.03 || y < 19 || y > h - 3)) return;
    const size = clamp(graph * 0.048, 13, 17);
    ctx.font = "500 " + size + "px 'EB Garamond',serif";
    const len = Math.min(graph - 5, ctx.measureText(label(n)).width + 12);
    const l = clamp(x - len / 2, 3, graph - len - 3);
    const t = clamp(y - size - 11, 0, h - size - 6);
    if (
      !forced &&
      (placed.some(([a, b, c, d]) => a < l + len && l < c && b < t + size + 6 && t < d) ||
        segments.some(([a, b, c]) => a < l + len && l < c && b > t && b < t + size + 5))
    )
      return;
    labels.set(n, { left: l, y: t, alpha, forced, size, width: len });
    placed.push([l - 4, t - 2, l + len + 4, t + size + 8]);
  }
  if (meeting) {
    const b = lines.get(meeting);
    tag(meeting, b?.x ?? left, b?.y ?? h / 2, 1, true);
  }
  namedForks = [];
  nodes.sort((a, b) => Number(b.n === scope) - Number(a.n === scope) || a.n.depth - b.n.depth);
  for (const b of nodes) {
    const { n, x, y, fork } = b;
    if (y < -5 || y > h + 5) continue;
    ctx.globalAlpha = fork;
    ctx.beginPath();
    ctx.arc(x, y, Math.min(6, weight + 1.85), 0, Math.PI * 2);
    ctx.fillStyle = "#fbfaf5";
    ctx.fill();
    ctx.strokeStyle = ink(n);
    ctx.lineWidth = Math.min(2.7, weight);
    ctx.stroke();
    namedForks.push({ x, y, n });
    if (n !== meeting) tag(n, x, y, fork, false);
  }
  ctx.globalAlpha = 1;
  for (const [n, el] of forks)
    if (!labels.has(n)) {
      el.remove();
      forks.delete(n);
    }
  for (const [n, t] of labels) {
    let el = forks.get(n);
    if (!el) {
      el = document.createElement("button");
      el.className = "fork";
      el.dataset.id = n.id;
      el.innerHTML = scientific(n);
      el.title = label(n) + " · " + fmt(n.size) + " species";
      $("forks").append(el);
      forks.set(n, el);
    }
    el.classList.toggle("meeting", t.forced);
    el.classList.toggle("parent", !!t.rung);
    el.dataset.rank = rankOf(n);
    el.style.cssText =
      "transform:translate(" +
      t.left +
      "px," +
      t.y +
      "px);font-size:" +
      t.size +
      "px;opacity:" +
      t.alpha +
      ";max-width:" +
      (t.rung || graph - 4) +
      "px";
  }
}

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
function previewReady() {
  for (const p of active.values()) {
    const n = p.n;
    if (!p.loaded && paintPortrait(p, n)) {
      p.loaded = true;
      p.crop.classList.add("ready");
    }
  }
}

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
  const entry = { n, el: pin, wrap: el, cap, crop };
  if (!n.leaf && line(n) && !n.pair) {
    const rank = document.createElement("span");
    rank.textContent = rankOf(n) + " · ";
    cap.querySelector("small").prepend(rank);
    entry.rank = rank;
    entry.rankWidth = (line(n).length + rank.textContent.length) * 6.65;
  }
  if (n.pair && n.sci.length > 20) {
    cap.firstChild.innerHTML = scientific(n).replace(" + ", " + <br>");
    cap.classList.add("paired");
  }
  entry.loaded = paintPortrait(entry, n);
  if (entry.loaded) crop.classList.add("ready");
  else
    setTimeout(function fallback() {
      // A missing sheet must not strand a visible portrait. Ask for the
      // original only if the visitor has stopped on this particular branch.
      if (entry.loaded || !entry.wrap.isConnected) return;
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

function familyOf(n) {
  for (let k = n.originalParent; k; k = k.originalParent || k.up) if (rankOf(k) === "Family") return k.sci;
  return "";
}
function syncPins(pins) {
  for (const [n, p] of active) {
    if (!pins.has(n)) {
      p.wrap.remove();
      active.delete(n);
    }
  }
  for (const [key, pt] of pins) {
    const n = pt.n;
    if (pt.y < -65 || pt.y > h + 65) {
      active.get(key)?.wrap.remove();
      active.delete(key);
      continue;
    }
    let p = active.get(key);
    const { x, y, size, width, opacity, room } = pt;
    if (!p) {
      p = marker(n);
      active.set(key, p);
      p.wrap.classList.add(n.leaf ? "species" : "clade");
      if (!n.leaf) {
        const count = document.createElement("span");
        count.className = "number";
        count.textContent = fmt(n.size);
        p.cap.firstChild.append(count);
        if (!line(n) && !n.pair) {
          const below = document.createElement("small");
          const family = familyOf(n);
          below.textContent = rankOf(n) + (family && rankOf(n) === "Genus" ? " · " + family : "");
          p.cap.append(below);
        }
      }
    }
    p.x = x;
    p.y = y;
    p.alpha = opacity;
    if (!n.leaf) {
      const { start, end } = pt;
      p.el.range = end - start < n.size ? { start, end, size: end - start } : null;
      if (p.start !== start || p.end !== end) {
        p.start = start;
        p.end = end;
        p.el.title = p.el.range
          ? "Explore this part of " + label(n)
          : "Explore " + label(n) + " · " + fmt(n.size) + " species";
      }
    }
    const traced = highlight?.includes(n) || false;
    p.el.classList.toggle("traced", traced);
    if (traced) p.el.dataset.trace = n === highlight[0] ? "A" : "B";
    const tone = routeColour(n) || n.colour;
    const readable = width - size - 14;
    const font = n.leaf
      ? clamp(
          Math.min(readable * 0.117, room * (0.29 + 0.1 * ramp(340, 455, readable) * pt.single)),
          12.5,
          16 + ramp(65, 100, room) * 7,
        )
      : clamp(Math.min(readable * 0.15, room * 0.4), 14, 21);
    const row = p.wrap;
    const hidden = opacity < 0.45 || y < 0 || y > h;
    if (row.inert !== hidden) row.inert = hidden;
    row.classList.toggle(
      "selected",
      selection === n || hovered === n || (aim?.n === n && cam.z > 0 && !hovered),
    );

    const style = row.style;
    if (p.tone !== tone) {
      style.setProperty("--tone", tone);
      p.tone = tone;
    }
    const d = Math.round(size * 2) / 2,
      f = Math.round(font * 2) / 2;
    if (p.d !== d) {
      style.setProperty("--d", d + "px");
      p.d = d;
    }
    if (p.f !== f) {
      style.setProperty("--f", f + "px");
      p.f = f;
    }
    const space = width - d - (w < 720 ? 8 : 17);
    if (p.rank) {
      const hide = w < 720 || p.rankWidth > panel - graph - 88;
      if (p.rank.hidden !== hide) p.rank.hidden = hide;
    }
    if (!p.longest || p.loadedFace !== document.fonts.status) {
      p.loadedFace = document.fonts.status;
      ctx.font = (isItalic(n) ? "italic " : "") + "500 100px 'EB Garamond',serif";
      p.longest =
        Math.max(
          ...(n.leaf
            ? n.sci.split(" ")
            : n.pair && n.sci.length > 20
              ? n.sci.split(" + ").map((t) => t + " +")
              : [label(n)]
          ).map((s) => ctx.measureText(s).width),
        ) * 0.0105;
    }
    const hideCount = !n.leaf && (n.pair || w < 720 || space < p.longest * f + 50 || room < 45);
    row.classList.toggle("compact", hideCount);
    const compress = Math.min(1, (space - (n.leaf || hideCount ? 0 : 48)) / (p.longest * f));
    const ratio = Math.round(compress * 100) / 100;
    if (p.ratio !== ratio) {
      p.cap.firstChild.style.width = 100 / ratio + "%";
      p.cap.firstChild.style.transform = ratio === 1 ? "" : "scaleX(" + ratio + ")";
      p.ratio = ratio;
    }
    if (p.width !== width) {
      style.width = width + "px";
      p.width = width;
    }
    if (p.opacity !== opacity) {
      style.opacity = opacity;
      p.opacity = opacity;
    }
    style.transform =
      "translate(" + x + "px," + y + "px)" + (pt.contraction < 1 ? " scale(" + pt.contraction + ")" : "");
  }
}

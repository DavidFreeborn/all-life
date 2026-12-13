"use strict";
// The photographic atlas is indexed by the same tip intervals as the
// tree. Each species gets one permanent cell per branch. A heading is a
// real common group, even when its portraits span several adjacent plates.
const collections = new Map();
function composeCollection(root) {
  const cached = collections.get(root);
  if (cached) return cached;
  const width = 4,
    max = width * 4;
  const sheets = [];
  // Prefer page breaks at real forks. Cutting a large genus costs little,
  // cutting a family of six down the middle costs considerably more.
  const next = new Uint8Array(root.size);
  const cost = new Float32Array(root.size + 1);
  const cuts = new Float32Array(root.size + 1);
  const split = new Float32Array(root.size + 1);
  for (let i = 1; i < root.size; i++) {
    const a = tips[root.lo + i - 1],
      b = tips[root.lo + i];
    const ancestor = shared(a, b);
    cuts[i] = Math.min(7, 30 / ancestor.size);
    split[i] = clamp(Math.log2(ancestor.size / 48), 0, 4);
  }
  for (let i = root.size - 1; i >= 0; i--) {
    let best = Infinity,
      broad = 0;
    for (let count = 1; count <= Math.min(max, root.size - i); count++) {
      const end = i + count;
      const score =
        cost[end] +
        cuts[end] +
        broad +
        1.5 +
        ((count - 12) / 8) ** 2 +
        ((width - (count % width)) % width) * 0.36;
      if (score < best) {
        best = score;
        next[i] = count;
      }
      broad = Math.max(broad, split[end]);
    }
    cost[i] = best;
  }
  let area = 0;
  for (let i = 0; i < root.size; ) {
    const lo = root.lo + i,
      count = next[i],
      hi = lo + count;
    const branch = count === 1 ? tips[lo].up : shared(tips[lo], tips[hi - 1]);
    const rows = Math.ceil(count / width);
    let examples = 0;
    for (let k = lo; k < hi; k++) if (tips[k].source) examples++;
    const sheet = { branch, lo, hi, rows, examples, ink: pigment(branch), height: rows * 1.17 + 0.66 };
    sheets.push(sheet);
    area += sheet.height;
    i += count;
  }
  // Aim for a roughly landscape rectangle. Keep consecutive relatives
  // together down each column. The coordinates are independent of zoom.
  const columns = Math.max(1, Math.min(sheets.length, Math.round(Math.sqrt((area * 1.64) / 4.28))));
  const strips = [];
  let cursor = 0,
    left = area,
    height = 0;
  for (let c = 0; c < columns; c++) {
    const list = [];
    const ideal = left / (columns - c);
    let y = 0;
    while (cursor < sheets.length) {
      const s = sheets[cursor];
      if (
        list.length &&
        (sheets.length - cursor <= columns - c - 1 || (c < columns - 1 && y + s.height * 0.5 > ideal))
      )
        break;
      s.x = c * 4.28;
      s.y = y;
      s.col = c;
      list.push(s);
      cursor++;
      y += s.height;
    }
    height = Math.max(height, y);
    strips.push(list);
    left -= y;
  }
  for (const list of strips) {
    const last = list.at(-1);
    const offset = (height - last.y - last.height) / 2;
    for (const s of list) s.y += offset;
  }
  const first = (lo) => {
    let a = 0,
      b = sheets.length - 1;
    while (a < b) {
      const m = (a + b) >> 1;
      if (sheets[m].hi <= lo) a = m + 1;
      else b = m;
    }
    return sheets[a];
  };
  const position = (n) => {
    const s = first(n.lo);
    const index = n.lo - s.lo;
    const row = Math.floor(index / width);
    const count = Math.min(width, s.hi - s.lo - row * width);
    return { x: s.x + (width - count) * 0.5 + (index % width) + 0.5, y: s.y + 0.99 + row * 1.17, sheet: s };
  };
  const result = { root, first, position, sheets, strips, width: columns * 4.28 - 0.28, height };
  if (collections.size >= 5) collections.delete(collections.keys().next().value);
  collections.set(root, result);
  return result;
}
function sheetAt(strip, y) {
  let a = 0,
    b = strip.length;
  while (a < b) {
    const m = (a + b) >> 1;
    if (strip[m].y + strip[m].height < y) a = m + 1;
    else b = m;
  }
  return a;
}
// Magnifying a group opens its entire collection. From an example
// portrait, keep that animal or plant under the pointer among its own
// relatives. Avoid an isolated pair of photos when a wider group fits.
function collectionRoot(n, within = scope) {
  if (!n.leaf) return n;
  let g = n.up;
  while (g !== within && g.size < 64 && g.up && contains(within, g.up)) {
    if (g.size >= 8 && g.up.size > g.size * 32) break;
    g = g.up;
  }
  return g;
}
// Put the longer side of the collection on the side with more screen
// space. Reverse the order of cells, never the pictures or lettering.
function orientCollection(source, focus, location) {
  const pos = source.position(focus);
  const across = (pos.x - source.width / 2) * (location.sx - w / 2) < 0;
  const down = (pos.y - source.height / 2) * (location.sy - h / 2) < 0;
  if (!across && !down) return source;
  const strips = source.strips.map((list) => {
    const items = list.map((s) => ({
      ...s,
      x: across ? source.width - s.x - 4 : s.x,
      y: down ? source.height - s.y - s.height : s.y,
    }));
    return down ? items.reverse() : items;
  });
  if (across) strips.reverse();
  function position(n) {
    const { x, y } = source.position(n);
    return { x: across ? source.width - x : x, y: down ? source.height - y + 0.15 : y };
  }
  return { ...source, strips, position };
}
const glass = $("collection"),
  brush = glass.getContext("2d"),
  fieldButtons = $("specimens");
const plane = document.createElement("div");
const fieldPins = new Map(),
  galleryText = new Map();
const opening = 1,
  filled = 2.62;
let fieldView = null,
  fieldFrame = 0;
function setField(origin, location, virtual = false) {
  if (fieldView) clearField();
  const point = chart.points.get(origin);
  const root = collectionRoot(origin);
  const base = composeCollection(root);
  const map = origin.leaf ? orientCollection(base, origin, location) : base;
  const start = (!virtual && point) || { x: location.x, y: location.y, r: 30 };
  let middle;
  if (origin.leaf) middle = map.position(origin);
  else {
    const tx = map.width * clamp((location.sx ?? w / 2) / w, 0.27, 0.73);
    const ty = map.height * clamp((location.sy ?? h / 2) / h, 0.27, 0.73);
    // A reader entering a group should recognise some of its familiar
    // examples, and have room on either side to explore their relatives.
    let sheet,
      best = Infinity;
    for (const s of map.sheets) {
      const x = s.x + 2,
        y = s.y + 0.235;
      const margin = Math.min(10, x, y, map.width - x, map.height - y);
      const d =
        4 * Math.hypot((x - tx) / map.width, (y - ty) / map.height) +
        Math.max(0, Math.min(10, map.height * 0.4) - margin) * 0.95 -
        s.examples;
      if (d < best) {
        sheet = s;
        best = d;
      }
    }
    middle = { x: sheet.x + 2, y: sheet.y + 0.235 };
    if (map.width < 12) middle.x = tx;
    if (map.height < 9) middle.y = ty;
  }
  const pitch = clamp(Math.min(w / map.width, h / map.height) * 0.19, 12.5, 18) / unit;
  const focal = { x: location.x, y: location.y, sx: location.sx ?? w / 2, sy: location.sy ?? h / 2 };
  fieldView = { origin, root, map, start, middle, virtual, location: focal, pitch };
  return fieldView;
}
function beginField(z, at, defaultRoot = false) {
  if (chart.pair || z <= opening || fieldView) return;
  let best = Infinity,
    aim = null;
  if (!defaultRoot) {
    for (const p of chart.points.values()) {
      if (p.reveal !== undefined && p.reveal + 0.2 > cam.z) continue;
      const d = Math.hypot(p.x - at.x, p.y - at.y);
      const cost = d - Math.min(54, p.r);
      if (cost < best) {
        best = cost;
        aim = p;
      }
    }
  }
  if (!aim || best > 38) setField(scope, at, true);
  else setField(aim.n, at);
}
function fieldBounds(view) {
  if (!fieldView || view.z <= opening) return;
  const { start, middle, map, pitch } = fieldView;
  const scale = unit * 2 ** view.z;
  for (const [key, dim, pixels] of [
    ["x", "width", w],
    ["y", "height", h],
  ]) {
    const span = map[dim] * pitch,
      half = Math.min(span / 2, (pixels / scale) * 0.34);
    const lo = start[key] - middle[key] * pitch;
    // The point under the finger stays legal, even when it is the first
    // or last picture. Clamping twice must produce the same position.
    const edge = (pixels / scale) * 0.505;
    view[key] = clamp(
      view[key],
      Math.min(start[key] - edge, lo + half),
      Math.max(start[key] + edge, lo + span - half),
    );
  }
  if (view.z >= 2.1) keepPhotoInSight(view, scale);
}
// Columns end at slightly different heights and the last row of a
// family may not be full. A rectangular boundary alone would let a
// small screen come to rest entirely in the space beyond those tips.
function keepPhotoInSight(view, scale) {
  const { map, pitch, start, middle, origin } = fieldView;
  const px = pitch * scale;
  const cx = middle.x + (view.x - start.x) / pitch,
    cy = middle.y + (view.y - start.y) / pitch;
  const col = clamp(Math.floor(cx / 4.28), 0, map.strips.length - 1);
  const padX = (w * 0.465) / px,
    padY = (h * 0.465) / px;
  const label = origin.leaf ? 0 : -0.125 * ramp(54, 86, px);
  let distance = Infinity,
    dx = 0,
    dy = 0;
  for (let c = Math.max(0, col - 1); c <= Math.min(col + 1, map.strips.length - 1); c++) {
    const strip = map.strips[c];
    const i = sheetAt(strip, cy);
    for (let j = Math.max(0, i - 1); j <= Math.min(i + 1, strip.length - 1); j++) {
      const s = strip[j];
      for (let k = s.lo; k < s.hi; k++) {
        const point = map.position(tips[k]);
        const x = point.x - cx,
          y = point.y + label - cy;
        const a = x - clamp(x, -padX, padX),
          b = y - clamp(y, -padY, padY);
        if (!a && !b) return;
        const d = a * a + b * b;
        if (d < distance) {
          distance = d;
          dx = a;
          dy = b;
        }
      }
    }
  }
  view.x += dx * pitch;
  view.y += dy * pitch;
}
// Once the reader has panned far into the photos, keep the opening on
// its parent branch while the photographs scroll underneath it.
function posterCamera(view) {
  if (!fieldView) return view;
  const k = unit * 2 ** view.z;
  const { start, location } = fieldView;
  const px = location.x + (w / 2 - location.sx) / k,
    py = location.y + (h / 2 - location.sy) / k;
  const drift = Math.max((Math.abs(view.x - px) * k) / w, (Math.abs(view.y - py) * k) / h);
  const back = ramp(0.24, 0.92, drift);
  return {
    z: view.z,
    x: clamp(mix(view.x, px, back), start.x - (0.5 * w) / k, start.x + (0.5 * w) / k),
    y: clamp(mix(view.y, py, back), start.y - (0.5 * h) / k, start.y + (0.5 * h) / k),
  };
}
function fieldState() {
  if (!fieldView || cam.z <= opening) return;
  const { origin, location, virtual, start, middle, pitch } = fieldView;
  const { x, y, sx, sy } = location;
  return {
    id: origin.id,
    subject: fieldView.subject?.id,
    framed: cam.z === fieldView.framedZoom && cam.x === start.x && cam.y === start.y,
    location: { x, y, sx: sx / w, sy: sy / h },
    virtual,
    across: middle.x + (cam.x - start.x) / pitch,
    down: middle.y + (cam.y - start.y) / pitch,
  };
}
// Fit a linked species with its whole plate and shared heading when the
// display permits. Otherwise centre the subject itself.
function frameSubject(f, n) {
  const pos = f.map.position(n),
    s = pos.sheet;
  const fit = Math.min(142, (w - 16) / 4, (h - 20) / s.height);
  const step = Math.max(f.pitch * unit * 2 ** filled, fit);
  f.subject = n;
  f.middle = { x: step * 4 <= w ? s.x + 2 : pos.x, y: step * s.height <= h ? s.y + s.height / 2 : pos.y };
  f.framedZoom = Math.max(filled, Math.log2(step / (f.pitch * unit)));
  return { x: f.start.x, y: f.start.y, z: f.framedZoom };
}
function returnField(saved, z) {
  const at = saved.location;
  const f = setField(names[saved.id], { x: at.x, y: at.y, sx: at.sx * w, sy: at.sy * h }, saved.virtual);
  if (saved.subject) {
    const view = frameSubject(f, names[saved.subject]);
    if (saved.framed) return view;
  }
  const { start, middle, pitch } = f;
  return bound({
    z,
    x: start.x + (saved.across - middle.x) * pitch,
    y: start.y + (saved.down - middle.y) * pitch,
  });
}
function fieldDestination(n, z = 3.36) {
  const { start, middle, map, pitch } = fieldView;
  const cell = map.position(n);
  return { x: start.x + (cell.x - middle.x) * pitch, y: start.y + (cell.y - middle.y) * pitch, z };
}
function clearField() {
  if (fieldView || fieldPins.size) {
    clearTimeout(fieldView?.retry);
    fieldView = null;
    glass.hidden = true;
    plane.replaceChildren();
    plane.remove();
    fieldPins.clear();
    $("indexMap").hidden = true;
    if (fieldFrame) cancelAnimationFrame(fieldFrame);
    fieldFrame = 0;
  }
}
function fieldRoot() {
  return fieldView && cam.z >= 1.27 ? fieldView.root : scope;
}
function fieldLabel(text, italic = false) {
  const key = (italic ? "i" : "n") + text;
  if (galleryText.has(key)) return galleryText.get(key);
  brush.font = (italic ? "italic " : "") + "500 100px 'EB Garamond',Georgia,serif";
  const width = brush.measureText(text).width / 100;
  galleryText.set(key, width);
  return width;
}
function fitSpecies(n) {
  if (n.captionLines) return n.captionLines;
  const name = (n.extinct ? "† " : "") + speciesTitle(n);
  const italic = speciesTitle(n) === n.sci;
  let lines = [name],
    extent = fieldLabel(name, italic);
  if (extent > 6.1) {
    for (let i = 2; i < name.length - 1; i++) {
      if (name[i] !== " " && name[i] !== "-") continue;
      const a = name.slice(0, i + (name[i] === "-" ? 1 : 0)),
        b = name.slice(i + 1);
      const size = Math.max(fieldLabel(a, italic), fieldLabel(b, italic));
      if (size < extent) {
        extent = size;
        lines = [a, b];
      }
    }
  }
  return (n.captionLines = { lines, extent, italic });
}
function fieldHit(n, x, y, width, height, visible, key = n) {
  visible.add(key);
  let p = fieldPins.get(key);
  if (!p) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "specimen";
    el.dataset.id = n.id;
    el.setAttribute(
      "aria-label",
      (n.leaf ? "Read about " : "Explore ") + (n.leaf ? speciesTitle(n) : plainName(n)) + ", " + n.sci,
    );
    plane.append(el);
    p = { n, el };
    fieldPins.set(key, p);
    const { x0, y0, step } = fieldView.geometry;
    el.style.transform =
      "translate(" + ((x - x0) * 100) / step + "px," + ((y - y0) * 100) / step + "px) translate(-50%,-50%)";
    el.style.width = (width * 100) / step + "px";
    el.style.height = (height * 100) / step + "px";
  }
  p.x = x;
  p.y = y;
}
// Fetch larger local crops only after the gesture stops. Keep the sheet
// under each detail until the new photograph is ready to crossfade.
function resolveField() {
  const f = fieldView;
  if (!f?.geometry) return;
  const { step } = f.geometry;
  const sharp = (f.sharp ??= new Map());
  for (const { n } of fieldPins.values()) {
    if (!n.leaf || sharp.has(n)) continue;
    const source = getPreview(n, 0);
    if (!source && !f.retry) {
      f.retry = setTimeout(() => {
        f.recheck = true;
        if (fieldView === f && !flight && !pointers.size) resolveField();
      }, 1900);
    }
    if (!source && !f.recheck) continue;
    if (source && (step < 95 || step * 0.65 * Math.min(2, devicePixelRatio) < source.s * 1.12)) continue;
    const entry = {};
    sharp.set(n, entry);
    readPortrait(n)
      .then(async (info) => {
        if (f !== fieldView || !fieldPins.has(n)) {
          sharp.delete(n);
          return;
        }
        const img = new Image();
        img.src = info.url;
        await img.decode();
        const [x, y] = (focalPoints[n.id] || "50% 50%").split(" ").map((s) => parseFloat(s) / 100);
        const s = Math.min(img.naturalWidth, img.naturalHeight);
        const edge = s / 32;
        Object.assign(entry, {
          img,
          x: (img.naturalWidth - s) * x + edge,
          y: (img.naturalHeight - s) * y + edge,
          s: s - 2 * edge,
          at: performance.now(),
        });
        if (f === fieldView && !flight && !fieldFrame) fieldFrame = requestAnimationFrame(refreshField);
      })
      .catch(() => sharp.delete(n));
  }
  if (sharp.size > 96) for (const n of sharp.keys()) if (!fieldPins.has(n)) sharp.delete(n);
}
function drawField() {
  const f = fieldView;
  if (f && cam.z <= opening && flight?.z > opening) return;
  if (!f || cam.z <= opening || chart.pair) {
    clearField();
    return;
  }
  const { map, middle, origin, start, pitch, root } = f;
  const k = unit * 2 ** cam.z,
    step = pitch * k;
  const open = ramp(opening, 1.58, cam.z);
  const complete = ramp(1.31, filled, cam.z);
  const anchor = screen(start, posterCamera(cam));
  const focusAt = screen(start);
  const textRamp = ramp(54, 86, step);
  const x0 = focusAt.x - middle.x * step,
    y0 = focusAt.y - middle.y * step + (origin.leaf ? 0.125 * textRamp * step : 0);
  const extent = Math.hypot(Math.max(anchor.x, w - anchor.x), Math.max(anchor.y, h - anchor.y));
  const seed = f.virtual ? 0 : Math.min(start.r * k, origin.leaf ? 119 : 135);
  const radius = mix(seed + open * Math.min(w, h) * 0.13, extent + 18, complete);
  const x1 = Math.max(0, anchor.x - radius),
    x2 = Math.min(w, anchor.x + radius);
  const y1 = Math.max(0, anchor.y - radius),
    y2 = Math.min(h, anchor.y + radius);
  f.geometry = { x0, y0, step, radius, anchor };
  plane.style.transform = "translate(" + x0 + "px," + y0 + "px) scale(" + step / 100 + ")";
  const visible = new Set();
  glass.hidden = false;
  brush.clearRect(0, 0, w, h);
  brush.save();
  brush.beginPath();
  brush.arc(anchor.x, anchor.y, radius, 0, Math.PI * 2);
  brush.clip();
  brush.fillStyle = "#102b2f";
  brush.fillRect(0, 0, w, h);
  const on = hovered || focusNode || selection || f.subject;
  const latinRamp = ramp(146, 186, step);
  const size = step * (0.412 - 0.085 * textRamp);
  const highlights = (f.highlights ??= new Map());
  const now = performance.now();
  let pending = false;
  const c0 = Math.max(0, Math.floor((x1 - x0) / step / 4.28));
  const c1 = Math.min(map.strips.length - 1, Math.floor((x2 - x0) / step / 4.28));
  getPreview.beginFrame();
  if (cam.z < filled) for (const p of active.values()) if (!p.loaded) getPreview(p.n, 2 * p.radius);
  for (let c = c0; c <= c1; c++) {
    const strip = map.strips[c];
    for (let j = sheetAt(strip, (y1 - y0) / step); j < strip.length; j++) {
      const s = strip[j],
        x = x0 + s.x * step,
        y = y0 + s.y * step;
      if (y > y2) break;
      const centre = x + step * 2;
      const captionY = y + step * 0.235;
      const g = s.branch;
      const ink = s.ink;
      const label = plainName(g);
      const titleSize = Math.min(Math.max(12, step * 0.31), 23, (step * 3.53) / fieldLabel(label));
      brush.strokeStyle = ink;
      brush.globalAlpha = 0.54;
      brush.lineWidth = 1.35;
      const half = Math.min(step * 1.85, (titleSize * fieldLabel(label)) / 2 + step * 0.14);
      brush.beginPath();
      brush.moveTo(x + step * 0.06, captionY);
      brush.lineTo(centre - half, captionY);
      brush.moveTo(centre + half, captionY);
      brush.lineTo(x + step * 3.94, captionY);
      brush.stroke();
      brush.globalAlpha = 1;
      brush.fillStyle = on === g ? "#ffffff" : ink;
      brush.font = "600 " + titleSize + "px 'EB Garamond',Georgia,serif";
      brush.textAlign = "center";
      brush.textBaseline = "middle";
      brush.fillText(label, centre, captionY, step * 3.72);
      if (
        captionY > 0 &&
        captionY < h &&
        centre > 0 &&
        centre < w &&
        Math.hypot(centre - anchor.x, captionY - anchor.y) < radius - 8 &&
        open > 0.45
      )
        fieldHit(g, centre, captionY, step * 3.7, step * 0.43, visible, s);
      for (let index = s.lo; index < s.hi; index++) {
        const n = tips[index],
          pos = map.position(n);
        const cx = x0 + pos.x * step,
          cy = y0 + pos.y * step;
        if (cx + step * 0.5 < x1 || cx - step * 0.5 > x2 || cy + step * 0.66 < y1 || cy - step * 0.53 > y2)
          continue;
        const gap = radius - Math.hypot(cx - anchor.x, cy - anchor.y);
        if (gap < -step * 0.62) continue;
        const opacity = ramp(-size, size * 0.86, gap) * ramp(0, 0.8, open);
        const r = size;
        const src = getPreview(n, 2 * r);
        const focus = n === on;
        brush.globalAlpha = opacity;
        brush.fillStyle = focus ? "#ffffff" : ink;
        const py = cy - 0.125 * textRamp * step;
        brush.beginPath();
        brush.arc(cx, py, r, 0, Math.PI * 2);
        brush.fill();
        brush.save();
        const photoR = r - clamp(0.03 * r, 0.85, 2.3);
        brush.beginPath();
        brush.arc(cx, py, photoR, 0, Math.PI * 2);
        brush.clip();
        brush.fillStyle = "#244548";
        brush.fillRect(cx - r, py - r, r * 2, r * 2);
        if (src) {
          const { img, x, y, s } = src;
          if (!highlights.has(n)) highlights.set(n, now);
          const fade = reduced.matches ? 1 : ramp(0, 170, now - highlights.get(n));
          if (fade < 1) pending = true;
          brush.globalAlpha = opacity * fade;
          brush.drawImage(img, x, y, s, s, cx - photoR, py - photoR, 2 * photoR, 2 * photoR);
        }
        const detail = f.sharp?.get(n);
        if (detail?.img) {
          const { img, x, y, s, at } = detail;
          const fade = !src || reduced.matches ? 1 : ramp(0, 185, now - at);
          if (fade < 1) pending = true;
          brush.globalAlpha = opacity * fade;
          brush.drawImage(img, x, y, s, s, cx - photoR, py - photoR, 2 * photoR, 2 * photoR);
        }
        brush.restore();
        if (focus) {
          brush.beginPath();
          brush.arc(cx, py, r + 3, 0, Math.PI * 2);
          brush.lineWidth = 2;
          brush.strokeStyle = "#fff4c9";
          brush.stroke();
        }
        if (textRamp > 0.01) {
          const { lines, extent, italic } = fitSpecies(n);
          const fs = Math.min(21, step * 0.153, (step * 0.93) / extent);
          const ty = py + r + step * 0.055 + fs * 0.52;
          brush.fillStyle = focus ? ink : "#fbf6eb";
          brush.globalAlpha = opacity * textRamp;
          brush.font = (italic ? "italic " : "") + "500 " + fs + "px 'EB Garamond',Georgia,serif";
          for (let i = 0; i < lines.length; i++) brush.fillText(lines[i], cx, ty + fs * i, step * 0.95);
          if (!italic && latinRamp > 0) {
            const latinSize = Math.min(16, step * 0.105, (step * 0.95) / fieldLabel(n.sci, true));
            brush.globalAlpha = opacity * latinRamp;
            brush.fillStyle = ink;
            brush.font = "italic 500 " + latinSize + "px 'EB Garamond',Georgia,serif";
            brush.fillText(n.sci, cx, ty + fs * (lines.length - 0.42) + latinSize * 0.64, step * 0.95);
          }
        }
        if (cx >= 0 && cx <= w && py >= 0 && py <= h && gap > 0 && open > 0.45)
          fieldHit(n, cx, cy, step * 0.96, step * 1.08, visible);
      }
    }
  }
  getPreview.endFrame();
  if (open < 1 && !f.virtual) {
    const t = ramp(0.03, 1, open);
    const r = mix(seed, origin.leaf ? size : step * 0.18, t);
    const { x, y } = focusAt;
    brush.globalAlpha = origin.leaf ? 1 : 1 - ramp(0.61, 1, t);
    brush.fillStyle = pigment(origin);
    brush.beginPath();
    brush.arc(x, y, r, 0, Math.PI * 2);
    brush.fill();
    if (origin.leaf) {
      const src = getPreview(origin);
      if (src) {
        brush.beginPath();
        brush.arc(x, y, Math.max(0.5, r - mix(4, 1, t)), 0, Math.PI * 2);
        brush.clip();
        brush.drawImage(src.img, src.x, src.y, src.s, src.s, x - r, y - r, 2 * r, 2 * r);
      }
    } else {
      const label = plainName(origin);
      brush.fillStyle = "#112e31";
      brush.textAlign = "center";
      brush.textBaseline = "middle";
      brush.font = "650 " + Math.min(36, 0.46 * r) + "px system-ui,sans-serif";
      brush.fillText(label, x, y, 1.77 * r);
      // While the group name still covers the centre, it owns the click.
      if (open > 0.45 && t < 0.81 && x >= 0 && x <= w && y >= 0 && y <= h) {
        fieldHit(origin, x, y, 2 * r, 2 * r, visible, f);
        const { style } = fieldPins.get(f).el;
        style.width = style.height = (200 * r) / step + "px";
        style.borderRadius = "50%";
        style.zIndex = 1;
      }
    }
  }
  brush.restore();
  brush.lineWidth = 3;
  brush.strokeStyle = pigment(root);
  brush.globalAlpha = 0.8;
  brush.beginPath();
  brush.arc(anchor.x, anchor.y, Math.max(0, radius - 1.5), 0, Math.PI * 2);
  brush.stroke();
  brush.globalAlpha = 1;
  glass.style.opacity = ramp(0, 0.28, open);
  for (const [n, p] of fieldPins)
    if (!visible.has(n)) {
      p.el.remove();
      fieldPins.delete(n);
    }
  if (open > 0.45 && !plane.isConnected) fieldButtons.append(plane);
  if (open <= 0.45 && plane.isConnected) plane.remove();
  fieldButtons.style.clipPath = "circle(" + radius + "px at " + anchor.x + "px " + anchor.y + "px)";
  if (cam.z < filled)
    for (const p of active.values())
      if (Math.hypot(p.x - anchor.x, p.y - anchor.y) < radius && open > 0.45) p.el.inert = true;
  if (pending && !flight && !fieldFrame) fieldFrame = requestAnimationFrame(refreshField);
  drawIndex(f);
}
function refreshField() {
  fieldFrame = 0;
  if (fieldView) drawField();
}

// A locator for the entire open branch. The outline follows the visible
// rectangle, including at the first and last columns of the largest map.
const locator = $("indexMap"),
  overview = locator.getContext("2d");
let locatorDrag = null;
function drawIndex(f) {
  const {
    map,
    geometry: { x0, y0, step },
  } = f;
  const W = locator.width,
    H = locator.height;
  locator.hidden = cam.z < 2.08 || picking || (map.width * step <= w && map.height * step <= h);
  if (locator.hidden) return;
  locator.style.opacity = ramp(2.08, 2.5, cam.z);
  const sx = W / map.width,
    sy = H / map.height;
  if (!f.index) {
    const bg = document.createElement("canvas");
    bg.width = W;
    bg.height = H;
    const context = bg.getContext("2d");
    context.fillStyle = "#112e31";
    context.fillRect(0, 0, W, H);
    for (const strip of map.strips)
      for (const s of strip) {
        context.fillStyle = s.ink;
        context.fillRect(s.x * sx, s.y * sy, 4 * sx, Math.max(0.85, s.height * sy - 1));
      }
    f.index = bg;
  }
  const x = clamp((-x0 / step) * sx, 0, W - 9),
    y = clamp((-y0 / step) * sy, 0, H - 9);
  const right = clamp(((w - x0) / step) * sx, x + 9, W),
    bottom = clamp(((h - y0) / step) * sy, y + 9, H);
  overview.globalAlpha = 1;
  overview.drawImage(f.index, 0, 0);
  overview.fillStyle = "#08202594";
  overview.beginPath();
  overview.rect(0, 0, W, H);
  overview.rect(x, y, right - x, bottom - y);
  overview.fill("evenodd");
  overview.lineWidth = 5;
  overview.strokeStyle = "#112e31";
  overview.strokeRect(x + 2, y + 2, right - x - 4, bottom - y - 4);
  overview.lineWidth = 2.8;
  overview.strokeStyle = "#fff";
  overview.strokeRect(x + 1.5, y + 1.5, right - x - 3, bottom - y - 3);
}
function indexPoint(e) {
  const { left, top, width, height } = locator.getBoundingClientRect();
  const { map } = fieldView;
  const x = clamp((e.clientX - left) / width, 0, 1) * map.width;
  const strip = map.strips[Math.floor(x / 4.28)];
  const end = strip.at(-1);
  const y = clamp(((e.clientY - top) / height) * map.height, strip[0].y + 0.99, end.y + end.height - 0.84);
  return { x, y, branch: (strip[sheetAt(strip, y)] || strip.at(-1)).branch };
}
function moveIndex(e) {
  if (!fieldView || locator.hidden) return;
  const { x, y, branch } = indexPoint(e);
  if (!locatorDrag) {
    locator.title = "Jump to " + plainName(branch) + " · Drag to move across the collection";
    hovered = branch;
    updateBar();
    return;
  }
  if (locatorDrag.id !== e.pointerId) return;
  const { pitch, start, middle } = fieldView;
  cam = bound({ x: start.x + (x - middle.x) * pitch, y: start.y + (y - middle.y) * pitch, z: cam.z });
  hovered = branch;
  render();
}
locator.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || locatorDrag || !fieldView) return;
  halt();
  checkpoint();
  locatorDrag = { id: e.pointerId };
  locator.setPointerCapture(e.pointerId);
  moveIndex(e);
});
locator.addEventListener("pointermove", moveIndex);
function leaveIndex() {
  if (!locatorDrag && hovered) {
    hovered = null;
    updateBar();
  }
}
locator.addEventListener("pointerleave", leaveIndex);
locator.addEventListener("lostpointercapture", () => {
  locatorDrag = null;
  leaveIndex();
  requestDetail();
});

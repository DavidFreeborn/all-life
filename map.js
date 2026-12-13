"use strict";
const plot = $("plot"),
  canvas = plot.querySelector("canvas"),
  ctx = canvas.getContext("2d"),
  reduced = matchMedia("(prefers-reduced-motion: reduce)"),
  active = new Map();
let cam = { x: 780, y: 420, z: 0 },
  flight,
  frame,
  selection,
  picking,
  scope = life,
  hovered = null,
  highlight = null,
  chart,
  plotLeft,
  plotTop,
  w,
  h,
  unit,
  limit = 3.7,
  focusNode = null;
function homeCamera() {
  return { x: chart?.width / 2 || 780, y: chart?.height / 2 || 420, z: 0 };
}
function compactView() {
  return w / h >= 1.06 && (w < 980 || h < 485);
}
function install(root, narrow, first, pair) {
  chart = makeChart(root, narrow, first, pair, compactView());
  const header = $("chartName");
  header.textContent = root === life ? "The Tree of Life" : plainName(root);
  header.title =
    root === life ? "All life" : header.textContent + " · " + fmt(root.size) + " illustrated species";
  $("brand").setAttribute("aria-label", header.textContent + " · Show all life");
  $("browse").title =
    "Browse all " + fmt(root.size) + " illustrated species" + (root === life ? "" : " in " + plainName(root));
  scope = root;
  letterChart(chart);
  engrave(chart);
  fit();
}
function fit() {
  unit = Math.min(w / chart.width, h / chart.height) * 0.976;
  // Stop once even the small portraits are legible. Beyond that the
  // spacing of two neighbouring forks can exceed the entire screen.
  limit = clamp(Math.log2(4.55 / unit), 2.1, 2.85);
}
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
  const narrow = w / h < 1.06;
  if (!chart || chart.narrow !== narrow || chart.compact !== compactView()) {
    halt();
    install(scope, narrow, chart?.first, highlight);
    if (
      selection?.leaf &&
      !highlight &&
      contains(scope, selection) &&
      (!chart.points.has(selection) || chart.points.get(selection).reveal)
    ) {
      install(scope, narrow, selection);
    }
    cam = homeCamera();
  } else fit();
  if (draw) render();
}
function screen(p) {
  const k = unit * 2 ** cam.z;
  return { x: w / 2 + (p.x - cam.x) * k, y: h / 2 + (p.y - cam.y) * k };
}
function previewReady() {
  for (const p of active.values()) if (!p.loaded) paintPortrait(p);
}
function paintPortrait(p) {
  const { n, crop } = p;
  const cell = getPreview(n);
  if (!cell) return;
  const { img, x, y, s } = cell;
  const style = crop.style;
  style.backgroundImage = "url('" + img.src + "')";
  style.backgroundSize = (img.naturalWidth * 100) / s + "% " + (img.naturalHeight * 100) / s + "%";
  style.backgroundPosition =
    (x * 100) / (img.naturalWidth - s) + "% " + (y * 100) / (img.naturalHeight - s) + "%";
  p.loaded = true;
  crop.classList.add("ready");
}
function pin(point) {
  const { n, text, r, ink } = point;
  const el = document.createElement("button");
  const info = n.leaf ? speciesTitle(n) : plainName(n);
  const labelText = (n.leaf ? "Read about " : n === scope ? "About " : "Explore ") + info;
  el.className = "pin " + (n.leaf ? "portrait" : "hub") + (r <= 10 ? " junction" : "");
  el.dataset.id = n.id;
  el.setAttribute("aria-label", labelText + (info === n.sci ? "" : ", " + n.sci));
  el.title = labelText;
  el.style.setProperty("--tint", ink);
  const cap = document.createElement("span");
  cap.className = "legend";
  const words = (text || "").replaceAll("\n", " ");
  cap.textContent = (n.extinct && text ? "† " : "") + (text || "");
  if (n.leaf && words === n.sci) cap.classList.add("latin");
  const style = n.leaf ? "500 " : "650 ";
  const family = n.leaf ? "'EB Garamond', Georgia, serif" : "system-ui, sans-serif";
  ctx.font = style + "100px " + family;
  const lines = cap.textContent.split("\n");
  const len = Math.max(0.5, ...lines.map((s) => ctx.measureText(s).width / 100));
  const base = n.leaf ? point.site.font : Math.min(r * 0.52, (r * 1.71) / len, (r * 1.42) / lines.length, 24);
  const p = { el, n, cap, base, loaded: !n.leaf, point, lines: lines.length };
  if (n.leaf) {
    const crop = document.createElement("span");
    crop.className = "photo";
    p.crop = crop;
    el.append(crop);
    paintPortrait(p);
    if (!p.loaded)
      setTimeout(() => {
        if (!el.isConnected || p.loaded) return;
        picture(crop, n);
        p.loaded = true;
        crop.classList.add("ready");
      }, 2800);
  }
  el.append(cap);
  if (!n.leaf && text && lines.length <= 2) {
    const hint = document.createElement("span");
    hint.className = "invitation";
    hint.setAttribute("aria-hidden", "true");
    hint.textContent = n === scope ? "Notes ›" : "Explore ›";
    el.append(hint);
    p.hint = hint;
  }
  if (text && words !== n.sci && !n.pair && r >= 20) {
    const latin = document.createElement("em");
    latin.className = "formal";
    latin.textContent = n.sci;
    if (!isItalic(n)) latin.style.fontStyle = "normal";
    ctx.font = "500 100px 'EB Garamond',serif";
    p.formalBase = Math.min(
      base * 0.81,
      (n.leaf ? 158 : r * 1.32) / Math.max(0.5, ctx.measureText(n.sci).width / 100),
    );
    cap.append(latin);
    p.formal = latin;
  }
  $("pins").append(el);
  return p;
}
// Use the small shared sheets throughout a gesture. Request a larger
// crop only for portraits that remain in view after the camera settles.
let detailTimer;
function requestDetail() {
  clearTimeout(detailTimer);
  if (flight || pointers.size) return;
  detailTimer = setTimeout(() => {
    if (flight || pointers.size) return;
    for (const p of active.values()) {
      if (!p.n.leaf || p.bigger || p.el.inert || p.radius <= 46) continue;
      p.bigger = true;
      const image = thumbnail(p.n);
      image.style.transform = "scale(1.06667)";
      image.addEventListener(
        "load",
        () => {
          if (p.el.isConnected) p.crop.replaceChildren(image);
        },
        { once: true },
      );
    }
  }, 200);
}
// Scale determines which details fit. Once the camera rests, complete
// any partial fade without moving a single branch. If the gesture resumes
// mid-fade, interpolate from the last painted value towards the next end.
let fadeFrame, lastScale, lastChart, stoppedAt, settling, unfinished;
function finishDetail(point, key, raw) {
  if (raw === 0 || raw === 1 || reduced.matches) {
    if (point.fades) delete point.fades[key];
    return Math.round(raw);
  }
  const states = (point.fades ??= {});
  const item = (states[key] ??= { raw, value: raw, from: raw });
  if (raw !== item.raw) {
    const remainder = raw < item.raw ? raw / item.raw : (1 - raw) / (1 - item.raw);
    item.from = raw + (item.value - item.raw) * remainder;
    item.raw = raw;
  } else if (!settling) item.from = item.value;
  item.value = mix(item.from, Math.round(raw), settling);
  if (settling < 1 && item.value !== Math.round(raw)) unfinished = true;
  return item.value;
}
function render() {
  const k = unit * 2 ** cam.z,
    track = focusNode || hovered || selection;
  const now = performance.now();
  if (fadeFrame) cancelAnimationFrame(fadeFrame);
  fadeFrame = 0;
  if (lastScale !== k || lastChart !== chart || flight) stoppedAt = now;
  lastChart = chart;
  lastScale = k;
  settling = ramp(55, 210, now - stoppedAt);
  unfinished = false;
  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const visible = new Set();
  const checked = highlight || [];
  const positions = new Map();
  for (const [n, p] of chart.points) {
    const { x, y } = screen(p);
    const inscription =
      p.inscription !== undefined
        ? finishDetail(p, "label", ramp(p.inscription, p.inscription + 0.52, cam.z))
        : 1;
    const d = (p.baseRadius !== undefined ? mix(p.baseRadius, p.r, inscription) : p.r) * k;
    const opacity =
      p.reveal === undefined ? 1 : finishDetail(p, "branch", ramp(p.reveal, p.reveal + 0.31, cam.z));
    positions.set(p, { x, y, d, opacity, inscription });
  }
  for (const [n, p] of chart.points) {
    if (!p.parent || p.inline) continue;
    const { x, y, opacity } = positions.get(p),
      from = positions.get(p.stem || p.parent);
    if (!opacity) continue;
    const onPath = track && contains(n, track);
    const tone = checked.length ? (contains(n, checked[0]) ? "#88dcff" : "#ffb989") : p.ink;
    ctx.strokeStyle = tone;
    ctx.globalAlpha = opacity * (onPath ? 1 : track && !contains(track, n) ? 0.43 : 0.85);
    ctx.lineWidth =
      clamp(
        k *
          (n.leaf
            ? Math.min(2.75, p.r * 0.122)
            : p.parent.n === scope
              ? 10
              : clamp(3 + Math.log10(n.size) * 1.05, 3.4, 9)),
        1.2,
        19,
      ) + (onPath ? 2.3 : 0);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  // Cover the original stem under an emerging name or photograph.
  // This keeps the text clear when a gesture stops part-way through a reveal.
  ctx.fillStyle = "#112e31";
  for (const pos of positions.values()) {
    if (pos.opacity > 0 && pos.opacity < 1) {
      ctx.globalAlpha = Math.min(1, pos.opacity * 2);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, pos.d, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (const [n, point] of chart.points) {
    const { x, y, d, opacity, inscription } = positions.get(point);
    const pad = d + Math.max(150, Math.min(250, k * 185));
    if (!opacity || x < -pad || y < -pad || x > w + pad || y > h + pad) continue;
    visible.add(n);
    let p = active.get(n);
    if (p && p.point !== point) {
      p.el.remove();
      p = null;
    }
    if (!p) {
      p = pin(point);
      active.set(n, p);
    }
    const { el, cap } = p,
      style = el.style;
    p.x = x;
    p.y = y;
    p.alpha = opacity;
    const radius = Math.min(d, n.leaf ? 119 : 135);
    const scale = radius / point.r;
    p.radius = radius;
    style.transform = "translate(" + x + "px," + y + "px) translate(-50%,-50%)";
    style.width = style.height = 2 * radius + "px";
    style.opacity = opacity;
    style.setProperty("--rim", clamp(2.8 * scale, 1.55, 5) + "px");
    const legible = !!point.text && inscription > 0.45;
    const base = p.base * scale;
    if (!n.leaf) cap.style.opacity = inscription;
    const font = n.leaf ? Math.min(base, 27) : Math.min(base, 36);
    if (p.hint)
      p.hint.style.opacity =
        finishDetail(point, "hint", ramp(78, 100, radius) * ramp(0.4, 0.9, cam.z)) * inscription;
    cap.style.fontSize = font + "px";
    if (n.leaf) {
      const [u, v] = vicinity[point.site.side];
      const dx = u * (radius + 0.34 * font),
        dy = v * (radius + 0.34 * font);
      cap.style.transform =
        "translate(" +
        dx +
        "px," +
        dy +
        "px) translate(" +
        Math.sign(u) * 50 +
        "%," +
        Math.sign(v) * 50 +
        "%)";
      cap.style.textAlign = u > 0 ? "left" : u < 0 ? "right" : "center";
      cap.style.opacity = finishDetail(point, "caption", ramp(6.2, 10, base));
    }
    if (p.formal) {
      const alpha = finishDetail(
        point,
        "latin",
        point.r < 20 ? 0 : n.leaf ? ramp(3.1, 3.95, k) * ramp(0.8, 1.35, cam.z) : ramp(1.35, 2.05, scale),
      );
      if (!n.leaf && p.lines > 1) cap.style.fontSize = Math.min(font, radius * (0.55 - 0.13 * alpha)) + "px";
      p.formal.hidden = alpha === 0;
      if (alpha > 0) {
        p.formal.style.fontSize = Math.min(p.formalBase * scale, n.leaf ? 22 : radius * 0.29, 22) + "px";
        p.formal.style.opacity = alpha;
        p.formal.style.height = alpha * 1.17 + "em";
      }
    }
    const onPath = track && contains(n, track);
    el.classList.toggle("selected", n === track);
    el.classList.toggle("route", !!onPath);
    el.classList.toggle("traced", checked.includes(n));
    if (checked.includes(n)) el.dataset.trace = n === checked[0] ? "A" : "B";
    el.inert = opacity < 0.48 || x < 0 || y < 0 || x > w || y > h;
    el.tabIndex = legible ? 0 : -1;
  }
  for (const [n, p] of active)
    if (!visible.has(n)) {
      p.el.remove();
      active.delete(n);
    }
  requestDetail();
  updateBar();
  if (unfinished && !flight) fadeFrame = requestAnimationFrame(render);
}

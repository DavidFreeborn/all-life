"use strict";
let wheelPoint = null,
  wheelMotion = false,
  pivot;
function halt() {
  if (frame) cancelAnimationFrame(frame);
  frame = flight = null;
  wheelMotion = false;
  wheelPoint = null;
  pivot = null;
}
function bound(view) {
  view.z = Math.min(limit, view.z);
  if (view.z < 1e-8) return homeCamera();
  if (fieldView && view.z > opening) {
    fieldBounds(view);
    return view;
  }
  if (fieldView) view = posterCamera(view);
  const k = unit * 2 ** view.z;
  for (const [key, d, len] of [
    ["x", w, chart.width],
    ["y", h, chart.height],
  ]) {
    const radius = Math.min(0.5 * len, 0.5 * d * (1 / unit - 1 / k));
    view[key] = clamp(view[key], len / 2 - radius, len / 2 + radius);
  }
  return view;
}
function restore(next, ms = 390) {
  halt();
  hovered = focusNode = null;
  plot.style.cursor = "";
  const start = { ...cam },
    end = bound({ ...next });
  if (reduced.matches || !ms || (!start.z && !end.z)) {
    cam = end;
    render();
    return;
  }
  const time = performance.now();
  flight = end;
  function animate(now) {
    const t = ramp(0, ms, now - time);
    const z = mix(start.z, end.z, t);
    const ratio = start.z === end.z ? t : (2 ** -z - 2 ** -start.z) / (2 ** -end.z - 2 ** -start.z);
    cam = bound({ z, x: mix(start.x, end.x, ratio), y: mix(start.y, end.y, ratio) });
    if (t < 1) frame = requestAnimationFrame(animate);
    else {
      cam = end;
      halt();
    }
    render();
  }
  frame = requestAnimationFrame(animate);
}
function changeChart(root, first, pair, next, now = false, saved) {
  halt();
  const old = active.get(root);
  const origin = old && { x: old.x, y: old.y };
  hovered = focusNode = null;
  plot.style.cursor = "";
  install(root, w / h < 1.06, first, pair);
  cam = saved ? returnField(saved, next.z) : bound(next || homeCamera());
  render();
  if (usingKeyboard && !now) {
    const el = active.get(root)?.el;
    (el && !el.inert ? el : plot).focus({ preventScroll: true });
  }
  if (!now && !reduced.matches && !saved) {
    const p = active.get(root);
    const delta = origin && p ? { x: origin.x - p.x, y: origin.y - p.y } : { x: 0, y: 0 };
    const initial = "translate(" + delta.x + "px," + delta.y + "px) scale(" + (origin ? 0.45 : 0.9) + ")";
    const key = [
      { transform: initial, opacity: 0.25 },
      { transform: "none", opacity: 1 },
    ];
    for (const el of [canvas, $("pins")]) {
      for (const a of el.getAnimations()) a.cancel();
      el.style.transformOrigin = (p?.x ?? w / 2) + "px " + (p?.y ?? h / 2) + "px";
      el.animate(key, { duration: 370, easing: "cubic-bezier(.2,.76,.28,1)" });
    }
  }
}
function go(n, now = false) {
  if (n.leaf) {
    if (!now && !fieldView && active.has(n) && !active.get(n).el.inert) {
      render();
      return;
    }
    changeChart(n.up, n, null, null, now);
  } else changeChart(n, null, null, null, now);
}
function anchor(view, x, y) {
  const k = unit * 2 ** view.z;
  return { x: view.x + (x - w / 2) / k, y: view.y + (y - h / 2) / k, sx: x, sy: y };
}
function anchored(z, p, x = p.sx, y = p.sy) {
  const k = unit * 2 ** z;
  return bound({ z, x: p.x - (x - w / 2) / k, y: p.y - (y - h / 2) / k });
}
// Each input contributes one finite, smoothly accelerating and braking
// movement. Sample them by time so additional ticks overlap without
// restarting the easing, and a continuous stream has steady speed.
function advance(t) {
  const { steps } = flight;
  let z = flight.z;
  for (let i = steps.length - 1; i >= 0; i--) {
    const { start, ms, delta } = steps[i];
    // A wheel event can arrive just after this frame's timestamp.
    const elapsed = Math.max(1, t - start);
    if (elapsed >= ms) steps.splice(i, 1);
    else z -= delta * (1 - ramp(0, ms, elapsed));
  }
  // A busy browser can miss a frame during image decoding. Bound the
  // catch-up distance, especially while entering or leaving a branch.
  const stride = cam.z > opening && cam.z < filled ? 0.094 : 0.135;
  z = clamp(z, cam.z - stride, cam.z + stride);
  const crossing = fieldView && cam.z > opening && z <= opening;
  cam = anchored(z, pivot);
  if (crossing) pivot = anchor(cam, pivot.sx, pivot.sy);
  const done = !steps.length && z === flight.z;
  if (done) {
    frame = flight = null;
    wheelMotion = false;
  }
  render();
  if (!done) frame = requestAnimationFrame(advance);
  else refreshWheelHover();
}
function zoom(amount, x, y) {
  const fromControl = x === undefined;
  x ??= w / 2;
  y ??= h / 2;
  if (!amount) return;
  if (flight && (!wheelMotion || reduced.matches)) halt();
  let path = flight;
  if (path && amount * (path.z - cam.z) < 0) {
    // Reverse from the last frame the reader saw. If half a notch has
    // appeared, the matching reverse notch should undo exactly that half.
    const span = path.z - path.origin;
    const played = (cam.z - path.origin) / span;
    halt();
    path = { origin: cam.z, z: cam.z, steps: [], retrace: Math.abs(span), played };
  }
  path ??= { origin: cam.z, z: cam.z, steps: [], retrace: 0, played: 1 };
  const undo = Math.min(path.retrace, Math.abs(amount));
  path.retrace -= undo;
  amount -= Math.sign(amount) * undo * (1 - path.played);
  const z = clamp(path.z + amount, 0, limit);
  const delta = z - path.z;
  if (!delta) return;
  hovered = null;
  pivot = anchor(cam, x, y);
  beginField(z, pivot, fromControl);
  if (reduced.matches) {
    cam = anchored(z, pivot);
    render();
    return;
  }
  // Short, fine trackpad inputs follow the fingers closely. A coarse
  // wheel notch or a keyboard step needs more time to cover its distance.
  const ms = Math.min(350, 60 + 330 * Math.abs(delta));
  path.steps.push({ start: performance.now(), ms, delta });
  path.z = z;
  flight = path;
  if (!wheelMotion) {
    wheelMotion = true;
    frame = requestAnimationFrame(advance);
  }
}
function pan(dx, dy) {
  halt();
  if (!cam.z) return;
  const k = unit * 2 ** cam.z;
  cam = bound({ ...cam, x: cam.x + dx / k, y: cam.y + dy / k });
  render();
}
const pointers = new Map();
let dragFrame = 0,
  dragStart,
  pinchStart;
function flushDrag() {
  if (!dragFrame) return;
  cancelAnimationFrame(dragFrame);
  dragFrame = 0;
  const old = dragStart,
    next = gesture();
  if (pointers.size > 1 && old.dist > 1 && next.dist > 1) {
    // Measure the whole gesture, including any distance past the limit.
    // Returning both fingers to their starting positions restores the view.
    pinchStart ??= { z: cam.z, dist: old.dist, pivot: anchor(cam, old.x, old.y) };
    const z = clamp(pinchStart.z + Math.log2(next.dist / pinchStart.dist), 0, limit);
    beginField(z, pinchStart.pivot);
    cam = anchored(z, pinchStart.pivot, next.x, next.y);
    render();
  } else pan(old.x - next.x, old.y - next.y);
}
let dragged = false,
  gestureAt = -Infinity,
  blocked = false;
function gesture() {
  const [a, b = a] = pointers.values();
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dist: Math.hypot(a.x - b.x, a.y - b.y) };
}
function mapEvent(e) {
  return { x: e.clientX - plotLeft, y: e.clientY - plotTop };
}
function ignoreEvent(e) {
  return e.target.closest("aside,#pick");
}
function checkpoint() {
  if (performance.now() - gestureAt > 480) saveState();
  gestureAt = performance.now();
}
plot.addEventListener(
  "wheel",
  (e) => {
    if (ignoreEvent(e)) return;
    if (!e.ctrlKey && (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.5)) {
      if (cam.z > 0) {
        e.preventDefault();
        checkpoint();
        pan((e.deltaX || e.deltaY) * (e.deltaMode ? 18 : 1), 0);
      }
      return;
    }
    if (!e.deltaY) return;
    e.preventDefault();
    if (cam.z === 0 && !flight && e.deltaY > 0) return;
    checkpoint();
    const { x, y } = mapEvent(e);

    const unit = e.deltaMode === 1 ? 0.13 : e.deltaMode === 2 ? 1 : e.ctrlKey ? 0.018 : 0.0032;
    zoom(clamp(-e.deltaY * unit, -1.1, 1.1), x, y);
    wheelPoint = { x, y };
    refreshWheelHover();
  },
  { passive: false },
);
plot.addEventListener("pointerdown", (e) => {
  wheelPoint = null;
  if (ignoreEvent(e) || e.button !== 0) return;
  if (!pointers.size) {
    dragged = false;
    blocked = false;
  }
  flushDrag();
  const p = mapEvent(e);
  pointers.set(e.pointerId, { ...p, initial: p });
  if (pointers.size > 1) {
    pinchStart = null;
    halt();
    dragged = blocked = true;
    checkpoint();
  }
});
plot.addEventListener("pointermove", (e) => {
  const last = pointers.get(e.pointerId);
  if (!last) return;
  const p = mapEvent(e),
    old = gesture();
  if (!dragged && Math.hypot(p.x - last.initial.x, p.y - last.initial.y) < 5) return;
  if (!dragged) {
    halt();
    hovered = null;
    dragged = blocked = true;
    checkpoint();
  }
  plot.setPointerCapture(e.pointerId);
  if (!dragFrame) {
    dragStart = old;
    dragFrame = requestAnimationFrame(flushDrag);
  }
  pointers.set(e.pointerId, p);
});
function upPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  flushDrag();

  pointers.delete(e.pointerId);
  pinchStart = null;
  if (!pointers.size && dragged) {
    gestureAt = performance.now();
    requestDetail();

    setTimeout(() => (blocked = false), 40);
  }
}
window.addEventListener("pointerup", upPointer);
window.addEventListener("pointercancel", upPointer);
plot.addEventListener("click", (e) => {
  if (blocked || ignoreEvent(e)) return;
  const target = e.target.closest("[data-id]");
  const n = names[target?.dataset.id];
  if (!n) {
    if (!picking && selection) hideNotes();
    return;
  }
  if (!n.leaf && !picking && n !== scope) travel(n);
  else select(n);
});
plot.addEventListener("dblclick", (e) => {
  if (ignoreEvent(e) || e.target.closest("[data-id]")) return;
  checkpoint();
  const { x, y } = mapEvent(e);
  zoom(1, x, y);
});
function markHover(n) {
  if (n === hovered) return;
  hovered = n;
  plot.style.cursor = n ? "pointer" : "";
  render();
}
// A wheel gesture can move a different group under a stationary mouse.
// Read it once the chart has settled.

function refreshWheelHover() {
  if (!wheelPoint || flight) return;
  const point = wheelPoint;
  wheelPoint = null;

  const target = document.elementFromPoint(plotLeft + point.x, plotTop + point.y);
  if (!target || !plot.contains(target) || ignoreEvent({ target })) return;
  markHover(names[target.closest("[data-id]")?.dataset.id] || null);
}
plot.addEventListener("pointermove", (e) => {
  if (wheelPoint && e.pointerType === "mouse") wheelPoint = mapEvent(e);
  if (pointers.size || e.pointerType !== "mouse" || flight) return;
  if (focusNode) {
    focusNode = null;
    usingKeyboard = false;
    render();
  }
  const n = ignoreEvent(e) ? null : names[e.target.closest("[data-id]")?.dataset.id];
  markHover(n || null);
});
plot.addEventListener("pointerleave", () => {
  wheelPoint = null;
  if (!flight) markHover(null);
});

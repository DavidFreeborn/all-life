"use strict";
// The camera has one continuous log scale. Wheel events move the target of
// a single damped spring. They never reschedule the start of an animation.
let aim = null,
  wheelPoint = null,
  velocity = 0,
  lastTick = 0,
  wheelMotion = false;
function halt() {
  if (frame) cancelAnimationFrame(frame);
  frame = flight = null;
  aim = null;
  wheelPoint = null;
  velocity = lastTick = 0;
  wheelMotion = false;
}
function zoomFor(loIndex, hiIndex, pixels) {
  let lo = 0,
    hi = limit;
  for (let j = 0; j < 24; j++) {
    const z = (lo + hi) / 2;
    measure(z);
    if (pos(hiIndex) - pos(loIndex) < pixels) lo = z;
    else hi = z;
  }
  return lo;
}
function cameraFor(n, frac = 0.94) {
  const z = zoomFor(n.start, n.end, Math.min(n.size * (tipSpacing - 1), h * frac));
  const i = coord((pos(n.start) + pos(n.end)) / 2);
  geometry();
  return z < 0.001 ? homeCamera() : { z, i, a: n.leaf && w < 720 ? 0.26 : 0.5 };
}
let navigationWindow = null;
function go(n, now = false, range = null) {
  navigationTarget = n;
  navigationWindow = range;
  restore(cameraFor(range || n), now ? 0 : 520);
}
// Keep a nearby destination in the same field of view. For a distant jump,
// choose a scale that fits the gap and pass through it in one curved flight.
function restore(next, ms = 510) {
  halt();
  hovered = null;
  plot.style.cursor = "";
  if (next.z <= 0) next = homeCamera();
  if (!ms || reduced.matches) {
    clearRest();
    cam = { ...next };
    render(true);
    return;
  }
  const start = { ...cam };
  const end = { ...next };
  start.i = coord(h / 2 - oy);
  start.a = 0.5;
  measure(end.z);
  const y = clamp(end.a * h - pos(end.i), h - total - 2, 2);
  end.i = coord(h / 2 - y);
  end.a = 0.5;
  let floor = Math.min(start.z, end.z);
  const gap = () => Math.abs(pos(start.i) - pos(end.i));
  measure(floor);
  const windowSize = h * 0.82;
  if (gap() > windowSize) {
    let bottom = 0,
      top = floor;
    for (let j = 0; j < 17; j++) {
      const middle = (bottom + top) / 2;
      measure(middle);
      if (gap() > windowSize) top = middle;
      else bottom = middle;
    }
    floor = bottom;
  }
  measure(floor);
  geometry();
  const out = start.z - floor,
    into = end.z - floor,
    distance = out + into;
  const duration = Math.min(1580, Math.max(ms * 0.8, 300 + distance * 79));

  const turn = distance === 0 ? 0.5 : out / distance;
  const startTime = performance.now();
  flight = next;
  function animate(t) {
    const f = clamp((t - startTime) / duration, 0, 1);
    if (f >= 1) {
      cam = { ...next };
      halt();
      render();
      return;
    }
    const s = ease(f);
    // Soft absolute value rounds the bottom of a long zoom-out/zoom-in.
    const u = distance * s - out;
    const soft = Math.min(0.85, out * 0.7, into * 0.7);
    const z = floor + (Math.abs(u) < soft ? ((u * u) / soft + soft) / 2 : Math.abs(u));
    measure(z);
    const left = pos(start.i);
    const delta = pos(end.i) - left;
    // Finish centring in screen space before magnifying a small branch.
    let mix = s;
    if (distance > 0.01) {
      const fadeIn = 2 ** (z - start.z),
        fadeOut = 2 ** (z - end.z);
      if (out < 0.01) mix = 1 - (1 - s) / fadeIn;
      else if (into < 0.01) mix = s / fadeOut;
      else mix = ramp(turn - Math.min(turn, 1.6 / distance), turn + Math.min(1 - turn, 1.6 / distance), s);
    }
    const position = left + delta * mix;
    cam = {
      z,
      i: coord(clamp(position, 0, total)),
      a: 0.5,
    };
    render();
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
}
// Store a *world* pivot and its offset, rather than re-reading a moving DOM
// element on every event. Changing the pivot cannot change the current frame.
function pivot(x, y, n) {
  // A specimen can still be part of a compact row. Store its offset
  // from the pointer before the row opens, then follow that very specimen.
  const i = n ? n.centre : pointerIndex(0, y ?? h / 2);
  const current = n && active.get(n);
  if (current && n.leaf) return { x, y, i, a: current.y / h, n };
  return { x, y, i, a: (oy + pos(i)) / h };
}
function applyZoom(z) {
  if (z <= 0) {
    cam = homeCamera();
    return;
  }
  const { i, a, n } = aim;
  cam = { z, i, a };
  if (n) {
    measure(z);
    cam.a += (pos(i) - specimenY(n)) / h;
  }
}
function advance(t) {
  const dt = clamp((t - lastTick) / 1000, 0.001, 0.037);
  lastTick = t;
  const k = 38,
    e = cam.z - flight.z;
  const v = velocity + k * e,
    damping = Math.exp(-k * dt);
  velocity = (velocity - k * v * dt) * damping;
  const next = flight.z + (e + v * dt) * damping;
  const done = Math.abs(next - flight.z) < 0.0005 && Math.abs(velocity) < 0.026;
  applyZoom(done ? flight.z : clamp(next, 0, limit));
  if (done) {
    frame = flight = null;
    velocity = 0;
    wheelMotion = false;
  }
  render();
  if (!done) frame = requestAnimationFrame(advance);
  else refreshWheelHover();
}
function zoom(amount, x, y, finger = false, n = null, shift = 0) {
  if (!amount && !shift) return;
  if (flight && !wheelMotion) halt();
  navigationTarget = null;
  hovered = null;
  plot.style.cursor = "";
  if (
    !aim ||
    (x == null) != (aim.x == null) ||
    (x != null && Math.hypot(aim.x - x, aim.y - y) > 10) ||
    (cam.z === 0 && !flight)
  )
    aim = pivot(x, y, n);
  const origin = flight?.z ?? cam.z;
  const band = bands.find((b) => aim.i < b.hi) || bands.at(-1);
  const max = Math.max(cam.z, Math.log2(tipSpacing / band.base));
  const z = clamp(origin + amount, 0, Math.min(limit, max));
  if (z === origin && !(shift && z > 0)) return;
  if (finger || reduced.matches) {
    if (frame) cancelAnimationFrame(frame);
    flight = frame = null;
    wheelMotion = false;
    velocity = 0;
    if (finger) {
      // Keep one world point between the fingers. Its screen offset can
      // change even at constant separation or at the maximum scale.
      aim.a += shift / h;
    }
    applyZoom(z);
    render();
    return;
  }
  if (velocity * (z - cam.z) < 0) velocity = 0;
  flight = { z, i: aim.i, a: aim.a };
  if (!wheelMotion) {
    wheelMotion = true;
    lastTick = performance.now() - 7;
    frame = requestAnimationFrame(advance);
  }
}
function pan(distance) {
  halt();
  navigationTarget = null;
  if (cam.z < 0.0001) return;
  cam.a = 0.5;
  cam.i = coord(clamp(h / 2 - oy + distance, h / 2 - 2, total - h / 2 + 2));
  render();
}
const pointers = new Map();
let dragFrame = 0,
  dragStart;
function flushDrag() {
  if (!dragFrame) return;
  cancelAnimationFrame(dragFrame);
  dragFrame = 0;
  const old = dragStart,
    next = gesture();
  const shift = next.y - old.y;
  if (pointers.size > 1 && old.dist > 1 && next.dist > 1) {
    const target =
      aim?.n ||
      (!aim &&
        names[
          document.elementFromPoint(old.x + plotLeft, old.y + plotTop)?.closest("[data-id]")?.dataset.id
        ]);
    zoom(Math.log2(next.dist / old.dist), old.x, old.y, true, target?.leaf ? target : null, shift);
    if (aim) {
      aim.x = next.x;
      aim.y = next.y;
    }
  } else pan(-shift);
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
        pan((e.deltaX || e.deltaY) * (e.deltaMode ? 18 : 1));
      }
      return;
    }
    if (!e.deltaY) return;
    e.preventDefault();
    if (cam.z === 0 && !flight && e.deltaY > 0) return;
    checkpoint();
    const { x, y } = mapEvent(e);
    const n = names[e.target.closest("[data-id]")?.dataset.id];
    const unit = e.deltaMode === 1 ? 0.13 : e.deltaMode === 2 ? 1 : e.ctrlKey ? 0.018 : 0.0046;
    zoom(clamp(-e.deltaY * unit, -1.1, 1.1), x, y, false, n && n.leaf ? n : null);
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
  if (pointers.size > 1 && !flight) aim = null;
  pointers.delete(e.pointerId);
  if (!pointers.size && dragged) {
    gestureAt = performance.now();
    completeRows();
    setTimeout(() => (blocked = false), 40);
  }
}
window.addEventListener("pointerup", upPointer);
window.addEventListener("pointercancel", upPointer);
plot.addEventListener("click", (e) => {
  if (blocked || ignoreEvent(e)) return;
  const target = e.target.closest("[data-id]");
  const n = names[target?.dataset.id] || nearFork(mapEvent(e))?.n;
  if (!n) {
    if (!picking && selection) hideNotes();
    return;
  }
  if (!n.leaf && !picking && target?.classList.contains("pin")) travel(n, false, target.range);
  else select(n);
});
plot.addEventListener("dblclick", (e) => {
  if (ignoreEvent(e) || e.target.closest("[data-id]")) return;
  checkpoint();
  const { x, y } = mapEvent(e);
  zoom(1, x, y);
});
function nearFork(pt) {
  return namedForks.find((f) => Math.hypot(f.x - pt.x, f.y - pt.y) < 10);
}
function markHover(n) {
  if (n === hovered) return;
  hovered = n;
  plot.style.cursor = n ? "pointer" : "";
  render();
}
// A wheel gesture can move a different group under a stationary mouse.
// Re-read it once the rows have settled. A tracked species keeps priority
// even if its portrait has spread into another column.
function refreshWheelHover() {
  if (!wheelPoint || flight || settleFrame) return;
  const point = wheelPoint;
  wheelPoint = null;
  if (aim?.n && cam.z > 0) return;
  const target = document.elementFromPoint(plotLeft + point.x, plotTop + point.y);
  if (!target || !plot.contains(target) || ignoreEvent({ target })) return;
  markHover(names[target.closest("[data-id]")?.dataset.id] || nearFork(point)?.n || null);
}
plot.addEventListener("pointermove", (e) => {
  if (wheelPoint && e.pointerType === "mouse") wheelPoint = mapEvent(e);
  if (pointers.size || e.pointerType !== "mouse" || flight) return;
  const n = ignoreEvent(e)
    ? null
    : names[e.target.closest("[data-id]")?.dataset.id] || nearFork(mapEvent(e))?.n;
  markHover(n || null);
});
plot.addEventListener("pointerleave", () => {
  wheelPoint = null;
  if (!flight) markHover(null);
});

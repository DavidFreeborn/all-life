"use strict";
// The camera has one continuous log scale. Wheel events move the target of
// a single damped spring. They never reschedule the start of an animation.
let aim = null,
  velocity = 0,
  lastTick = 0,
  wheelMotion = false;
function halt() {
  if (frame) cancelAnimationFrame(frame);
  frame = flight = null;
  aim = null;
  velocity = lastTick = 0;
  wheelMotion = false;
}
function homeAngle(i) {
  let x = 0,
    sum = 0;
  for (const b of bands) {
    x += b.base * clamp(i - b.lo, 0, b.hi - b.lo);
    sum += b.base * (b.hi - b.lo);
  }
  return (x / sum) * tau - Math.PI / 2;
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
  const bearing =
    circle && cam.z > 0 && screenGap(place(n), focus) < Math.max(w, h) ? cam.a : homeAngle(n.mid);
  const angle = bearing - 0.245 * Math.sin(4 * bearing);
  const viewport = circle ? Math.min(w / Math.abs(Math.sin(angle)), h / Math.abs(Math.cos(angle))) : h;
  const request = viewport * frac;
  const z = zoomFor(n.lo, n.hi, Math.min(n.size * Math.min(117, tipSpacing - 1), request));
  const mid = coord((pos(n.hi) + pos(n.lo)) / 2);
  geometry();
  // Leave the lower part of the phone free for the notes on a search hit.
  const a = circle ? bearing : n.leaf && w < 720 ? 0.3 : 0.5;
  return z < 0.001 ? homeCamera() : { z, i: mid, a };
}
function go(n, now = false) {
  navigationTarget = n;
  restore(cameraFor(n), now ? 0 : 520);
}
// Keep a nearby destination in the same field of view. For a distant jump,
// choose a scale that fits the gap and pass through it in one curved flight.
function restore(next, ms = 510) {
  halt();
  hovered = null;
  plot.style.cursor = "";
  if (next.z <= 0) next = homeCamera();
  if (!ms || reduced.matches) {
    cam = { ...next };
    render(true);
    return;
  }
  const start = { ...cam };
  const fromHome = start.z === 0,
    toHome = next.z === 0;
  if (circle && fromHome) {
    start.i = next.i;
    start.a = homeAngle(next.i);
  }
  const end = toHome && circle ? { i: start.i, z: 0, a: homeAngle(start.i) } : { ...next };
  // Use the coordinate actually at the centre when an edge is clamped.
  if (!circle) {
    start.i = coord(h / 2 - oy);
    start.a = 0.5;
    measure(end.z);
    const y = clamp(end.a * h - pos(end.i), h - total - 9, 9);
    end.i = coord(h / 2 - y);
    end.a = 0.5;
  }
  let floor = Math.min(start.z, end.z);
  const gap = () => screenGap(pos(start.i), pos(end.i));
  measure(floor);
  const windowSize = (circle ? Math.max(w, h) : h) * 0.82;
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
  // Fix the seam crossing once. The shortest arc can change sign as the
  // unequal sectors grow, which would send a flight around the other side.
  const separation = pos(end.i) - pos(start.i);
  const turns = circle ? Math.round(separation / total) : 0;
  geometry();
  const out = start.z - floor,
    into = end.z - floor,
    distance = out + into;
  const duration = Math.min(1580, Math.max(ms * 0.8, 300 + distance * 79));
  const angle = circle ? angleDiff(end.a - start.a) : 0;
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
    const delta = pos(end.i) - left - turns * total;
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
      i: coord(circle ? wrap(position, total) : clamp(position, 0, total)),
      a: start.a + angle * s,
    };
    render();
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
}
// Store a *world* pivot and its offset, rather than re-reading a moving DOM
// element on every event. Changing the pivot cannot change the current frame.
function pivot(x, y, n) {
  const pointer = x != null;
  // At rest the centre of the straight tree varies with the screen size.
  // Start a keyboard or button zoom at the branch actually shown there.
  const centre = () => (circle ? names.insects.mid : coord(h / 2 - oy));
  const i = n ? coord(place(n)) : pointer ? pointerIndex(x, y) : cam.z === 0 ? centre() : cam.i;
  if (!circle) return { x, y, i, a: (oy + pos(i)) / h };
  const a = cam.z === 0 ? homeAngle(i) : cam.a;
  const arc = cam.z === 0 ? 0 : angleDiff((pos(i) - focus) / radius) * radius;
  // Choose the way back to the overview once. Repeating angleDiff as
  // arc / radius grows could reverse the rotation halfway through a zoom.
  const spin = angleDiff(a + arc / radius - homeAngle(i)) - arc / radius;
  return { x, y, i, a, arc, spin, z: cam.z, slide: 0, peak: cam.z };
}
function applyZoom(z) {
  if (z <= 0) {
    cam = homeCamera();
    return;
  }
  let { a, i } = aim;
  if (circle) {
    measure(z);
    // Return any rotation from a pan smoothly to the canonical overview.
    const fade = aim.z > 0 ? ramp(0, Math.min(1.5, aim.z), z) : 1;
    // Fade any movement made during a pinch independently. A stationary
    // midpoint must return to its original angle when the pinch reverses.
    const slide = aim.slide ? aim.slide * ramp(0, Math.min(1.5, aim.peak), z) : 0;
    const offset = aim.arc * fade - radius * aim.spin * (1 - fade) + slide;
    if (offset !== 0) i = coord(wrap(pos(i) - offset, total));
  }
  cam = { z, i, a };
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
      if (circle) {
        aim.slide += shift;
        aim.peak = Math.max(aim.peak, z);
      } else aim.a = (oy + pos(aim.i) + shift) / h;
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
  let next = (circle ? focus : h / 2 - oy) + distance;
  if (!circle) {
    cam.a = 0.5;
    next = clamp(next, h / 2 - 9, total - h / 2 + 9);
  }
  cam.i = coord(circle ? wrap(next, total) : next);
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
  const angle = Math.atan2(old.y - oy, old.x - ox);
  const dx = next.x - old.x,
    dy = next.y - old.y;
  const shift = circle ? dy * Math.cos(angle) - dx * Math.sin(angle) : dy;
  if (pointers.size > 1 && old.dist > 1 && next.dist > 1) {
    zoom(Math.log2(next.dist / old.dist), old.x, old.y, true, null, shift);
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
    zoom(clamp(-e.deltaY * unit, -1.1, 1.1), x, y, false, n && n !== life ? n : null);
  },
  { passive: false },
);
plot.addEventListener("pointerdown", (e) => {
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
  if (!n.leaf && !picking && target?.classList.contains("pin")) travel(n);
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
plot.addEventListener("pointermove", (e) => {
  if (pointers.size || e.pointerType !== "mouse" || flight) return;
  const n = ignoreEvent(e)
    ? null
    : names[e.target.closest("[data-id]")?.dataset.id] || nearFork(mapEvent(e))?.n;
  markHover(n || null);
});
plot.addEventListener("pointerleave", () => {
  if (!flight) markHover(null);
});

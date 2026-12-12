"use strict";
// The camera retains a point on the ordered set of tips. In the straight
// view a is its screen fraction, in the round view it is the bearing.
function halt() {
  if (frame) cancelAnimationFrame(frame);
  frame = null;
  flight = null;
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
function restore(next, ms = 510) {
  halt();
  if (next.z <= 0) next = homeCamera();
  const start = { ...cam };
  hovered = null;
  plot.removeAttribute("title");
  if (!ms || reduced.matches) {
    cam = { ...next };
    render(true);
    return;
  }
  const t0 = performance.now();
  flight = next;
  function animate(t) {
    const f = clamp((t - t0) / ms, 0, 1),
      s = ms <= 220 ? 1 - (1 - f) ** 3 : ease(f);
    const z = start.z + (next.z - start.z) * s;
    measure(z);
    let left = pos(start.i),
      right = pos(next.i);
    let a = start.a + (next.a - start.a) * s;
    if (circle) {
      // Keep the same sector under the pointer as a wheel unfolds.
      let gap = angleDiff(next.a - start.a);
      if (start.z === 0) {
        left = right;
        a = homeAngle(next.i) + angleDiff(next.a - homeAngle(next.i)) * s;
      } else if (next.z === 0) {
        right = left;
        a = start.a + angleDiff(homeAngle(start.i) - start.a) * s;
      } else {
        a = start.a + gap * s;
        right = left + angleDiff((right - left) / radius) * radius;
      }
    } else {
      if (start.z === 0) {
        left = right;
        a = homeAngle(next.i) + angleDiff(next.a - homeAngle(next.i)) * s;
      }
      if (next.z === 0) {
        right = left;
        a = start.a;
      }
    }
    const tPos = left + (right - left) * s;
    cam = f === 1 ? next : { z, i: coord(circle ? wrap(tPos, total) : tPos), a };
    render();
    if (f < 1) frame = requestAnimationFrame(animate);
    else halt();
  }
  frame = requestAnimationFrame(animate);
}
function cameraFor(n, frac = 1.04) {
  const request = n.leaf ? 108 : (circle ? Math.min(h, w) : h) * frac;
  let lo = 0,
    hi = limit;
  for (let i = 0; i < 22; i++) {
    const z = (lo + hi) / 2;
    measure(z);
    if (pos(n.hi) - pos(n.lo) < Math.min(n.size * 113, request)) lo = z;
    else hi = z;
  }
  const mid = coord((pos(n.hi) + pos(n.lo)) / 2);
  geometry();
  const a = circle
    ? active.has(n) && cam.z > 0
      ? cam.a + angleDiff((pos(mid) - focus) / radius)
      : homeAngle(mid)
    : 0.5;
  return lo < 0.002 ? homeCamera() : { z: lo, i: mid, a };
}
function go(n, now = false) {
  navigationGroup = n.leaf ? n.up : n;
  const dest = cameraFor(n);
  // For long journeys first pull back until both positions share a frame.
  const distant = cam.z > 2 && dest.z > 2 && screenGap(pos(cam.i), pos(dest.i)) > 2 * Math.max(w, h);
  if (distant && !now && !reduced.matches) {
    restore(homeCamera(), 310);
    const travelling = flight;
    const exit = () => {
      if (flight === travelling) requestAnimationFrame(exit);
      else if (cam.z === 0 && !flight) restore(dest, 535);
    };
    requestAnimationFrame(exit);
  } else restore(dest, now ? 0 : clamp(310 + Math.abs(dest.z - cam.z) * 48, 340, 820));
}
function zoom(amount, x, y, finger = false) {
  navigationGroup = null;
  const origin = finger ? cam : flight || cam;
  let i = cam.i,
    a = cam.a;
  if (x == null && cam.z === 0) {
    i = names.insects.mid;
    a = circle ? homeAngle(i) : 0.5;
  } else if (x != null) {
    i = pointerIndex(x, y);
    if (circle) {
      const delta = angleDiff(Math.atan2(y - oy, x - ox) - cam.a);
      a = cam.a + delta;
      if (cam.z > 0) {
        // Choosing a new pivot must not rotate the entire tree.
        a = cam.a + delta * clamp(r0 / radius, 0, 1);
      }
    } else a = clamp(y / h, 0.01, 0.99);
  }
  if (finger) {
    aim = null;
  } else if (x != null) {
    if (aim && Math.hypot(x - aim.x, y - aim.y) < 28) {
      i = aim.i;
      a = aim.a;
    } else aim = { x, y, i, a, time: performance.now() };
  }
  let z = clamp(origin.z + amount, 0, limit);
  if (amount > 0) {
    const b = bands.find((b) => i <= b.hi);
    z = Math.max(cam.z, Math.min(z, Math.log2(128 / b.base)));
  }
  if (z <= 0.001) {
    aim = null;
    restore(homeCamera(), finger ? 0 : 220);
    return;
  }
  restore({ i, a, z }, finger ? 0 : 200);
}
function pan(distance) {
  halt();
  aim = null;
  navigationGroup = null;
  if (cam.z < 0.001) return;
  let center = focus;
  if (!circle) {
    cam.a = 0.5;
    center = h * 0.5 - oy;
  }
  let next = center + distance;
  if (!circle) next = clamp(next, h / 2 - 9, total - h / 2 + 9);
  cam.i = coord(circle ? wrap(next, total) : next);
  render();
}
const pointers = new Map();
let aim = null;
let dragged = false,
  gestureAt = 0,
  blocked = false;
function gesture() {
  const p = [...pointers.values()],
    a = p[0],
    b = p[1] || a;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dist: Math.hypot(a.x - b.x, a.y - b.y) };
}
function mapEvent(e) {
  const r = plot.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function ignoreEvent(e) {
  return e.target.closest("aside,#pick");
}
function checkpoint() {
  if (performance.now() - gestureAt > 480) {
    saveState();
    aim = null;
  }
  gestureAt = performance.now();
}
plot.addEventListener(
  "wheel",
  (e) => {
    if (ignoreEvent(e) || (e.ctrlKey && !e.deltaY)) return;
    e.preventDefault();
    checkpoint();
    let { x, y } = mapEvent(e);
    const pin = e.target.closest(".pin");
    if (pin && (!aim || performance.now() - aim.time > 450)) {
      const rect = pin.getBoundingClientRect();
      x = rect.x + rect.width / 2;
      y = rect.y - plot.getBoundingClientRect().top + rect.height / 2;
    }
    if (cam.z === 0 && e.deltaY > 0) return;
    zoom(clamp(-e.deltaY * (e.deltaMode ? 0.13 : e.ctrlKey ? 0.018 : 0.0046), -1.13, 1.13), x, y);
  },
  { passive: false },
);
plot.addEventListener("pointerdown", (e) => {
  if (ignoreEvent(e) || e.button !== 0) return;
  if (!pointers.size) {
    dragged = false;
    blocked = false;
    aim = null;
  }
  const p = mapEvent(e);
  pointers.set(e.pointerId, { ...p, initial: p });
  if (pointers.size > 1) {
    dragged = true;
    blocked = true;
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
    hovered = null;
    dragged = true;
    blocked = true;
    checkpoint();
  }
  plot.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, p);
  const next = gesture();
  if (pointers.size > 1 && old.dist > 1 && next.dist > 1) {
    zoom(Math.log2(next.dist / old.dist), next.x, next.y, true);
  } else {
    const angle = Math.atan2(old.y - oy, old.x - ox);
    const dx = next.x - old.x,
      dy = next.y - old.y;
    const delta = dx * Math.sin(angle) - dy * Math.cos(angle);
    pan(circle ? delta : -dy);
  }
});
function upPointer(e) {
  pointers.delete(e.pointerId);
  if (pointers.size === 0 && dragged) {
    gestureAt = performance.now();
    setTimeout(() => (blocked = false), 30);
  }
}
window.addEventListener("pointerup", upPointer);
window.addEventListener("pointercancel", upPointer);
plot.addEventListener("click", (e) => {
  if (blocked || ignoreEvent(e)) return;
  const pt = mapEvent(e);
  const n = names[e.target.closest("[data-id]")?.dataset.id] || nearFork(pt)?.n;
  if (n) {
    if (e.detail === 2 && !n.leaf && !picking) travel(n);
    else select(n);
  } else if (!picking && selection) hideNotes();
});
plot.addEventListener("dblclick", (e) => {
  if (ignoreEvent(e) || e.target.closest("[data-id]")) return;
  checkpoint();
  const { x, y } = mapEvent(e);
  zoom(1, x, y);
});

function nearFork(pt) {
  return namedForks.find((f) => Math.hypot(f.x - pt.x, f.y - pt.y) < 9);
}
function markHover(n) {
  if (n === hovered) return;
  hovered = n;
  plot.title = n ? n.name + " · " + (n.leaf ? n.sci : line(n)) : "";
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

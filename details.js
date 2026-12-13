"use strict";
// Add genuine smaller branches to areas of paper between the main stems.
// Coordinates, ancestry and lettering are resolved before the first frame.
// Magnification only changes their apparent size and visibility.
function lineDistance(p, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
}
function crosses(a, b, c, d) {
  const sign = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return sign(a, b, c) * sign(a, b, d) < 0 && sign(c, d, a) * sign(c, d, b) < 0;
}
function engrave(scene) {
  if (scene.pair) return;
  const { points, boxes, width, height } = scene;
  const nodes = [...points.values()];
  const inside = (x, y, r) => x > r + 2 && y > r + 2 && x < width - r - 2 && y < height - r - 2;
  // A name inserted on a long stem inherits that stem's geometry. Never
  // promote an ancestor to a sibling just to fill a space on the page.

  for (const child of nodes.slice()) {
    const parent = child.parent;
    if (!parent) continue;
    const distance = Math.hypot(child.x - parent.x, child.y - parent.y);
    const space = distance - parent.r - child.r;
    if (space < 34) continue;
    const chain = [];
    for (let k = child.n.up; k && k !== parent.n; k = k.up) {
      if (points.has(k) || k.pair) continue;
      if (parent.kids.some((s) => s !== child && contains(k, s.n))) continue;
      const word = plainName(k);
      const score =
        (familiarNames[k.id] ? 40 : 0) +
        (k.added ? 0 : 9) +
        (["Family", "Genus", "Order"].includes(rankOf(k)) ? 12 : 0) -
        word.length * 0.6;
      chain.push({ k, score });
    }
    if (!chain.length) continue;
    const n = chain.sort((a, b) => b.score - a.score)[0].k;
    const r = clamp((space - 8) * 0.33, 9, scene.narrow ? 27 : 31);
    for (const f of [0.5, 0.34, 0.66]) {
      const t = (parent.r + r + 4 + (space - 2 * r - 8) * f) / distance;
      const x = mix(parent.x, child.x, t),
        y = mix(parent.y, child.y, t);
      const p = {
        x,
        y,
        r,
        n,
        parent,
        text: wrapWords(plainName(n), 11),
        kids: [child],
        ink: pigment(n),
        reveal: r >= 25 ? 0.21 : r >= 16 ? 0.58 : 1.24,
      };
      if (!inside(x, y, r) || boxes.some((b) => distanceToPoint(p, b) < r + 4)) continue;
      if (nodes.some((q) => q !== child && q !== parent && Math.hypot(q.x - x, q.y - y) < r + q.r + 4))
        continue;
      if (nodes.some((q) => q.parent && q !== child && lineDistance(p, q, q.parent) < r + 3)) continue;
      parent.kids[parent.kids.indexOf(child)] = p;
      // The original stem stays complete, including during the fade.
      child.stem = parent;
      child.parent = p;
      p.inline = true;
      points.set(n, p);
      nodes.push(p);
      break;
    }
  }
  // Even the small junctions on the overview can be read at close range.
  for (const p of nodes) {
    if (p.text || p.n.leaf || p.n.pair) continue;
    let room = Math.min(19, p.x, p.y, width - p.x, height - p.y);
    for (const b of boxes) room = Math.min(room, distanceToPoint(p, b) - 4);
    for (const q of nodes) {
      if (q === p) continue;
      room = Math.min(room, Math.hypot(p.x - q.x, p.y - q.y) - q.r - 4);
      if (q.parent && q.parent !== p) room = Math.min(room, lineDistance(p, q, q.parent) - 4);
    }
    if (room >= 10) {
      p.baseRadius = p.r;
      p.r = room;
      p.text = wrapWords(plainName(p.n), 11);
      p.inscription = room > 15 ? 0.67 : 1.48;
    }
  }
  const dr = Math.SQRT1_2,
    dirs = [
      [0, -1],
      [1, 0],
      [-1, 0],
      [0, 1],
      [dr, -dr],
      [-dr, -dr],
      [dr, dr],
      [-dr, dr],
    ];
  const hosts = nodes.filter((p) => !p.n.leaf).sort((a, b) => a.r - b.r);
  for (const r of [13, 7.25]) {
    const baseReveal = r > 10 ? 0.59 : 1.55;
    const allowance = r > 10 ? 2 : 3;
    for (const hub of hosts) {
      // A short overview can collapse a common stem into the named circle
      // below it. Keep all new tips within that same shared branch.
      const base = hub.kids.length > 1 ? hub.kids.map((q) => q.n).reduce(shared) : hub.n;
      const children = base.kids.filter((n) => !hub.kids.some((q) => contains(n, q.n) || contains(q.n, n)));
      if (!children.length) continue;
      const candidates = children
        .map((n) => n.rep)
        .filter((n) => n && !points.has(n))
        .sort((a, b) => (preferred.get(b) || 0) - (preferred.get(a) || 0) || b.weight - a.weight);
      for (let i = 0; i < Math.min(allowance, candidates.length); i++) {
        const n = candidates[i],
          text = wrapWords(speciesTitle(n), 17);
        const len = measureInk((n.extinct ? "† " : "") + text, text.replaceAll("\n", " ") === n.sci);
        const font = Math.min(r * 0.765, (r * 5.75) / len);
        const parent = hub;
        let added = false;
        for (const gap of [r * 3.1, r * 4.65, r * 2.22]) {
          if (added) break;
          for (const [u, v] of dirs) {
            const x = hub.x + (hub.r + gap) * u,
              y = hub.y + (hub.r + gap) * v;
            if (!inside(x, y, r)) continue;
            const leaf = { x, y, n, text, r, parent, ink: pigment(n), kids: [] };
            if (nodes.some((p) => Math.hypot(x - p.x, y - p.y) < r + p.r + 4)) continue;
            if (boxes.some((b) => distanceToPoint(leaf, b) < r + 3 || lineHits(hub, leaf, b, 2))) continue;
            if (
              nodes.some(
                (p) =>
                  (p !== hub && lineDistance(p, hub, leaf) < p.r + 3) ||
                  (p.parent &&
                    (lineDistance(leaf, p, p.parent) < r + 4 ||
                      (p !== hub && p.parent !== hub && crosses(leaf, hub, p, p.parent)))),
              )
            )
              continue;
            const options = [u > 0 ? "r" : u < 0 ? "l" : v < 0 ? "t" : "b", "t", "b", "r", "l"];
            for (const side of options) {
              const box = captionSite(
                leaf,
                side,
                font,
                len * font + 1,
                font * text.split("\n").length * 1.06 + 1,
              );
              if (box.x < 2 || box.y < 2 || box.a > width - 2 || box.b > height - 2) continue;
              if (lineHits(hub, leaf, box, 2) || boxes.some((b) => overlap(box, b, 3))) continue;
              if (
                nodes.some(
                  (p) => distanceToPoint(p, box) < p.r + 3 || (p.parent && lineHits(p, p.parent, box, 2)),
                )
              )
                continue;
              leaf.site = { box, side, font };
              leaf.side = side;
              leaf.reveal = Math.max(baseReveal, (hub.reveal ?? hub.inscription ?? -1) + 0.31);
              boxes.push(box);
              hub.kids.push(leaf);
              nodes.push(leaf);
              points.set(n, leaf);
              added = true;
              break;
            }
            if (added) break;
          }
        }
        if (!added) break;
      }
    }
  }
}

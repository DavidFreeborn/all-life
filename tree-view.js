"use strict";
// The visible tips are fixed for a view. Panning, zooming and hover never
// change this list. Suppress unary chains, but retain the named forks.
const overviews = {
  life: "bacteria halo sar green fungi cnidaria arthropods rayfins mammals triceratops-horridus birds",
  archaea: "halo methano amoebae sar green fungi arthropods mammals birds",
  asgard: "promethearchaeum-syntrophicum amoebae sar green fungi arthropods mammals birds",
  eukaryotes: "amoebae euglena-gracilis sar red green fungi cnidaria arthropods rayfins mammals birds",
  animals:
    "sponges jellies cnidaria molluscs trilobites insects rayfins amphibians mammals ornithischia birds",
  bilateria: "molluscs annelids trilobites insects echino rayfins amphibians mammals ornithischia birds",
  vertebrates:
    "jawless cartilage rayfins tiktaalik-roseae amphibians mammals lepido turtles crocs ornithischia birds",
  amniotes:
    "dimetrodon-grandis lystrosaurus-murrayi mammals lepido turtles crocs pterosaurs ornithischia sauropods tyrants birds",
  reptiles:
    "ichthyosaurus-communis plesiosaurus-dolichodeirus lepido turtles crocs pterosaurs ornithischia sauropods tyrants birds",
  archosaurs:
    "crocs pterosaurs armoured horned ornithopods sauropods allosaurus-fragilis tyrants raptors archaeopteryx-lithographica birds",
  dinosaurs:
    "armoured horned ornithopods sauropods carnotaurus-sastrei spinosaurus-aegyptiacus allosaurus-fragilis tyrants raptors archaeopteryx-lithographica birds",
  mammals:
    "monotremes marsupials proboscidea sirenians xenarthra rodents primates bats odd even carnivora",
  primates:
    "lemurs americanmonkeys monkeys pongo-abelii gorilla-gorilla pan australopithecus-afarensis homo-erectus homo-floresiensis homo-neanderthalensis homo-sapiens",
  arthropods:
    "trilobites chelicerates myriapods malacostraca dragonflies poly hemiptera hymenoptera beetles flies lepidoptera",
  land: "bryophytes rhynia-gwynne-vaughanii lycophytes ferns gymno magnoliids monocots rosids asterids caryophyllales",
};
const circleHome =
  "bacteria halo brown ferns flowers fungi cnidaria molluscs trilobites insects echino rayfins amphibians turtles ornithischia birds mammals";
const has = (n, up) => n.path.includes(up);
const lca = (a, b) => a.path.findLast((n) => has(b, n));
function compact(tips) {
  const build = (arr) => {
    let n = arr.reduce(lca);
    const bins = new Map();
    if (!arr.includes(n))
      for (const tip of arr) {
        const child = tip.path[n.path.length];
        if (!bins.has(child)) bins.set(child, []);
        bins.get(child).push(tip);
      }
    const children = [...bins.values()].map(build);
    return { n, children, depth: children.length ? 1 + Math.max(...children.map((k) => k.depth)) : 0 };
  };
  return build([...new Set(tips)]);
}
function overview(n, limit, ring) {
  const selected = (
    n === life && ring
      ? limit < 10
        ? "bacteria halo green fungi insects birds mammals"
        : circleHome
      : overviews[n.id]
  )
    ?.split(" ")
    .map((id) => names[id])
    .filter((t) => t && has(t, n));
  if (selected && selected.length >= limit - 2) {
    const result = selected.slice();
    if (n === life && !ring && limit <= 8)
      return (
        limit === 6
          ? "bacteria green fungi mammals triceratops-horridus birds"
          : limit === 7
            ? "bacteria green fungi arthropods mammals triceratops-horridus birds"
            : "bacteria halo green fungi arthropods mammals triceratops-horridus birds"
      )
        .split(" ")
        .map((k) => names[k]);
    const optional =
      "echino euglena-gracilis brown red jellies cnidaria armoured lystrosaurus-murrayi carnotaurus-sastrei sirenians bats methano trilobites insects poly sponges trueferns pterosaurs odd amoebae".split(
        " ",
      );
    while (result.length > limit) {
      const id = optional.find((k) => result.includes(names[k]));
      if (id) result.splice(result.indexOf(names[id]), 1);
      else result.splice(Math.floor(result.length * 0.6), 1);
    }
    return result;
  }
  let result = [...n.kids];
  while (result.length < limit) {
    const expand = result
      .filter((k) => !k.leaf && k.kids.length + result.length - 1 <= limit)
      .sort((a, b) => Math.sqrt(b.size) / b.kids.length - Math.sqrt(a.size) / a.kids.length)[0];
    if (!expand) break;
    result.splice(result.indexOf(expand), 1, ...expand.kids);
  }
  return result.length ? result : [n];
}
function comparisonTips(a, b, limit, ring) {
  const m = lca(a, b);
  // Choose actual side branches. Keep both focal species near the middle and
  // include a wider relative so the location of the shared fork is visible.
  const beside = (from, to, banned) => {
    const route = to.path.slice(to.path.indexOf(from), -1),
      out = [];
    for (const n of route) {
      const choices = n.kids.filter((k) => !has(to, k) && !has(banned, k));
      if (choices.length) out.push(choices.sort((u, v) => v.size - u.size)[0]);
    }
    return out;
  };
  const outside = beside(life, m, m),
    shared = m.kids.filter((k) => !has(a, k) && !has(b, k));
  const left = beside(m, a, b),
    right = beside(m, b, a);
  const sample = (list, count) => {
    if (list.length <= count) return list;
    if (count < 2) return count ? [list.at(-1)] : [];
    return Array.from(
      { length: count },
      (_, i) => list[Math.round((i * (list.length - 1)) / (count - 1))],
    );
  };
  const space = limit - 2;
  const take = Math.max(
    space > 4 ? 2 : 1,
    space - left.length - right.length - Math.min(1, shared.length),
  );
  const out = sample(outside, Math.min(take, space));
  const other = sample(shared, space - out.length > 1 ? 1 : 0);
  const room = space - out.length - other.length;
  const l = sample(left, Math.max(room - right.length, Math.ceil(room / 2)));
  const r = sample(right, room - l.length);
  return [...out, ...l, a, b, ...r.reverse(), ...other];
}
function homeWithSelected(n, scope, max) {
  let group = scope || n.up;
  if (!scope) while (group.up && group.up.size <= max) group = group.up;
  let tips = overview(group, max, false);
  const avoid = tips.find((t) => has(n, t));
  if (avoid) tips.splice(tips.indexOf(avoid), 1, n);
  else tips.push(n);
  return tips;
}
const terse = {
  life: "Life",
  eukaryotes: "Eukaryotes",
  archaea: "Archaea",
  opis: "Opisthokonts",
  animals: "Animals",
  bilateria: "Bilaterians",
  bony: "Bony vertebrates",
  lobe: "Lobe fins",
  amniotes: "Amniotes",
  dinosaurs: "Dinosaurs",
  archosaurs: "Archosaurs",
  vertebrates: "Vertebrates",
  tetrapods: "Tetrapods",
  coelurosaurs: "Coelurosaurs",
  neanderkin: "Human line",
  hominini: "Hominini",
  elephantini: "Elephantini",
  holo: "Holozoans",
  arthropods: "Arthropods",
  ornithodira: "Ornithodira",
  euarch: "Euarchontoglires",
  whalehippo: "Whales & hippos",
  flowers: "Flowering plants",
  placentals: "Placentals",
  proto: "Protostomes",
  theropods: "Theropods",
  archaeplastida: "Archaeplastida",
  greatapes: "Great apes",
  synapsids: "Synapsids",
  birds: "Birds",
  paraves: "Paraves",
  land: "Land plants",
  mandibles: "Mandibulates",
  ceph: "Cephalopods",
  apes: "Apes",
  pan: "Pan",
};
const fmtName = (n) =>
  terse[n.id] || (n.name.length <= 16 || n.sci.length > n.name.length ? title(n) : n.sci);
const pairTones = ["#086994", "#ac471c"],
  trunkTone = "#125541";
function pathType(n) {
  if (!pair) return chosen && has(chosen, n) ? "trace" : "regular";
  return has(pair[0], n) ? (has(pair[1], n) ? "shared" : "first") : has(pair[1], n) ? "second" : "quiet";
}
const toneOf = (type, n) =>
  ({ first: pairTones[0], second: pairTones[1], shared: trunkTone, trace: trunkTone, quiet: "#a1a99d" })[
    type
  ] || n.colour;
function connector(x, y, X, Y, samples, maxSpan) {
  const span = Math.min(maxSpan, X - x);
  const reach = span * 0.78;
  const dx = reach * 0.31;
  for (let i = 0; i <= 40; i++) {
    const t = i / 40,
      u = 1 - t;
    samples.push([x + 3 * u * t * dx + t * t * t * reach, y + (3 * u * t * t + t * t * t) * (Y - y)]);
  }
  for (let px = x + reach; px < X; px += 4) samples.push([px, Y]);
  return `M${x} ${y} C${x + dx} ${y} ${x + dx} ${Y} ${x + reach} ${Y} H${X}`;
}
function fan(x, y, a, b, r, R, sy) {
  const pt = (angle, distance) =>
    [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance * sy].join(" ");
  return `M${pt(a, r)}${r > 0 ? "A" + r + " " + r * sy + " 0 " + (Math.abs(a - b) > Math.PI ? 1 : 0) + " " + (b > a ? 1 : 0) + " " + pt(b, r) : ""}L${pt(b, R)}`;
}
function chart() {
  const w = plot.clientWidth,
    h = plot.clientHeight;
  if (!w || !h) return;
  const small = w < 540,
    ring = mode === "circle";
  const limit = ring
    ? small
      ? 7
      : w < 780
        ? 10
        : clamp(Math.floor(h / 40), 10, 17)
    : clamp(Math.floor((h - 4) / (small ? 51 : 57)), small ? 6 : 7, 11);
  const tips = pair
    ? comparisonTips(...pair, Math.min(small ? 6 : 9, limit), ring)
    : sheet
      ? sheet.tips
      : chosen
        ? homeWithSelected(chosen, root, limit)
        : overview(root, limit, ring);
  let tree = compact(tips);
  if (root !== tree.n && !pair && !chosen && has(tree.n, root))
    tree = { n: root, children: [tree], depth: tree.depth + 1 };
  const tipCount = tips.length;
  let line = [],
    text = [],
    tipsHtml = [],
    markers = [],
    idx = 0;
  const row = (h - 16) / tipCount;
  const size = ring
    ? Math.min(small ? 40 : 65, ((h - 18) / Math.ceil(tipCount / 2)) * 0.84, w * (small ? 0.11 : 0.062))
    : Math.min(small ? 43 : 67, row * 0.83);
  const tipWidth = ring
    ? small
      ? clamp(60, w * 0.208, 96)
      : Math.min(182, w * 0.191)
    : small
      ? Math.max(142, w * 0.46)
      : Math.min(282, w * 0.31);
  const end = w - tipWidth - 13,
    left = small ? 16 : Math.max(42, w * 0.054);
  const step = (end - left) / Math.max(tree.depth, 1);
  const cx = w / 2,
    cy = h / 2,
    R = Math.min((w - 2 * tipWidth - size - 18) / 2, (h - size - 26) / 2);
  const radY = small ? Math.min(R * 1.78, (h - size - 17) / 2) : R;
  const half = Math.ceil(tipCount / 2);
  function theta(i) {
    const cnt = i < half ? half : tipCount - half;
    const y = cnt === 1 ? 0 : ((i < half ? i : tipCount - i - 1) / (cnt - 1)) * 2 - 1;
    const maxY = Math.sqrt(1 - Math.min(0.75, ((size * 0.61) / R) ** 2));
    const a = Math.asin(y * Math.min(maxY, cnt > 3 ? 0.965 : 0.9));
    return i < half ? a : Math.PI - a;
  }
  const positions = [],
    inner = [],
    terminals = [];
  function position(t, level) {
    const { n, children: k } = t;
    t.type = pathType(n);
    t.tone = toneOf(t.type, n);
    t.level = level;
    if (!k.length) {
      t.index = idx++;
      t.y = 8 + row * (t.index + 0.5);
      t.x = end;
      t.a = theta(t.index);
      t.r = R;
      terminals.push(t);
    } else {
      k.forEach((c) => position(c, level + 1));
      t.y = (k[0].y + k.at(-1).y) / 2;
      t.x = left + level * step;
      t.a = (k[0].a + k.at(-1).a) / 2;
      t.r = (level * (R - size * 0.7)) / (tree.depth + 0.4);
      if (level > 0) t.r += Math.min(R * 0.08, 25);
      inner.push(t);
    }
    if (ring) {
      t.x = cx + Math.cos(t.a) * t.r;
      t.y = cy + (Math.sin(t.a) * t.r * radY) / R;
    }
    positions.push(t);
  }
  position(tree, 0);
  const m = pair ? lca(...pair) : null;
  const textSize = small ? 12 : clamp(Math.min(row * 0.285, w / 53), 14, 19);
  const leafSize = small ? 15 : clamp(Math.min(row * 0.345, w / 43), 16, 23);
  const placed = [],
    samples = [];
  const truncateStyle = `--ts:${leafSize}px;--is:${size}px`;
  for (const t of positions) {
    const { n, x, y, tone, type, children } = t;
    const active = n === m || n === chosen || pair?.includes(n);
    const data = `data-node="${n.id}" data-kind="${type}"`;
    const cls = active ? " active" : "";
    for (const child of children) {
      const path = ring
        ? fan(cx, cy, t.a, child.a, t.r, child.r, radY / R)
        : connector(
            x,
            y,
            child.x,
            child.y,
            samples,
            children
              .filter((c) => (c.y - y) * (child.y - y) > 0)
              .reduce((v, c) => Math.min(v, c.x - x), child.x - x),
          );
      line.push({
        priority: { quiet: 0, regular: 1, shared: 3 }[child.type] ?? 2,
        svg: `<g data-edge="${child.n.id}" class="edge ${child.type}" style="--stroke:${child.tone}"><path class="stem" d="${path}"/><path class="touch" d="${path}"/></g>`,
      });
    }
    if (!children.length) {
      const dir = ring && x < cx ? " left" : "";
      const side = dir ? -1 : 1;
      const label = displayName(n);
      let detail = n.leaf
        ? n.extinct
          ? n.source?.period || (!small && n.interval?.length < 22 ? n.interval : "Extinct")
          : n.name !== n.sci
            ? n.sci
            : ""
        : n.total !== undefined
          ? number(n)
          : "Open branch";
      if (n.extinct && n.leaf) detail = "† " + detail;
      const big = !!(pair && pair.includes(n));
      const sample = big ? `<strong class="letter">${n === pair[0] ? "A" : "B"}</strong>` : "";
      const expand = !n.leaf && n.kids.length > 1 && !pair && !sheet;
      const portrait = n.photo ? image(n) : emblem(n);
      const width = ring ? tipWidth + size / 2 : tipWidth;
      const px = ring ? x - size * 0.5 * side : x;
      const maxTitle = width - size - (small ? 9 : ring ? 13 : 35);
      const fs = fitText(
        (n.extinct && !n.leaf ? "† " : "") + label,
        leafSize + (big ? 1 : 0),
        maxTitle,
        small ? 11 : 14,
      );
      tipsHtml.push(`<button ${data} title="${esc(n.name + (detail ? " · " + detail : ""))}" class="tag ${type}${cls}${dir}${expand ? " blossoms" : ""}" style="left:${px}px;top:${y}px;width:${width}px;--stroke:${tone};${truncateStyle};--fs:${fs}px">
       <span class="disc">${portrait}${sample}</span>
       <span class="caption"><b class="${n.leaf && n.name === n.sci ? "scientific" : ""}">${n.extinct && !n.leaf ? mark(n) : ""}${esc(label)}</b>${detail ? `<small>${esc(detail)}</small>` : ""}</span>${!n.leaf ? icon("next") : ""}</button>`);
      if (expand) tipsHtml.push(tipDetail(n, px, y, width, Math.min(row, ring ? size + 3 : row), side));
      continue;
    }
    const full = fmtName(n),
      chosenFork = n === m;
    const label =
      ring && small && t === tree && full.length > 9 ? (chosenFork ? "Shared" : "Root") : full;
    markers.push(
      `<circle cx="${x}" cy="${y}" r="${chosenFork ? 7 : ring ? 4 : 5}" class="joint ${type}" stroke="${tone}" data-edge="${n.id}" />`,
    );
    if (chosenFork)
      markers.push(
        `<circle cx="${x}" cy="${y}" r="11" fill="none" stroke="${tone}" stroke-width="1.8"/>`,
      );
    const fs =
      ring && t === tree && n === life
        ? small
          ? 15
          : 22
        : chosenFork
          ? Math.max(14, textSize + 1)
          : textSize;
    const tw = measure(label, fs) + 10,
      th = fs * 1.42;
    const rootSpot = t === tree;
    const horizontal = small ? false : !ring;
    const mid = ring && rootSpot;
    const main =
      chosenFork || rootSpot || (!small && (!ring || (t.type !== "regular" && t.type !== "quiet")));
    const px = mid ? x : horizontal ? x - 9 : x;
    const py = mid ? y : y - (chosenFork ? 24 : 18);
    const dx = clamp(px - tw / 2, 3, w - tw - 3);
    const dy = clamp(py - th / 2, 2, h - th - 3);
    t.box = { dx, dy, tw, th, fs, label, main, mid, chosenFork, rootSpot };
  }
  // Assign label levels once. More names can fade in at high magnification
  // without displacing any already visible names or changing branch geometry.
  inner.sort(
    (a, b) =>
      (b.n === m) - (a.n === m) ||
      (b === tree) - (a === tree) ||
      (a.type === "quiet") - (b.type === "quiet") ||
      a.level - b.level,
  );
  for (const t of inner) {
    const { n, x, y, tone, type } = t;
    let { dx, dy, tw, th, fs, label, main, mid, chosenFork, rootSpot } = t.box;
    let delayed = main ? 1 : 1.65;
    const boxes = placed.filter(
      (b) => b.dx < dx + tw + 4 && b.dx + b.tw + 4 > dx && b.dy < dy + th + 2 && b.dy + b.th + 2 > dy,
    );
    if (boxes.length) delayed = 2.1;
    if (!ring && dx + tw > end - 3) delayed = 2.1;
    if (ring && !mid && Math.hypot(x - cx, y - cy) > R - size * 0.85) delayed = 2.5;
    if (!ring && small && !rootSpot && !chosenFork && tw < step * 1.8 && !boxes.length) delayed = 1;

    if (!ring) {
      const gap = chosenFork ? 14 : 6;
      const opts = [
        [-tw + 4, -th - gap],
        [-tw + 4, gap],
        [-tw - gap, -th / 2],
        [-tw / 2, -th - gap],
        [-tw / 2, gap],
        [gap + 6, -th / 2],
        [gap, -th - 6],
        [gap, 6],
      ];
      if (rootSpot) opts.unshift([-tw / 2, -th - gap]);
      let best = Infinity;
      for (const [ox, oy] of opts) {
        const a = clamp(x + ox, 4, end - tw - 5),
          b = clamp(y + oy, 3, h - th - 3);
        const intersects = placed.some(
          (p) => p.dx < a + tw + 3 && p.dx + p.tw + 3 > a && p.dy < b + th + 3 && p.dy + p.th + 3 > b,
        );
        if (intersects) continue;
        const count = samples.filter(
          ([u, v]) => u > a - 1 && u < a + tw + 1 && v > b - 1 && v < b + th + 1,
        ).length;
        if (count < best) {
          best = count;
          dx = a;
          dy = b;
        }
        if (best === 0) break;
      }
      delayed = best === 0 || (!small && best <= 2) ? 1 : 1.55;
    } else if (!mid && !chosenFork) delayed = 1.65;
    if (chosenFork || mid) delayed = 1;
    if (chosenFork && ring && !mid) {
      const reserved = [
        { dx: cx - 36, dy: cy - 33, tw: 72, th: 66 },
        ...terminals.map((p) => ({
          dx: p.x - (p.x < cx ? tipWidth + size / 2 : size / 2),
          dy: p.y - size * 0.55,
          tw: tipWidth + size,
          th: size * 1.1,
        })),
      ];
      const candidate = [
        [0, -th - 12],
        [0, 12],
        [-tw / 2 - 19, -th / 2],
        [tw / 2 + 19, -th / 2],
      ]
        .map(([a, b]) => [x + a - tw / 2, y + b])
        .find(
          ([a, b]) =>
            a > 4 &&
            a + tw < w - 4 &&
            b > 0 &&
            b + th < h &&
            !reserved.some(
              (p) =>
                p.dx < a + tw + 5 && p.dx + p.tw > a - 5 && p.dy < b + th + 6 && p.dy + p.th > b - 6,
            ),
        );
      if (candidate) {
        [dx, dy] = candidate;
      } else delayed = 2.45;
    }
    if (mid) {
      dx = x - tw / 2;
      dy = y - th / 2;
    }
    if (delayed === 1) placed.push({ dx, dy, tw, th });
    const data = `data-node="${n.id}" data-kind="${type}"`;
    text.push(`<button class="joint-hit" ${data} aria-label="${esc(n.name)}" title="${esc(n.name)}" tabindex="-1" style="left:${x}px;top:${y}px"></button>
     <button class="fork${mid ? " hub" : ""}${chosenFork ? " mrca" : ""}" ${data} data-at="${delayed}" style="--stroke:${tone};left:${dx + tw / 2}px;top:${dy + th / 2}px;font-size:${fs}px" title="${esc(n.name)}">${esc(mid && n === life ? "Life" : label)}</button>`);
  }
  scene.innerHTML = `<svg id="drawing" aria-hidden="true" width="${w}" height="${h}">${line
    .sort((a, b) => a.priority - b.priority)
    .map((t) => t.svg)
    .join("")}${markers.join("")}</svg>${text.join("")}${tipsHtml.join("")}`;
  scene.className = (ring ? "circular " : "") + (small ? "compact " : "") + (pair ? "pairview" : "");
  paintZoom();
}
function measure(s, px) {
  const c = (measure.ctx ??= document.createElement("canvas").getContext("2d"));
  c.font = "500 " + px + 'px "EB Garamond", serif';
  return c.measureText(s).width;
}
function fitText(s, start, width, min) {
  return Math.max(min, Math.min(start, (start * (width - 4)) / measure(s, start)));
}
function displayName(n) {
  return n === life ? "Life" : title(n);
}

const camera = { z: 1, x: 0, y: 0 },
  goal = { ...camera };
let raf = 0,
  prevFrame,
  gesture = null,
  dragging = false,
  hoverKey = "";
const pointers = new Map();
const noMotion = matchMedia("(prefers-reduced-motion: reduce)");
function paintZoom() {
  const z = camera.z;
  scene.style.transform = `translate(${camera.x}px,${camera.y}px) scale(${z})`;
  const scale = Math.round(z * 100) + "%";
  if ($("scale").textContent !== scale) $("scale").textContent = scale;
  $("out").disabled = z <= 1.001 && goal.z <= 1;
  $("in").disabled = z >= 7.99 && goal.z >= 8;
  plot.classList.toggle("magnified", z > 1.001);
  const detail = clamp((z - 1.15) / 1.35, 0, 1);
  const mix = detail * detail * (3 - 2 * detail);
  scene.style.setProperty("--shrink", 1 - 0.58 * mix);
  scene.style.setProperty("--fade", clamp((mix - 0.55) / 0.45, 0, 1));
  if (scene.classList.contains("show-detail") !== mix > 0.82) {
    scene.classList.toggle("show-detail", mix > 0.82);
    for (const el of scene.querySelectorAll(".bud")) el.tabIndex = mix > 0.82 ? 0 : -1;
  }
  const zoomed = z > 1.25 ? Math.max(1.25 / z, 0.3) : 1;
  // Text that is initially hidden has a fixed position within the drawing.
  for (const el of scene.querySelectorAll('.fork:not([data-at="1"])')) {
    const show = clamp((z - Number(el.dataset.at)) / 0.65, 0, 1);
    el.style.opacity = show;
    el.style.pointerEvents = show > 0.6 ? "auto" : "none";
    el.tabIndex = show > 0.6 ? 0 : -1;
    el.style.setProperty("--factor", zoomed);
  }
}
function clearHover() {
  if (!hoverKey) return;
  hoverKey = "";
  scene.classList.remove("has-hover");
  scene.querySelectorAll(".lit").forEach((e) => e.classList.remove("lit"));
}
function highlight(id) {
  if (id === hoverKey) return;
  clearHover();
  if (!id || !names[id] || pair || gesture || raf) return;
  hoverKey = id;
  const n = names[id];
  scene.classList.add("has-hover");
  scene.querySelectorAll("[data-edge],[data-node]").forEach((el) => {
    const k = names[el.dataset.edge || el.dataset.node];
    if (has(n, k) || has(k, n)) el.classList.add("lit");
  });
}
function schedule(now) {
  const dt = Math.min(60, now - (prevFrame || now - 16));
  prevFrame = now;
  const t = noMotion.matches ? 1 : 1 - Math.exp(-dt / 66);
  for (const k of ["x", "y", "z"]) camera[k] += (goal[k] - camera[k]) * t;
  if (
    Math.abs(camera.z - goal.z) < 0.0003 &&
    Math.abs(camera.x - goal.x) < 0.15 &&
    Math.abs(camera.y - goal.y) < 0.15
  ) {
    Object.assign(camera, goal);
    raf = 0;
    prevFrame = 0;
    scene.classList.remove("moving");
  } else raf = requestAnimationFrame(schedule);
  paintZoom();
}
function setView(z, x, y, snap = false) {
  const margin = Math.min(z - 1, 0.22);
  goal.z = z;
  goal.x = clamp(x, plot.clientWidth * (1 - z - margin), plot.clientWidth * margin);
  goal.y = clamp(y, plot.clientHeight * (1 - z - margin), plot.clientHeight * margin);
  clearHover();
  if (snap || noMotion.matches) {
    cancelAnimationFrame(raf);
    raf = 0;
    prevFrame = 0;
    Object.assign(camera, goal);
    scene.classList.remove("moving");
    paintZoom();
  } else if (!raf) {
    scene.classList.add("moving");
    raf = requestAnimationFrame(schedule);
  }
}
function zoomAt(z, x = plot.clientWidth * (mode === "circle" ? 0.5 : 0.92), y = plot.clientHeight / 2) {
  z = clamp(z, 1, 8);
  setView(z, x - ((x - goal.x) * z) / goal.z, y - ((y - goal.y) * z) / goal.z);
}
function reset(snap = false) {
  setView(1, 0, 0, snap);
}
function point(e) {
  const box = plot.getBoundingClientRect();
  return [e.clientX - box.left, e.clientY - box.top];
}
function fingers() {
  const [a, b] = [...pointers.values()];
  return b
    ? {
        x: (a[0] + b[0]) / 2,
        y: (a[1] + b[1]) / 2,
        d: Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])),
      }
    : { x: a[0], y: a[1], d: 1 };
}
function initControls() {
  $("in").onclick = () => zoomAt(goal.z * 1.45);
  $("out").onclick = () => zoomAt(goal.z / 1.45);
  $("fitTree").onclick = $("scale").onclick = () => reset();
  plot.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey && Number.isInteger(e.deltaY) && Math.abs(e.deltaY) >= 80) return;
      if (goal.z === 1 && e.deltaY > 0 && !e.ctrlKey) return;
      e.preventDefault();
      const d = e.deltaY * (e.deltaMode === 1 ? 17 : 1);
      zoomAt(goal.z * Math.exp(-clamp(d, -150, 150) * (e.ctrlKey ? 0.012 : 0.0025)), ...point(e));
    },
    { passive: false },
  );
  plot.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    if (!pointers.size) dragging = false;
    pointers.set(e.pointerId, point(e));
    setView(camera.z, camera.x, camera.y, true);
    gesture = { ...fingers(), base: { ...camera } };
  });
  plot.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === "mouse") {
        const el = e.target.closest("[data-edge],[data-node]");
        highlight(el?.dataset.edge || el?.dataset.node);
      }
      return;
    }
    pointers.set(e.pointerId, point(e));
    const p = fingers(),
      g = gesture,
      base = g.base;
    if (!dragging && pointers.size === 1 && Math.hypot(p.x - g.x, p.y - g.y) < 5) return;
    dragging = true;
    plot.setPointerCapture(e.pointerId);
    const z = clamp((base.z * p.d) / g.d, 1, 8);
    setView(z, p.x - ((g.x - base.x) * z) / base.z, p.y - ((g.y - base.y) * z) / base.z, true);
  });
  const end = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    gesture = pointers.size ? { ...fingers(), base: { ...camera } } : null;
  };
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
  plot.addEventListener("pointerleave", clearHover);
  plot.addEventListener("click", (e) => {
    if (dragging && e.detail !== 0) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    const d = e.target.closest("[data-node],[data-edge]")?.dataset;
    if (d) selectNode(names[d.node || d.edge]);
  });
  plot.addEventListener("dblclick", (e) => {
    if (!e.target.closest("[data-node],[data-edge]")) zoomAt(goal.z * 1.7, ...point(e));
  });
  plot.addEventListener("focusin", (e) => {
    const k = e.target;
    if (k.dataset.node && k.matches(":focus-visible")) {
      const b = k.getBoundingClientRect(),
        p = plot.getBoundingClientRect();
      if (b.left < p.left || b.right > p.right || b.top < p.top || b.bottom > p.bottom) reset(true);
      highlight(k.dataset.node);
    }
  });
  plot.addEventListener("focusout", clearHover);
}

function tipDetail(n, x, y, width, height, side) {
  // Each example comes from a different daughter branch of n. A fan can fade
  // into the outer half of its existing row without moving the main tree.
  const reps = {
    mammals: ["ornithorhynchus-anatinus", "panthera-tigris"],
    birds: ["struthio-camelus", "alcedo-atthis"],
    arthropods: ["maratus-volans", "danaus-plexippus"],
    green: ["chlamydomonas-reinhardtii", "quercus-robur"],
    fungi: ["saccharomyces-cerevisiae", "amanita-muscaria"],
    bacteria: ["escherichia-coli", "prochlorococcus-marinus"],
  };
  let [a, b] = (reps[n.id] || []).map((id) => names[id]);
  if (!a || !b || lca(a, b) !== n) {
    a = n.kids[0].rep;
    b = n.kids.at(-1).rep;
  }
  const dx = width * 0.55,
    dy = height * 0.232,
    im = Math.min(height * 0.403, width * 0.108);
  const base = x + side * width * 0.435;
  const paths = [-1, 1]
    .map(
      (d) =>
        `<path d="M${base} ${y} C${base + side * width * 0.055} ${y} ${x + side * dx - side * width * 0.06} ${y + d * dy} ${x + side * dx} ${y + d * dy}"/>`,
    )
    .join("");
  return (
    `<div class="sprigs" style="--stroke:${n.colour}"><svg aria-hidden="true">${paths}</svg>` +
    [a, b]
      .map((item, i) => {
        const title = displayName(item),
          sz = fitText(
            title,
            Math.min(11, width * 0.062),
            0.43 * width - im,
            Math.min(8, width * 0.045),
          );
        return `<button data-node="${item.id}" class="bud ${side < 0 ? "reverse" : ""}" style="left:${x + side * dx}px;top:${y + (i ? dy : -dy)}px;width:${width * 0.45}px;font-size:${sz}px;--bud:${im}px" tabindex="-1">${image(item)}<span>${mark(item)}${esc(title)}</span></button>`;
      })
      .join("") +
    "</div>"
  );
}

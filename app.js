"use strict";
const modal = $("modal"),
  notes = $("notes");
const link = (href, label) =>
  '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(label) + " ↗</a>";
const btn = (act, label, cls = "") =>
  '<button class="' + cls + '" data-do="' + esc(act) + '">' + label + "</button>";
const closeBtn = (act) =>
  '<button class="close" data-do="' + act + '" aria-label="Close">' + icon("close") + "</button>";
const here = () => location.href.split("#")[0];
const hashFor = (id) => "#" + id + (circle ? "?circle" : "?tree");
const route = () => selection?.id || scope?.id || "life";
let states = [],
  barKey = "",
  savedTag = "",
  activeDialog = "",
  dialogReturn,
  compareA;
function clearHighlight() {
  highlight = null;
  barKey = "";
}
function showBoth(a, b) {
  saveState();
  stopPick();
  closeModal();
  notes.hidden = true;
  selection = null;
  hovered = null;
  if (circle) {
    halt();
    circle = false;
    cam = homeCamera();
    setup();
  }
  highlight = [a, b];
  barKey = "";
  navigationGroup = shared(a, b);
  // Solve for a scale at which both tips lie within the same screen.
  let low = 0,
    high = limit;
  for (let j = 0; j < 24; j++) {
    const z = (low + high) / 2;
    measure(z);
    if (Math.abs(pos(a.mid) - pos(b.mid)) < h * 0.49) low = z;
    else high = z;
  }
  const i = coord((pos(a.mid) + pos(b.mid)) / 2);
  geometry();
  restore({ z: Math.max(0.001, low), i, a: circle ? 0 : 0.5 }, reduced.matches ? 0 : 680);
  writeHash("compare/" + a.id + "/" + b.id);
}
function saveState() {
  const next = { ...cam, circle, node: selection?.id, group: navigationGroup?.id };
  const tag = JSON.stringify(next);
  if (tag !== savedTag) {
    states.push(next);
    if (states.length > 90) states.shift();
    savedTag = tag;
  }
  $("back").disabled = false;
}
function updateBar() {
  const next =
    (scope?.id || "") + "|" + circle + "|" + !!selection + "|" + !!states.length + "|" + (cam.z === 0);
  $("less").disabled = cam.z < 0.001;
  const band = bands.find((b) => cam.i <= b.hi);
  $("more").disabled = cam.z > limit - 0.01 || (cam.z > 0.5 && band.step >= 127.99);
  if (barKey === next) return;
  barKey = next;
  $("back").disabled = !states.length && !selection && cam.z === 0;
  if (highlight) {
    const [a, b] = highlight;
    $("trail").innerHTML =
      btn("duo/" + a.id + "/" + b.id, esc(title(shared(a, b))) + " · Comparison") + btn("clear", "Clear");
    return;
  }
  const g = scope;
  $("trail").innerHTML =
    g === life
      ? "<span>" + fmt(tips.length) + ' species</span><span class="more"> · Scroll or pinch to zoom</span>'
      : (g.up && g.up !== life ? btn("travel/" + g.up.id, esc(title(g.up))) + " › " : "") +
        btn("info/" + g.id, esc(title(g))) +
        '<span class="more">' +
        fmt(g.size) +
        " species</span>";
}
function writeHash(id = route(), push = false) {
  const target = hashFor(id);
  if (target !== location.hash) history[push ? "pushState" : "replaceState"]({}, "", target);
}
function closeModal() {
  if (modal.open) modal.close();
  activeDialog = "";
  dialogReturn = null;
  modal.replaceChildren();
}
function hideNotes() {
  notes.hidden = true;
  selection = null;
  const last = states.at(-1);
  if (
    last &&
    !last.node &&
    last.circle === circle &&
    last.i === cam.i &&
    last.z === cam.z &&
    last.a === cam.a
  ) {
    states.pop();
    savedTag = "";
  }
  notes.replaceChildren();
  render();
  writeHash();
}
function back() {
  if (modal.open) {
    dismiss();
    return;
  }
  if (picking) {
    stopPick();
    return;
  }
  clearHighlight();
  const state = states.pop();
  savedTag = "";
  navigationGroup = names[state?.group] || null;
  if (!state) {
    whole(false);
    return;
  }
  closeModal();
  selection = null;
  notes.hidden = true;
  if (state.circle !== circle) {
    circle = state.circle;
    cam = homeCamera();
    setup();
  }
  restore({ z: state.z, i: state.i, a: state.a }, 350);
  if (state.node) {
    showNotes(names[state.node]);
    writeHash(state.node);
  } else
    writeHash(
      state.z === 0
        ? "life"
        : state.group || tips[Math.min(tips.length - 1, Math.floor(state.i))]?.up?.id || "life",
    );
  updateBar();
}
function whole(save = true) {
  if (save && (cam.z > 0 || selection)) saveState();
  closeModal();
  clearHighlight();
  stopPick();
  notes.hidden = true;
  selection = null;
  navigationGroup = null;
  restore(homeCamera(), 470);
  writeHash("life");
}
function travel(n, now = false) {
  if (!now) saveState();
  closeModal();
  clearHighlight();
  stopPick();
  selection = null;
  notes.hidden = true;
  go(n, now);
  if (n.leaf) showNotes(n);
  writeHash(n.id, !now);
}
function select(n, fromSearch = false) {
  if (!n) return;
  if (picking) {
    choose(n);
    return;
  }
  if (fromSearch) clearHighlight();
  if (selection === n && !fromSearch) {
    if (n.leaf) enlarge(n);
    else travel(n);
    return;
  }
  saveState();
  closeModal();
  if (fromSearch) {
    go(n);
    if (!n.leaf) {
      notes.hidden = true;
      selection = null;
      writeHash(n.id, true);
      return;
    }
  }
  showNotes(n);
  writeHash(n.id, true);
}
function layout(round) {
  if (circle === round) return;
  if (highlight) clearHighlight();
  saveState();
  const prev =
    cam.z > 0
      ? selection ||
        navigationGroup ||
        tips[clamp(Math.floor(circle ? cam.i : coord(h / 2 - oy)), 0, tips.length - 1)]
      : null;
  halt();
  circle = round;
  cam = homeCamera();
  setup();
  if (prev) go(prev, true);
  writeHash();
}
function readHash() {
  let [id, opt] = location.hash.slice(1).split("?");
  if (!id.startsWith("compare/") && id.includes("/") && names[id.split("/")[1]] && !id.startsWith("list/"))
    id = id.split("/")[1];
  if (opt) circle = opt === "circle";
  cam = homeCamera();
  notes.hidden = true;
  selection = null;
  navigationGroup = null;
  closeModal();
  clearHighlight();
  stopPick();
  halt();
  setup();
  if (id?.startsWith("list/")) {
    const [, branch, , dead] = id.split("/");
    showLibrary(names[branch] || life, "browse", "", dead === "1");
  } else if (id?.startsWith("compare/")) {
    const [, a, b] = id.split("/");
    if (names[a]?.leaf && names[b]?.leaf && a !== b) compare(names[a], names[b], true);
    else explainMissing();
  } else if (id && id !== "life") {
    const n = names[id];
    if (n) travel(n, true);
    else explainMissing();
  }
}
function explainMissing() {
  dialog(
    "Entry unavailable",
    '<p>This link has no matching entry in the illustrated edition.</p><div class="actions">' +
      btn("browse", "Browse the tree", "primary") +
      "</div>",
    "compact",
  );
}
function row(n, action = "find") {
  return btn(
    action + "/" + n.id,
    '<span class="mini" data-img="' +
      n.id +
      '"></span><span><b>' +
      esc(label(n)) +
      "</b><small>" +
      esc(line(n)) +
      "</small></span>" +
      icon("next"),
    "entry",
  );
}
function loadPics(el) {
  for (const item of el.querySelectorAll("[data-img]")) picture(item, names[item.dataset.img]);
}
function note(n) {
  return n.note
    ? "<p>" + esc(n.note) + "</p>"
    : n.leaf
      ? "<p><i>" +
        esc(n.sci) +
        "</i> belongs to " +
        esc(n.up.name) +
        ". " +
        (n.up.size > 1
          ? "This atlas includes " + fmt(n.up.size - 1) + " other species in the same group."
          : "") +
        "</p>"
      : "<p>The tree includes " +
        fmt(n.size) +
        " species in " +
        esc(n.sci) +
        ", part of " +
        esc(n.up.name) +
        ".</p>";
}
function age(n) {
  const a = ageNotes[n.id];
  if (!a) return "";
  return (
    '<div class="fact"><strong>' +
    esc(a[0]) +
    "</strong><p>" +
    esc(a[1]) +
    "</p><small>" +
    link(a[2], "Evidence for this date") +
    "</small></div>"
  );
}
function showNotes(n) {
  selection = n;
  const el = active.get(n)?.el || forks.get(n),
    box = el?.getBoundingClientRect();
  notes.classList.toggle("west", box ? box.x > w * 0.51 : !circle || Math.cos(homeAngle(n.mid)) > 0);
  const action = n.leaf
    ? btn("pair/" + n.id, icon("compare") + "Compare", "primary")
    : btn("travel/" + n.id, icon("plus") + "Zoom into group", "primary");
  const sources = [];
  if (n.source?.page) sources.push(link(n.source.page, "Read more"));
  if (n.source?.taxon) sources.push(link("https://www.gbif.org/species/" + n.source.taxon, "GBIF"));
  if (n.ref > 1)
    sources.push(link("https://tree.opentreeoflife.org/taxonomy/browse?id=" + n.ref, "Open Tree"));
  if (n.ref < -1)
    sources.push(link("https://paleobiodb.org/classic/checkTaxonInfo?taxon_no=" + -n.ref, "Fossil record"));
  if (n.inat) sources.push(link("https://www.inaturalist.org/taxa/" + n.inat, "iNaturalist"));
  notes.innerHTML =
    '<div class="head"><strong>' +
    (n.extinct ? "Extinct · " : "") +
    (n.leaf ? "Species" : line(n)) +
    "</strong>" +
    closeBtn("hide") +
    "</div>" +
    btn("image/" + n.id, '<span class="hero"></span>' + icon("full"), "hero") +
    "<h2>" +
    esc(n.name) +
    "</h2>" +
    (n.name !== n.sci ? '<i class="latin">' + esc(n.sci) + "</i>" : "") +
    (n.source?.period ? "<small>" + esc(n.source.period) + "</small>" : "") +
    '<div class="actions">' +
    action +
    btn("browse/" + (n.leaf ? n.up.id : n.id), n.leaf ? "Relatives" : "Browse species") +
    "</div>" +
    note(n) +
    age(n) +
    '<div class="actions">' +
    btn("path/" + n.id, "Full lineage") +
    btn("share/" + n.id, icon("share") + "Copy link") +
    "</div>" +
    "<small>" +
    sources.join(" · ") +
    "</small>" +
    btn("image/" + n.id, n.leaf ? "Image credit" : "Species and image credits", "plain") +
    (n.up ? "<h3>Parent group</h3>" + row(n.up, "info") : "") +
    (!n.leaf
      ? "<h3>Within this group</h3>" +
        n.kids
          .slice(0, 12)
          .map((k) => row(k, "info"))
          .join("") +
        (n.kids.length > 12 ? btn("sub/" + n.id, "All " + n.kids.length + " branches", "plain") : "")
      : "");
  notes
    .querySelector("button.hero")
    .setAttribute("aria-label", n.leaf ? "Enlarge image and see credit" : "Show plate and image credits");
  if (n.leaf && n.up) {
    const kin = n.up.kids
      .filter((k) => k !== n)
      .map((k) => k.rep)
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 3);
    if (kin.length)
      notes.insertAdjacentHTML(
        "beforeend",
        "<h3>On the same branch</h3>" + kin.map((k) => row(k, "find")).join(""),
      );
  }
  picture(notes.querySelector(".hero .hero"), n, true);
  loadPics(notes);
  notes.hidden = false;
  notes.scrollTop = 0;
  render();
}
function dialog(title, html, cls = "", parent = null) {
  dialogReturn = parent;
  modal.className = cls;
  modal.innerHTML =
    '<div class="head"><h2 id="dialogTitle">' +
    esc(title) +
    "</h2>" +
    (parent ? btn("return", icon("prev") + "Back") : "") +
    closeBtn("close") +
    '</div><div id="body">' +
    html +
    "</div>";
  if (!modal.open) modal.showModal();
  loadPics(modal);
  $("body").scrollTop = 0;
  (modal.querySelector("input") || modal.querySelector(".close")).focus({ preventScroll: true });
}
function dismiss() {
  const was = activeDialog;
  closeModal();
  if (was === "compare" && !highlight) writeHash();
  if (picking) stopPick();
}
modal.addEventListener("cancel", (e) => {
  e.preventDefault();
  dismiss();
});
modal.addEventListener("click", (e) => {
  if (e.target === modal) {
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dismiss();
  }
});
function pathHTML(arr, tone) {
  return (
    '<div class="path" style="--tone:' +
    tone +
    '">' +
    arr.map((n) => btn("info/" + n.id, esc(title(n)))).join("") +
    "</div>"
  );
}
function ancestry(n) {
  dialog("Lineage of " + n.name, pathHTML(lineage(n), n.colour), "compact");
}
async function enlarge(n) {
  if (!n.leaf) {
    dialog(
      n.name,
      '<div class="hero" data-img="' +
        n.id +
        '"></div><h3 style="margin-top:18px">Species in the plate</h3>' +
        n.ids.map((k) => row(names[k], "image")).join(""),
      "compact",
    );
    return;
  }
  const p = await readPortrait(n);
  const parent = !selection?.leaf && selection?.ids.includes(n.id) ? () => enlarge(selection) : null;
  dialog(
    n.name,
    '<figure><div id="large"></div><figcaption>' +
      esc(n.sci) +
      " · " +
      esc(p.credit) +
      '<p class="minor">' +
      link(p.source, p.file || "Original photograph") +
      " · " +
      link(p.terms, p.license) +
      " · WebP preview</p></figcaption></figure>" +
      btn("find/" + n.id, "Find on tree", "plain"),
    "",
    parent,
  );
  picture($("large"), n, true);
}
function guide(methods = false) {
  if (methods) {
    dialog("Sources and methods", $("method").innerHTML, "", () => guide());
    $("num").textContent = fmt(tips.length);
    return;
  }
  dialog(
    "Exploring the tree",
    "<article><h3>Start at a portrait</h3><p>Scroll towards a picture or spread two fingers over it. The branches grow apart as you zoom. Drag along the edge to see neighbouring groups. In the straight tree, drag up and down.</p><p>A mosaic represents a group. Select it for notes, then choose <b>Zoom into group</b>. A single picture represents one species. A dagger (†) marks an extinct organism.</p><p><b>Back</b> returns to the previous view. <b>All life</b> fits the whole tree. Use Browse to see just the extinct species or to explore a group by photograph.</p><h3>Compare two species</h3><p>Choose <b>Compare</b> or start from a species. Choose <b>Highlight in Tree view</b> to follow A and B to their shared branch in green. <b>Trace both lineages</b> lists the groups along each path.</p>" +
      exampleHTML() +
      '<h3>Keyboard controls</h3><p>Press / to search, + or − to zoom, the arrow keys to move and Home to see the whole tree. Escape closes an open panel.</p><div class="actions">' +
      btn("methods", "Sources and methods", "primary") +
      '</div><p class="minor">' +
      link("https://www.davidpeterwallisfreeborn.com/fun/", "Back to Interactive Tools") +
      " · " +
      link("https://github.com/DavidFreeborn/all-life", "Source on GitHub") +
      "</p></article>",
    "compact",
  );
}
function exampleHTML() {
  return examples
    .slice(0, 3)
    .map(([a, b]) =>
      btn(
        "duo/" + a + "/" + b,
        '<span class="mini" data-img="' +
          a +
          '"></span><span>' +
          esc(names[a].name) +
          " &amp; " +
          esc(names[b].name) +
          '</span><span class="mini" data-img="' +
          b +
          '"></span>',
        "entry",
      ),
    )
    .join("");
}
function showLibrary(g = life, mode = "browse", start = "", onlyExtinct = false) {
  const searching = mode === "search",
    choosePair = mode === "pair";
  const title = choosePair
    ? compareA
      ? "Compare " + compareA.name + " with…"
      : "Choose the first species"
    : searching
      ? "Find a species or group"
      : "Browse species";
  const html =
    '<div class="controls"><input id="query" autocomplete="off" aria-label="Search" placeholder="Common or scientific name" type="search">' +
    '<select id="range" aria-label="Search within">' +
    (g !== life ? '<option value="local">' + esc(g.name) + "</option>" : "") +
    '<option value="all">All life</option></select>' +
    '<select id="filter" aria-label="Species filter"><option value="all">All species</option><option value="extinct">Extinct species</option></select></div>' +
    (choosePair
      ? '<div class="actions" style="margin:0 0 10px">' +
        btn("pick", "Choose on the tree") +
        (compareA ? btn("pair", "Change first species") : "") +
        "</div>"
      : "") +
    '<div id="results"></div><div class="pager"><span class="minor" id="count"></span>' +
    btn("prior", icon("prev")) +
    '<input id="pageNum" aria-label="Page number" type="number" min="1">' +
    btn("after", icon("next")) +
    "</div>";
  dialog(title, html, "library");
  activeDialog = "library";
  const input = $("query"),
    items = $("results"),
    filter = $("filter"),
    range = $("range"),
    pageNum = $("pageNum");
  input.value = start;
  if (onlyExtinct) filter.value = "extinct";
  const prev = modal.querySelector("[data-do=prior]"),
    next = modal.querySelector("[data-do=after]");
  prev.setAttribute("aria-label", "Previous page");
  next.setAttribute("aria-label", "Next page");
  let page = 0,
    results = [],
    size = 24;
  function show(i) {
    const term = flat(input.value),
      asList = !!term || searching || choosePair;
    size = asList ? 12 : 24;
    const max = Math.max(1, Math.ceil(results.length / size));
    page = clamp(i, 0, max - 1);
    const list = results.slice(page * size, (page + 1) * size),
      action = choosePair ? "choose" : "find";
    items.innerHTML =
      (choosePair && !compareA && !term && !page
        ? "<h3>Try a pair</h3>" + exampleHTML() + '<h3 style="margin-top:18px">Or choose a species</h3>'
        : "") +
      (!list.length
        ? "<p>No matching illustrated entries. Try part of a name or widen the search.</p>"
        : asList
          ? list.map((n) => row(n, action)).join("")
          : '<div class="tiles">' +
            list
              .map((n) =>
                btn(
                  action + "/" + n.id,
                  '<span class="preview" data-img="' +
                    n.id +
                    '"></span><b>' +
                    esc(label(n)) +
                    "</b><small>" +
                    esc(n.sci) +
                    "</small>",
                  "tile",
                ),
              )
              .join("") +
            "</div>");
    loadPics(items);
    items.scrollTop = 0;
    pageNum.max = max;
    pageNum.value = page + 1;
    prev.disabled = !page;
    next.disabled = page + 1 >= max;
    $("count").textContent =
      fmt(results.length) +
      " " +
      (results.length === 1 ? "match" : "matches") +
      " · " +
      fmt(max) +
      (max === 1 ? " page" : " pages");
  }
  function refresh() {
    const term = flat(input.value),
      local = range.value === "local";
    const buckets = Array.from({ length: 6 }, () => []);
    for (const n of filter.value === "extinct" ? extinct : featured) {
      if (
        (local && !contains(g, n)) ||
        (!n.leaf && (choosePair || (!term && !searching))) ||
        (choosePair && n === compareA)
      )
        continue;
      if (term && !n.key.includes(term)) continue;
      const rank = !term
        ? 0
        : n.first === term || n.sci.toLowerCase() === term
          ? 0
          : n.first.startsWith(term)
            ? 1
            : n.sci.toLowerCase().startsWith(term)
              ? 2
              : n.key.includes(" " + term)
                ? 3
                : 4;
      buckets[rank].push(n);
    }
    results = buckets.flat();
    if (!term && mode === "browse" && filter.value !== "extinct" && !local) {
      const lead =
        "alcedo-atthis tyrannosaurus-rex agalychnis-callidryas panthera-tigris amanita-muscaria octopus-vulgaris danaus-plexippus pteropus-vampyrus ara-macao helianthus-annuus macrocystis-pyrifera mammuthus-primigenius"
          .split(" ")
          .map((k) => names[k])
          .filter(Boolean);
      const seen = new Set(lead);
      results = [...lead, ...results.filter((n) => !seen.has(n))];
    }
    show(0);
  }
  prev.onclick = () => show(page - 1);
  next.onclick = () => show(page + 1);
  pageNum.onchange = () => show(Math.floor(+pageNum.value || 1) - 1);
  pageNum.onkeydown = (e) => {
    if (e.key === "Enter") pageNum.blur();
  };
  range.onchange = filter.onchange = input.oninput = refresh;
  modal.onkeydown = (e) => {
    if (!modal.contains(input)) return;
    const buttons = [...items.querySelectorAll("button[data-do^=find],button[data-do^=choose]")];
    if (e.target === input && e.key === "Enter") {
      e.preventDefault();
      buttons[0]?.click();
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (e.target !== input && !buttons.includes(e.target)) return;
      e.preventDefault();
      const j = buttons.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1);
      (j < 0 ? input : buttons[Math.min(j, buttons.length - 1)])?.focus();
    }
  };
  refresh();
}
function startPair(a) {
  stopPick();
  compareA = a;
  showLibrary(life, "pair");
}
function choose(n) {
  if (!n.leaf) {
    travel(n);
    pick();
    return;
  }
  if (!compareA) {
    compareA = n;
    if (picking) pick();
    else showLibrary(life, "pair");
    return;
  }
  if (n === compareA) return;
  compare(compareA, n);
}
function pick() {
  closeModal();
  notes.hidden = true;
  selection = null;
  picking = true;
  $("pick").hidden = false;
  $("pick").innerHTML =
    "<span>" +
    (compareA ? "Compare " + esc(compareA.name) + " with another species" : "Select the first species") +
    "</span>" +
    btn("again", "Search") +
    closeBtn("stop");
  render();
}
function stopPick() {
  picking = false;
  $("pick").hidden = true;
}
function compare(a, b, direct = false) {
  stopPick();
  const fork = shared(a, b);
  const branch = (n, col) =>
    '<div style="--tone:' +
    col +
    '">' +
    row(n, "find") +
    pathHTML(
      lineage(n)
        .slice(fork.depth + 1, -1)
        .reverse(),
      col,
    ) +
    "</div>";
  function draw(full) {
    const colA = "#146b99",
      colB = "#a64d13";
    const paths = full
      ? branch(a, colA) + branch(b, colB)
      : '<div style="--tone:' +
        colA +
        '">' +
        row(a, "find") +
        '</div><div style="--tone:' +
        colB +
        '">' +
        row(b, "find") +
        "</div>";
    dialog(
      "Shared ancestry",
      '<div class="duo">' +
        paths +
        '</div><div class="split"><span></span><span></span></div>' +
        '<div class="meet"><small>Closest shared group</small><h2>' +
        esc(fork.name) +
        "</h2>" +
        (fork.sci !== fork.name ? "<i>" + esc(fork.sci) + "</i>" : "") +
        '<p style="margin-top:10px">' +
        esc(
          fork.note ||
            "The two species share this group in the classification. Their exact point of divergence remains unresolved here.",
        ) +
        "</p>" +
        age(fork) +
        '<div class="actions">' +
        btn("trace", full ? "Hide lineages" : "Trace both lineages", "primary") +
        btn("both/" + a.id + "/" + b.id, "Highlight in Tree view") +
        "</div></div>" +
        (full
          ? "<h3>From the shared group to the root</h3>" + pathHTML(lineage(fork).reverse(), "#226c50")
          : "") +
        '<div class="actions">' +
        btn("pair/" + a.id, "Change second species") +
        btn("pair", "New comparison") +
        btn("share/compare/" + a.id + "/" + b.id, "Copy link") +
        "</div>",
    );
    modal.querySelector("[data-do=trace]").onclick = () => draw(!full);
    activeDialog = "compare";
  }
  draw(false);
  writeHash("compare/" + a.id + "/" + b.id, !direct);
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-do]");
  if (!el) return;
  const [act, id, k] = el.dataset.do.split("/"),
    n = names[id];
  switch (act) {
    case "hide":
      hideNotes();
      break;
    case "close":
      dismiss();
      break;
    case "return":
      dialogReturn?.();
      break;
    case "info":
      closeModal();
      select(n);
      break;
    case "find":
      closeModal();
      select(n, true);
      break;
    case "travel":
      travel(n);
      break;
    case "browse":
      showLibrary(n);
      break;
    case "sub":
      dialog(n.name, n.kids.map((k) => row(k, "info")).join(""), "compact");
      break;
    case "image":
      enlarge(n);
      break;
    case "path":
      ancestry(n);
      break;
    case "methods":
      guide(true);
      break;
    case "pair":
      startPair(n);
      break;
    case "pick":
      pick();
      break;
    case "stop":
      stopPick();
      break;
    case "again":
      startPair(compareA);
      break;
    case "choose":
      choose(n);
      break;
    case "both":
      showBoth(n, names[k]);
      break;
    case "clear":
      clearHighlight();
      render();
      writeHash();
      break;
    case "duo":
      compare(n, names[k]);
      break;
    case "share": {
      const url = here() + hashFor(el.dataset.do.slice(6));
      navigator.clipboard?.writeText(url).then(
        () => (el.textContent = "Link copied"),
        () => window.prompt("Copy this link", url),
      );
      break;
    }
  }
});
$("find").onclick = () => showLibrary(life, "search");
$("browse").onclick = () => showLibrary(selection && !selection.leaf ? selection : scope);
$("compareBtn").onclick = () => startPair(selection?.leaf ? selection : null);
$("guide").onclick = () => guide();
$("back").onclick = back;
$("whole").onclick = $("brand").onclick = () => whole();
$("treeView").onclick = () => layout(false);
$("ringView").onclick = () => layout(true);
function step(z) {
  checkpoint();
  zoom(z);
}
$("more").onclick = () => step(1);
$("less").onclick = () => step(-1);
$("expand").onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
if (!document.fullscreenEnabled) $("expand").hidden = true;
document.addEventListener("fullscreenchange", () => {
  $("expand").title = document.fullscreenElement ? "Leave full screen" : "Full screen";
});
document.addEventListener("keydown", (e) => {
  if (modal.open && e.key === "Escape") {
    e.preventDefault();
    dismiss();
    return;
  }
  if (modal.open || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === "Escape") {
    if (picking) stopPick();
    else if (selection) hideNotes();
    else if (highlight) {
      clearHighlight();
      render();
      writeHash();
    } else back();
  } else if (e.key === "/") $("find").click();
  else if (e.key === "Home") whole();
  else if (["=", "+", "-", "_"].includes(e.key)) step("=+".includes(e.key) ? 0.8 : -0.8);
  else if (e.key.startsWith("Arrow")) {
    checkpoint();
    pan(["ArrowRight", "ArrowDown"].includes(e.key) ? 104 : -104);
  } else return;
  e.preventDefault();
});
window.addEventListener("hashchange", readHash);
new ResizeObserver(() => {
  if (plot.clientWidth !== w || plot.clientHeight !== h) setup();
}).observe(plot);
readHash();

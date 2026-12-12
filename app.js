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
  clearNotes();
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
  $("more").disabled = cam.z > limit - 0.01 || (cam.z > 0.5 && band.step >= tipSpacing - 0.01);
  if (barKey === next) return;
  barKey = next;
  $("back").disabled = !states.length && !selection && cam.z === 0;
  if (highlight) {
    const [a, b] = highlight;
    $("trail").innerHTML =
      btn("duo/" + a.id + "/" + b.id, scientific(shared(a, b)) + " · Comparison") + btn("clear", "Clear");
    return;
  }
  const g = scope;
  $("trail").innerHTML =
    g === life
      ? "<span>" +
        fmt(tips.length) +
        ' species</span><span class="more">Scroll to zoom · Select a mosaic to explore</span>'
      : (g.up && g.up !== life ? btn("travel/" + g.up.id, scientific(g.up)) + " › " : "") +
        btn("info/" + g.id, scientific(g)) +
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
  modal.onkeydown = null;
  modal.libraryState = null;
  activeDialog = "";
  dialogReturn = null;
  modal.replaceChildren();
}
function clearNotes() {
  notes.hidden = true;
  notes.replaceChildren();
}
function hideNotes() {
  clearNotes();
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
  clearNotes();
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
  if (state.library) {
    const v = state.library;
    showLibrary(names[v.group], v.mode, v.query, false, v);
  }
}
function whole(save = true) {
  if (save && (cam.z > 0 || selection)) saveState();
  closeModal();
  clearHighlight();
  stopPick();
  clearNotes();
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
  clearNotes();
  go(n, now);
  if (n.leaf) showNotes(n);
  writeHash(n.id, !now);
}
function select(n, fromSearch = false) {
  if (!n) return;
  if (!fromSearch) halt();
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
  const library = modal.open && modal.libraryState?.();
  saveState();
  if (library) states.at(-1).library = library;
  closeModal();
  if (fromSearch) {
    go(n);
    if (!n.leaf) {
      clearNotes();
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
  clearNotes();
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
const rankText = (n) => window.rankOf?.(n) || (n.leaf ? "Species" : "Group");
const commonName = (n) => (line(n) ? '<small class="ordinary">' + esc(line(n)) + "</small>" : "");
const namesHTML = (n) => "<b>" + scientific(n) + "</b>" + commonName(n);
function row(n, action = "find") {
  return btn(
    action + "/" + n.id,
    '<span class="mini" data-img="' +
      n.id +
      '"></span><span>' +
      namesHTML(n) +
      "</span>" +
      (!n.leaf && action === "find" ? '<small class="size">' + fmt(n.size) + " species</small>" : "") +
      icon("next"),
    "entry",
  );
}
function loadPics(el) {
  for (const item of el.querySelectorAll("[data-img]")) {
    if (!item.childElementCount) picture(item, names[item.dataset.img]);
  }
}
function age(n) {
  const a = ageNotes[n.id];
  if (!a) return "";
  const fossil = ["birds", "dinosaurs", "flowers", "coelurosaurs", "amniotes"].includes(n.id);
  return (
    '<details class="evidence"><summary><span>' +
    (fossil ? "Fossil evidence" : "Estimated split") +
    "</span>" +
    esc(a[0]) +
    "</summary><p>" +
    esc(a[1]) +
    "</p><small>" +
    link(a[2], "Read the evidence") +
    "</small></details>"
  );
}
function moreSources(n) {
  const sources = [];
  if (n.source?.page) sources.push(link(n.source.page, "Wikipedia"));
  if (n.source?.taxon) sources.push(link("https://www.gbif.org/species/" + n.source.taxon, "GBIF"));
  if (n.ref > 1)
    sources.push(link("https://tree.opentreeoflife.org/taxonomy/browse?id=" + n.ref, "Open Tree"));
  if (n.ref < -1)
    sources.push(link("https://paleobiodb.org/classic/checkTaxonInfo?taxon_no=" + -n.ref, "Fossil record"));
  if (n.inat) sources.push(link("https://www.inaturalist.org/taxa/" + n.inat, "iNaturalist"));
  return sources.length
    ? '<div class="records"><small>Further reading</small>' + sources.join(" ") + "</div>"
    : "";
}
function showNotes(n) {
  selection = n;
  const el = active.get(n)?.el || forks.get(n),
    box = el?.getBoundingClientRect();
  if (notes.hidden)
    notes.classList.toggle("west", box ? box.x > w * 0.51 : !circle || Math.cos(homeAngle(n.mid)) > 0);
  const action = n.leaf
    ? btn("pair/" + n.id, icon("compare") + "Compare species", "primary")
    : btn("travel/" + n.id, icon("plus") + "<span>Explore " + scientific(n, false) + "</span>", "primary");
  const metadata = n.leaf
    ? n.extinct
      ? "Extinct species"
      : "Species"
    : esc(rankText(n)) + " · " + fmt(n.size) + " species" + (n.extinct ? " · All extinct" : "");
  notes.innerHTML =
    '<div class="head"><strong>' +
    metadata +
    "</strong>" +
    '<button class="copy" data-do="share/' +
    n.id +
    '" title="Copy link" aria-label="Copy link">' +
    icon("share") +
    "</button>" +
    closeBtn("hide") +
    "</div>" +
    '<div class="identity"><div class="naming"><h2>' +
    scientific(n, false) +
    "</h2>" +
    commonName(n) +
    "</div>" +
    btn("image/" + n.id, '<span class="frame"></span>' + icon("full"), "hero") +
    "</div>" +
    '<div class="directions">' +
    action +
    (n.leaf ? "" : btn("browse/" + n.id, icon("list") + "Browse species")) +
    "</div>" +
    (n.source?.period ? '<p class="period"><span>Known from</span> ' + esc(n.source.period) + "</p>" : "") +
    (n.note ? '<p class="description">' + esc(n.note) + "</p>" : "") +
    age(n);
  const hero = notes.querySelector("button.hero");
  hero.setAttribute(
    "aria-label",
    n.leaf ? "Enlarge image and see credit" : "Identify the species pictured",
  );
  picture(hero.querySelector(".frame"), n, true);
  if (window.ancestry) notes.append(window.ancestry(n));
  notes.insertAdjacentHTML("beforeend", moreSources(n));
  loadPics(notes);
  notes.hidden = false;
  notes.scrollTop = 0;
  render();
}
function dialog(title, html, cls = "", parent = null) {
  modal.onkeydown = null;
  modal.libraryState = null;
  activeDialog = "";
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
  if (!arr.length) return "";
  if (window.lineageHTML) return window.lineageHTML(arr, tone);
  return (
    '<div class="path" style="--tone:' +
    tone +
    '">' +
    arr.map((n) => btn("info/" + n.id, scientific(n))).join("") +
    "</div>"
  );
}
function sourceCredit(p) {
  const creator = p.credit
    .replace(/^\(c\) /i, "© ")
    .replace(/, some rights reserved \(CC [^)]+\)$/i, "")
    .replace(/^no rights reserved, uploaded by /i, "")
    .replace(/ \(CC BY(?:-SA)? 4.0\)$/, "");
  const credit = (url, text, hint) =>
    '<a href="' +
    esc(url) +
    '" target="_blank" rel="noopener" title="' +
    esc(hint) +
    '">' +
    esc(text) +
    "</a>";
  return (
    credit(p.source, creator, p.file || "Original photograph on iNaturalist") +
    ' <span aria-hidden="true">·</span> ' +
    credit(p.terms, p.license, "Image licence")
  );
}
async function enlarge(n, from = null) {
  if (!n.leaf) {
    dialog(
      label(n),
      '<div class="hero" data-img="' +
        n.id +
        '"></div><h3>Species pictured</h3>' +
        n.ids.map((k) => row(names[k], "image")).join(""),
      "compact gallery",
    );
    $("dialogTitle").innerHTML = scientific(n) + commonName(n);
    return;
  }
  const group = from || (!selection?.leaf && selection?.ids.includes(n.id) ? selection : null);
  dialog(
    label(n),
    '<figure><div id="large"></div><figcaption></figcaption></figure>' +
      (group
        ? '<div class="fromPlate">' + btn("find/" + n.id, "View species" + icon("arrow")) + "</div>"
        : ""),
    "viewer",
    group ? () => enlarge(group) : null,
  );
  $("dialogTitle").innerHTML = scientific(n) + commonName(n);
  const frame = $("large"),
    credit = frame.nextElementSibling;
  picture(frame, n, true);
  try {
    const p = await readPortrait(n);
    credit.innerHTML = sourceCredit(p);
  } catch {
    credit.innerHTML = link(
      "https://www.inaturalist.org/photos/" + n.im,
      "Image and credit on iNaturalist",
    );
  }
}
function guide(methods = false) {
  if (methods) {
    dialog("Sources and methods", $("method").innerHTML, "", () => guide());
    $("num").textContent = fmt(tips.length);
    return;
  }
  dialog(
    "Exploring the tree",
    '<article class="guideText"><h3>Follow a branch</h3>' +
      "<p>Scroll over a portrait or spread two fingers to see the branches below it. Drag to move along the tree. <b>Back</b> retraces your steps and <b>All life</b> returns to the whole tree.</p>" +
      "<p>Select a mosaic to zoom into a group, or its name to open the notes. A single portrait opens the notes for one species. Select the picture in the notes to see it in detail with its credit and licence.</p>" +
      "<h3>Read the names</h3><p>The scientific name comes first, followed by the common name where available. Genus and species names appear in italics. Two names joined by a plus sign identify the branch where those lineages meet.</p>" +
      "<p>A dagger (†) marks an extinct species or a branch whose members here are all extinct. In <b>Browse</b>, the <b>Living species</b> filter includes every species without that mark. Records can be incomplete.</p>" +
      "<h3>Compare two species</h3><p>Choose two species by name or select their portraits on the tree. Follow their paths back to the closest group they share. A larger group can include relatives whose precise relationship remains unknown.</p>" +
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
          namesHTML(names[a]) +
          '</span><span aria-hidden="true">&amp;</span><span>' +
          namesHTML(names[b]) +
          '</span><span class="mini" data-img="' +
          b +
          '"></span>',
        "entry example",
      ),
    )
    .join("");
}
function showLibrary(g = life, mode = "browse", start = "", onlyExtinct = false, restoreView = null) {
  const searching = mode === "search",
    choosePair = mode === "pair";
  const heading = choosePair
    ? compareA
      ? "Choose a second species"
      : "Choose the first species"
    : searching
      ? "Find a species or group"
      : "Browse species";
  const rangeGroups = new Set([
    life,
    ...lineage(g)
      .filter((n) => !n.leaf)
      .reverse(),
    ...[
      "animals",
      "birds",
      "mammals",
      "insects",
      "reptiles",
      "rayfins",
      "amphibians",
      "dinosaurs",
      "green",
      "fungi",
      "bacteria",
      "archaea",
    ]
      .map((key) => names[key])
      .filter(Boolean),
  ]);
  const html =
    (choosePair && compareA ? '<div class="pairSelection">' + row(compareA, "pair") + "</div>" : "") +
    '<div class="controls"><label class="searchBox">' +
    icon("search") +
    '<input id="query" autocomplete="off" aria-label="Search by scientific or common name" placeholder="Scientific or common name" type="search"></label>' +
    '<select id="range" aria-label="Search within">' +
    Array.from(
      rangeGroups,
      (n) =>
        '<option value="' +
        n.id +
        '">' +
        (n === life ? "All life" : esc([label(n), line(n)].filter(Boolean).join(" · "))) +
        "</option>",
    ).join("") +
    '</select><select id="filter" aria-label="Species status">' +
    '<option value="all">' +
    (searching ? "All entries" : "All species") +
    "</option>" +
    '<option value="living">Living species</option><option value="extinct">Extinct species</option>' +
    "</select></div>" +
    (choosePair
      ? '<div class="pickFrom">' +
        btn("pick", "Choose on the tree", "plain") +
        (compareA ? btn("pair", "Change first species", "plain") : "") +
        "</div>"
      : "") +
    '<div id="results"></div><div class="pager"><span class="minor" id="count" role="status"></span>' +
    btn("prior", icon("prev")) +
    '<label><span>Page</span> <input id="pageNum" aria-label="Page number" type="number" min="1"> <span id="totalPages"></span></label>' +
    btn("after", icon("next")) +
    "</div>";
  dialog(heading, html, "library");
  activeDialog = "library";
  const input = $("query"),
    items = $("results"),
    filter = $("filter"),
    range = $("range"),
    pageNum = $("pageNum");
  input.value = start;
  range.value = restoreView?.range || (g.leaf ? g.up.id : g.id);
  filter.value = restoreView?.status || (onlyExtinct ? "extinct" : "all");
  const prev = modal.querySelector("[data-do=prior]"),
    next = modal.querySelector("[data-do=after]");
  prev.setAttribute("aria-label", "Previous page");
  next.setAttribute("aria-label", "Next page");
  let page = 0,
    results = [];
  function show(i) {
    const term = flat(input.value),
      asList = !!term || searching || choosePair,
      size = asList ? 12 : 24;
    const max = Math.max(1, Math.ceil(results.length / size));
    page = clamp(i, 0, max - 1);
    const list = results.slice(page * size, (page + 1) * size),
      action = choosePair ? "choose" : "find";
    items.innerHTML =
      (choosePair && !compareA && !term && !page && filter.value === "all" && range.value === life.id
        ? "<h3>Try a pair</h3>" + exampleHTML() + "<h3>Or choose a species</h3>"
        : "") +
      (!list.length
        ? '<div class="empty"><p>No matches in this selection.</p>' +
          btn("resetSearch", "Clear search and filters") +
          "</div>"
        : asList
          ? list.map((n) => row(n, action)).join("")
          : '<div class="tiles">' +
            list
              .map((n) =>
                btn(
                  action + "/" + n.id,
                  '<span class="preview" data-img="' + n.id + '"></span>' + namesHTML(n),
                  "tile",
                ),
              )
              .join("") +
            "</div>");
    loadPics(items);
    items.scrollTop = 0;
    pageNum.max = max;
    pageNum.value = page + 1;
    pageNum.disabled = max === 1;
    $("totalPages").textContent = "of " + fmt(max);
    prev.disabled = !page;
    next.disabled = page + 1 >= max;
    $("count").textContent = fmt(results.length) + " " + (results.length === 1 ? "match" : "matches");
    const reset = items.querySelector("[data-do=resetSearch]");
    if (reset)
      reset.onclick = () => {
        range.value = life.id;
        filter.value = "all";
        input.value = "";
        input.focus();
        refresh();
      };
  }
  function refresh(first = 0) {
    const term = flat(input.value),
      root = names[range.value] || life,
      status = filter.value,
      buckets = Array.from({ length: 5 }, () => []);
    for (const n of status === "extinct" ? extinct : featured) {
      if (
        (root !== life && !contains(root, n)) ||
        (status === "living" && n.extinct) ||
        (!n.leaf && (!searching || status !== "all")) ||
        (choosePair && n === compareA)
      )
        continue;
      if (term && !n.key.includes(term)) continue;
      const rank =
        !term || n.first === term || n.sci.toLowerCase() === term
          ? 0
          : n.sci.toLowerCase().startsWith(term)
            ? 1
            : n.first.startsWith(term)
              ? 2
              : n.key.includes(" " + term)
                ? 3
                : 4;
      buckets[rank].push(n);
    }
    results = buckets.flat();
    if (!term && mode === "browse" && status !== "extinct" && root === life) {
      const lead =
        "alcedo-atthis tyrannosaurus-rex agalychnis-callidryas panthera-tigris amanita-muscaria octopus-vulgaris danaus-plexippus pteropus-vampyrus ara-macao helianthus-annuus macrocystis-pyrifera mammuthus-primigenius"
          .split(" ")
          .map((k) => names[k])
          .filter((n) => n && (status === "all" || !n.extinct));
      const seen = new Set(lead);
      results = [...lead, ...results.filter((n) => !seen.has(n))];
    }
    show(first);
  }
  prev.onclick = () => show(page - 1);
  next.onclick = () => show(page + 1);
  pageNum.onchange = () => show(Math.floor(+pageNum.value || 1) - 1);
  pageNum.onkeydown = (e) => {
    if (e.key === "Enter") pageNum.blur();
  };
  range.onchange = filter.onchange = input.oninput = () => refresh();
  modal.onkeydown = (e) => {
    if (!modal.contains(input)) return;
    const buttons = [...items.querySelectorAll("button[data-do^=find],button[data-do^=choose]")];
    if (e.target === input && e.key === "Enter" && !e.isComposing) {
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
  refresh(restoreView?.page || 0);
  items.scrollTop = restoreView?.top || 0;
  if (!choosePair)
    modal.libraryState = () => ({
      group: g.id,
      mode,
      query: input.value,
      range: range.value,
      status: filter.value,
      page,
      top: items.scrollTop,
    });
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
  clearNotes();
  selection = null;
  picking = true;
  $("pick").hidden = false;
  $("pick").innerHTML =
    "<span>" +
    (compareA ? "Compare " + scientific(compareA) + " with another species" : "Select the first species") +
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
  const colA = "#146b99",
    colB = "#a64d13";
  const tip = (n, col, letter) =>
    '<div style="--tone:' +
    col +
    '"><strong class="letter">' +
    letter +
    "</strong>" +
    row(n, "find") +
    "</div>";
  const branch = (n, col, letter) => {
    const path = lineage(n)
      .slice(fork.depth + 1, -1)
      .reverse();
    return (
      '<section style="--tone:' +
      col +
      '"><h3><span>' +
      letter +
      "</span> " +
      scientific(n) +
      "</h3>" +
      (path.length ? pathHTML(path, col) : "<small>Joins the shared group directly.</small>") +
      "</section>"
    );
  };
  const intro =
    fork.note ||
    "This is the smallest group that contains both species in the atlas. Their lineages may have separated more recently.";
  dialog(
    "Shared ancestry",
    '<div class="duo">' +
      tip(a, colA, "A") +
      tip(b, colB, "B") +
      '</div><div class="split"><span></span><span></span></div>' +
      '<div class="meet"><small>Closest shared group' +
      (["Clade", "Group"].includes(rankText(fork)) ? "" : " · " + esc(rankText(fork))) +
      "</small><h2>" +
      scientific(fork) +
      "</h2>" +
      commonName(fork) +
      "<p>" +
      esc(intro) +
      "</p>" +
      age(fork) +
      '<div class="actions">' +
      btn("both/" + a.id + "/" + b.id, icon("branch") + "Highlight on tree", "primary") +
      btn("trace", "Trace both lineages") +
      '</div></div><div id="tracedPaths" hidden></div><div class="actions compareFoot">' +
      btn("pair/" + a.id, "Change second species", "plain") +
      btn("pair", "New comparison", "plain") +
      btn("share/compare/" + a.id + "/" + b.id, icon("share") + "Copy link", "plain") +
      "</div>",
    "comparison",
  );
  const toggle = modal.querySelector("[data-do=trace]"),
    paths = $("tracedPaths");
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", paths.id);
  toggle.onclick = () => {
    if (!paths.childElementCount) {
      paths.innerHTML =
        '<div class="twoRoutes">' +
        branch(a, colA, "A") +
        branch(b, colB, "B") +
        "</div><h3>Shared lineage</h3>" +
        pathHTML(lineage(fork).reverse(), "#226c50");
      loadPics(paths);
    }
    paths.hidden = !paths.hidden;
    toggle.setAttribute("aria-expanded", String(!paths.hidden));
    toggle.textContent = paths.hidden ? "Trace both lineages" : "Hide lineages";
    if (!paths.hidden)
      toggle.scrollIntoView({ block: "start", behavior: reduced.matches ? "instant" : "smooth" });
  };
  activeDialog = "compare";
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
      select(n, true);
      break;
    case "travel":
      travel(n);
      break;
    case "browse":
      showLibrary(n);
      break;
    case "image":
      enlarge(n);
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
      if (!navigator.clipboard) window.prompt("Copy this link", url);
      else
        navigator.clipboard.writeText(url).then(
          () => {
            const original = el.innerHTML;
            el.textContent = "Copied";
            window.setTimeout(() => {
              if (el.isConnected) el.innerHTML = original;
            }, 1600);
          },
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
  if (e.target.closest?.("#notes") && e.key !== "Escape") return;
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

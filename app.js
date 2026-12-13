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
const hashFor = (id) => "#" + id + "?tree";
const entryRoute = (n) => (n.leaf ? n.id : "notes/" + n.id);
const route = () =>
  selection
    ? entryRoute(selection)
    : highlight
      ? "compare/" + highlight.map((n) => n.id).join("/")
      : scope?.id || "life";
let states = [],
  barKey = "",
  savedTag = "",
  activeDialog = "",
  dialogReturn,
  compareA;
let usingKeyboard = false,
  notesOrigin;
document.addEventListener(
  "keydown",
  () => {
    usingKeyboard = true;
    if (hovered) markHover(null);
  },
  true,
);
document.addEventListener("pointerdown", () => (usingKeyboard = false), true);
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
  highlight = [a, b];
  barKey = "";

  framePair(a, b);
  writeHash("compare/" + a.id + "/" + b.id);
}
function framePair(a, b, now = false) {
  changeChart(shared(a, b), null, [a, b], null, now);
}
function saveState() {
  const next = {
    ...cam,
    field: fieldState(),
    node: selection?.id,
    first: chart.first?.id,
    scope: scope?.id,
    pair: highlight?.map((n) => n.id),
  };
  const tag = JSON.stringify(next);
  if (tag !== savedTag) {
    states.push(next);
    if (states.length > 90) states.shift();
    savedTag = tag;
  }
  $("back").disabled = false;
}
// Use the source lineage here. A family or subfamily with one illustrated
// descendant has no fork to draw, but still belongs in the reader's path.
function lineageBar(n, preview) {
  const chain = [];
  for (let k = n; k && k !== life; k = k.originalParent || k.up) chain.unshift(k);
  if (!chain.length) return "";
  const limit = w < 560 ? 2 : w < 790 ? 3 : w < 1010 ? 4 : w < 1260 ? 5 : w < 1600 ? 6 : 8;
  const shown = chain.slice(-limit);
  return shown
    .map((k) => {
      const role = rankOf(k);
      const info = "<small>" + esc(role) + "</small>" + scientific(k);
      if (preview || !names[k.id]) return '<span class="rung" title="' + esc(k.sci) + '">' + info + "</span>";
      return btn((k === n ? "info/" : "travel/") + k.id, info, "rung");
    })
    .join('<span class="turn" aria-hidden="true">›</span>');
}
function updateBar() {
  const preview = !highlight && (focusNode || hovered);
  const subject = fieldView?.subject;
  const focal = preview || selection || (fieldPins.has(subject) && subject) || fieldRoot();
  const group = fieldRoot();
  if ($("chartName").dataset.group !== group.id) {
    $("chartName").dataset.group = group.id;
    $("chartName").textContent = group === life ? "The Tree of Life" : plainName(group);
    $("chartName").title = group === life ? "Show all life" : plainName(group);
    $("brand").setAttribute("aria-label", $("chartName").textContent + " · Show all life");
    $("browse").title = group === life ? "Browse all species" : "Browse " + plainName(group);
  }
  const next = [focal?.id, !!preview, !!selection, !!states.length, cam.z === 0, w].join("|");
  $("less").disabled = cam.z < 0.001;
  $("more").disabled = cam.z > limit - 0.001;
  const scale = 2 ** cam.z;
  const indicator = (scale < 10 ? scale.toFixed(1).replace(/\.0$/, "") : fmt(Math.round(scale))) + "×";
  if ($("scale").textContent !== indicator) $("scale").textContent = indicator;
  if (barKey === next) return;
  barKey = next;
  $("back").disabled = !states.length && !selection && cam.z === 0 && scope === life;
  if (highlight) {
    const [a, b] = highlight;
    $("trail").innerHTML =
      btn("duo/" + a.id + "/" + b.id, scientific(shared(a, b)) + '<span class="more"> · Comparison</span>') +
      btn("clear", "Clear");
    return;
  }
  $("trail").innerHTML = focal === life ? "" : lineageBar(focal, preview);
}

function writeHash(id = route(), push = false) {
  let target = hashFor(id);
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
  const returnFocus = usingKeyboard && notes.contains(document.activeElement);
  notes.hidden = true;
  notes.replaceChildren();
  if (returnFocus) {
    const origin = notesOrigin?.isConnected && !notesOrigin.closest("[inert]") ? notesOrigin : plot;
    origin.focus({ preventScroll: true });
  }
  notesOrigin = null;
}
function hideNotes() {
  clearNotes();
  selection = null;
  const last = states.at(-1);
  if (
    last &&
    !last.node &&
    last.x === cam.x &&
    last.z === cam.z &&
    last.y === cam.y &&
    last.scope === scope.id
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

  if (!state) {
    whole(false);
    return;
  }
  closeModal();
  selection = null;
  clearNotes();
  if (state.pair) highlight = state.pair.map((id) => names[id]);
  const next = { x: state.x, y: state.y, z: state.z };
  if (scope.id !== state.scope || chart.first?.id !== state.first || highlight || chart.pair || state.field)
    changeChart(names[state.scope], names[state.first], highlight, next, false, state.field);
  else restore(next, 350);
  if (state.node) {
    showNotes(names[state.node]);
    writeHash();
  } else if (highlight) writeHash();
  else writeHash(state.scope);
  updateBar();
  if (state.library) {
    const v = state.library;
    showLibrary(names[v.group], v.mode, v.query, v);
  }
}
function whole(save = true) {
  if (save && (scope !== life || cam.z > 0 || selection || highlight)) saveState();
  closeModal();
  clearHighlight();
  stopPick();
  clearNotes();
  selection = null;
  if (scope !== life || chart.pair) changeChart(life);
  else restore(homeCamera(), 470);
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
function openCollection(group, subject, now = false) {
  if (!now) saveState();
  closeModal();
  clearHighlight();
  stopPick();
  selection = null;
  clearNotes();
  changeChart(group, null, null, null, true);
  const f = setField(group, anchor(cam, w / 2, h / 2), true);
  const target = subject ? frameSubject(f, subject) : { ...cam, z: 3.17 };
  restore(target, now ? 0 : 540);
  if (!now) writeHash("collection/" + group.id + (subject ? "/" + subject.id : ""), true);
}
function select(n, fromSearch = false) {
  if (!n) return;
  if (!fromSearch) halt();
  if (picking) {
    choose(n);
    return;
  }
  if (selection === n && !fromSearch) {
    if (n.leaf) enlarge(n);
    else travel(n);
    return;
  }
  const library = modal.open && modal.libraryState?.();
  saveState();
  if (fromSearch) clearHighlight();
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
  writeHash(entryRoute(n), true);
}
function readHash() {
  let [id, opt] = location.hash.slice(1).split("?");
  if (!/^(compare|list|notes|collection)\//.test(id) && id.includes("/") && names[id.split("/")[1]])
    id = id.split("/")[1];
  const options = new URLSearchParams(opt);

  scope = life;
  chart = null;
  cam = homeCamera();
  clearNotes();
  selection = null;
  closeModal();
  clearHighlight();
  stopPick();
  halt();
  setup();
  if (id.startsWith("collection/")) {
    const [, group, subject] = id.split("/");
    const g = names[group],
      n = names[subject];
    if (!g?.kids || g.leaf || (subject && (!n?.leaf || !contains(g, n)))) return explainMissing();
    openCollection(g, n, true);
  } else if (id?.startsWith("list/")) {
    const [, branch, offset, filter] = id.split("/");
    const g = names[branch];
    if (!g?.kids || g.leaf) return explainMissing();
    const query = options.get("q") || "";
    const status =
      filter === "1" || filter === "extinct" ? "extinct" : filter === "living" ? "living" : "all";
    const page = Math.floor(Math.max(0, Number(offset) || 0) / (flat(query) ? 12 : 24));
    showLibrary(g, "browse", query, { page, status });
  } else if (id.startsWith("notes/")) {
    const n = names[id.slice(6)];
    if (!n?.kids) return explainMissing();
    if (n !== life) go(n, true);
    showNotes(n);
  } else if (id?.startsWith("compare/")) {
    const [, a, b] = id.split("/");
    if (names[a]?.leaf && names[b]?.leaf && a !== b) compare(names[a], names[b], true);
    else explainMissing();
  } else if (id && id !== "life") {
    const n = names[id];
    if (n?.kids) {
      travel(n, true);
    } else explainMissing();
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
const descriptions = {
  holo: "Animals and their single-celled relatives",
  synapsids: "Mammals and extinct relatives such as Dimetrodon",
  euarch: "Primates, rodents, rabbits, colugos and tree shrews",
  opis: "The branches that include animals and fungi",
};
function commonName(n) {
  const name = descriptions[n.id] || line(n) || familiarNames[n.id];
  return name && name !== n.sci ? '<small class="ordinary">' + esc(name) + "</small>" : "";
}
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
  if (notes.hidden) {
    notes.classList.toggle("west", (fieldPins.get(n)?.x ?? active.get(n)?.x ?? w) > w / 2);
    notesOrigin = document.activeElement === document.body ? plot : document.activeElement;
  }
  const action = n.leaf
    ? btn("pair/" + n.id, icon("compare") + "Compare species", "primary")
    : btn("travel/" + n.id, icon("plus") + "<span>Explore " + scientific(n, false) + "</span>", "primary");
  const metadata = n.leaf
    ? n.extinct
      ? "Extinct species"
      : "Species"
    : esc(rankText(n)) + " · " + fmt(n.size) + " illustrated species" + (n.extinct ? " · All extinct" : "");
  notes.innerHTML =
    '<div class="head"><strong>' +
    metadata +
    "</strong>" +
    '<button class="copy" data-do="share/' +
    entryRoute(n) +
    '" title="Copy link" aria-label="Copy link">' +
    icon("share") +
    "</button>" +
    closeBtn("hide") +
    "</div>" +
    '<div class="identity"><div class="naming"><h2 id="noteName">' +
    scientific(n, false) +
    "</h2>" +
    commonName(n) +
    "</div>" +
    btn("image/" + n.id, '<span class="frame"></span>' + icon("full"), "hero") +
    "</div>" +
    '<div class="directions">' +
    action +
    (n.leaf
      ? fieldPins.has(n)
        ? ""
        : btn("collection/" + collectionRoot(n, life).id + "/" + n.id, "See with relatives")
      : btn("browse/" + n.id, icon("list") + "Browse species")) +
    "</div>" +
    (n.source?.period ? '<p class="period"><span>Known from</span> ' + esc(n.source.period) + "</p>" : "") +
    (n.note ? '<p class="description">' + esc(n.note) + "</p>" : "") +
    age(n);
  const hero = notes.querySelector("button.hero");
  hero.setAttribute("aria-label", n.leaf ? "Enlarge image and see credit" : "Identify the species pictured");
  picture(hero.querySelector(".frame"), n, true);
  if (window.ancestry) notes.append(window.ancestry(n));
  notes.insertAdjacentHTML("beforeend", moreSources(n));
  loadPics(notes);
  notes.hidden = false;
  notes.scrollTop = 0;

  render();
  if (usingKeyboard && !modal.open) notes.focus({ preventScroll: true });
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
  if (was === "compare" || (was === "library" && location.hash.startsWith("#list/"))) writeHash();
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
  // Keep names, sources and contributor notes intact. Older iNaturalist
  // captions repeat the licence and often credit the same person twice.
  let creator = p.credit
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^\(c\) /i, "© ");
  if (p.license === "CC0 1.0") {
    const prefixes = [
      "no rights reserved, uploaded by ",
      "aucun droit réservé, publiées par ",
      "hakları saklı değildir, yükleyen: ",
      "никакие права не защищены, загрузил ",
      "no hay derechos reservados, subido por ",
    ];
    const prefix = prefixes.find((text) => creator.startsWith(text));
    if (prefix) creator = creator.slice(prefix.length);
    if (creator === "no rights reserved") creator = "Original photo";
  } else if (/^CC BY/.test(p.license)) {
    creator = creator
      .replace(/ \(CC BY(?:-SA)? 4\.0\)$/, "")
      .replace(/^由 (.+) 所上傳的 \(c\) \1，保留部份權利CC BY(?:-SA)?$/, "© $1");
    // A comma can also introduce a second author or an institution.
    // Remove only the translated notices present in the source archive.
    const notices = [
      "some rights reserved",
      "certains droits réservés",
      "bazı hakları saklıdır",
      "sommige rechten voorbehouden",
      "einige Rechte vorbehalten",
      "alguns direitos reservados",
      "algunos derechos reservados",
      "alcuni diritti riservati",
      "μερικά δικαιώματα διατηρούνται",
      "néhány jog fenntartva",
      "保留部分权利",
    ];
    const legacy = creator.match(/^© (.+?)[,，] ?([^,，()（）]+)[（(]CC BY(?:-SA)?[）)](.*)$/);
    if (legacy && notices.includes(legacy[2].trim())) {
      const [, author, , suffix] = legacy;
      const uploader = suffix
        .replace(
          /^, (?:uploaded by|publiées par|yükleyen:|geüpload door|subido por|caricata da|feltöltötte:) /,
          "",
        )
        .replace(/^, 由 (.+) 上传$/, "$1");
      creator = "© " + author.trim() + (uploader === author ? "" : suffix);
    }
    if (p.license === "CC BY-SA 3.0") creator = creator.replace(/ \/ CC-BY-SA-3\.0$/, "");
    if (p.license === "CC BY-SA 4.0") creator = creator.replace(/ , License CC BY-SA$/, "");
  }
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
    credit.innerHTML = link("https://www.inaturalist.org/photos/" + n.im, "Image and credit on iNaturalist");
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
      "<p>Start with the kingfisher and trace its line back towards <b>Life</b>. Follow it through <b>Birds</b>, <b>Vertebrates</b> and <b>Animals</b>. The kingfisher belongs to all three groups.</p>" +
      "<p>Point to a picture or reach it with Tab to see its lineage below the chart. Select a picture for species notes. Select the image in the notes for the full frame, credit and licence.</p>" +
      "<h3>Look closer</h3><p>Scroll or pinch over a group. First the smaller branches appear. Keep going to see every species in that group arranged by relationship. Zoom over a portrait to keep that species in view among its relatives.</p>" +
      "<p>Use <b>+</b> to open the whole collection for the current chart. Drag the pictures or move the white rectangle on the little map below them. Zoom out to return to the tree.</p>" +
      '<div class="actions">' +
      btn("collection/life", "All species") +
      btn("collection/mammals", "Mammals") +
      btn("collection/frogs", "Frogs and toads") +
      "</div>" +
      "<p>Select a coloured circle to open a chart of that group. Select the chart’s root for its notes. <b>Back</b> retraces your steps. <b>All life</b> returns to the overview.</p>" +
      "<p><b>Browse</b> lists the species in the current group. <b>Search</b> covers the entire collection.</p>" +
      "<h3>Read the lineage</h3><p>A clade includes an ancestor and all its descendants. Some clades have a traditional rank, such as class or family. Mammals form a clade with the rank of class. In the notes, <b>Full lineage</b> gives the main ranks and <b>All branches</b> fills in the groups between them.</p>" +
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
function showLibrary(g = life, mode = "browse", start = "", restoreView = null) {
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
  filter.value = restoreView?.status || "all";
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
    if (mode === "browse") {
      // Older gallery links use a zero-based record offset and 1 for extinct.
      const status = { all: "0", extinct: "1", living: "living" }[filter.value];
      const hash = hashFor(["list", range.value, page * size, status].join("/"));
      const target = hash + (term ? "&q=" + encodeURIComponent(input.value) : "");
      if (location.hash !== target) history.replaceState({}, "", target);
    }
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
        !term || n.first === term || n.sci.toLowerCase() === term || n.captions?.has(term)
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
  $("trail").hidden = true;
  $("pick").hidden = false;
  $("pick").innerHTML =
    "<span>" +
    (compareA ? "Compare with " + esc(speciesTitle(compareA)) : "Select the first species") +
    "</span>" +
    btn("again", "Search") +
    closeBtn("stop");
  render();
}
function stopPick() {
  picking = false;
  $("trail").hidden = false;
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
      (["Clade", "Group", "Unranked"].includes(rankText(fork)) ? "" : " · " + esc(rankText(fork))) +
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
    case "collection":
      openCollection(n, names[k]);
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
      changeChart(scope);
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
$("browse").onclick = () => showLibrary(selection && !selection.leaf ? selection : fieldRoot());
$("compareBtn").onclick = () => startPair(selection?.leaf ? selection : null);
$("guide").onclick = () => guide();
$("back").onclick = back;
$("whole").onclick = $("brand").onclick = () => whole();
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
      changeChart(scope);
      writeHash();
    } else back();
  } else if (e.key === "/") $("find").click();
  else if (e.key === "Home") whole();
  else if (["=", "+", "-", "_"].includes(e.key)) step("=+".includes(e.key) ? 0.8 : -0.8);
  else if (e.key.startsWith("Arrow")) {
    checkpoint();
    pan(
      e.key === "ArrowRight" ? 104 : e.key === "ArrowLeft" ? -104 : 0,
      e.key === "ArrowDown" ? 104 : e.key === "ArrowUp" ? -104 : 0,
    );
  } else return;
  e.preventDefault();
});
window.addEventListener("hashchange", (event) => {
  // A key press can open notes and update history before a previous
  // fragment navigation reaches this listener. Do not replay the new
  // selection as a deep link and zoom away from the focused caption.
  if (event.newURL === location.href) readHash();
});
new ResizeObserver(() => {
  if (plot.clientWidth === w && plot.clientHeight === h) return;
  setup();
}).observe(plot);
for (const surface of [$("pins"), fieldButtons]) {
  surface.addEventListener("focusin", (e) => {
    if (!usingKeyboard) return;
    hovered = null;
    focusNode = names[e.target.dataset.id];
    render();
  });
  surface.addEventListener("focusout", () => {
    if (!focusNode) return;
    focusNode = null;
    queueMicrotask(() => {
      if (!focusNode) render();
    });
  });
}
readHash();

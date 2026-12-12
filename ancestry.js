"use strict";
(() => {
  // Ranks describe a classification. Counting forks in the picture would
  // give different answers as soon as a new sister species was added.
  const ranks = (table) =>
    new Map(Object.entries(table).flatMap(([rank, group]) => group.split(" ").map((name) => [name, rank])));
  const core = ranks(rankData.spine),
    extra = ranks(rankData.groups);
  const levels = ["Species", "Genus", "Family", "Order", "Class", "Phylum", "Kingdom", "Domain"];
  window.rankOf = function rankOf(n) {
    if (n.leaf) return "Species";
    if (!n.added) return core.get(n.id) || "Clade";
    if (rankData.special[n.id]) return rankData.special[n.id];
    // A one-child group omitted from the map has no representative.
    // Follow it to the next visible node before checking the binomial.
    // The index flags every genus whose descendants disagree.
    let visible = n;
    while (!visible.rep && visible.kids.length === 1) visible = visible.kids[0];
    if (visible.rep?.sci.startsWith(n.sci + " ")) return "Genus";
    return extra.get(n.sci) || "Group";
  };

  // The map suppresses single-child nodes. They still have a place in a
  // classification, so recover them without inventing a branch to click.
  function mainRanks(n) {
    const byRank = new Map();
    const genus = n.leaf && n.sci.split(" ")[0];
    for (let g = n; g; g = g.originalParent || g.up) {
      const r = rankOf(g);
      if (!byRank.has(r)) byRank.set(r, { rank: r, sci: g.sci, node: names[g.id] });
    }
    if (genus && byRank.get("Genus")?.sci !== genus) byRank.set("Genus", { rank: "Genus", sci: genus });
    if (n.source?.status === "ACCEPTED") {
      for (const rank of ["Family", "Order"]) {
        const sci = n.source[rank.toLowerCase()];
        if (sci && !byRank.has(rank)) byRank.set(rank, { rank, sci });
      }
    }
    // The map follows the two-domain model. Show the archaeal ancestry
    // of eukaryotes in context on the full path through the Asgard branch.
    if (contains(names.eukaryotes, n)) byRank.delete("Domain");
    return levels.map((r) => byRank.get(r)).filter(Boolean);
  }

  function rung({ rank, sci, node }, current) {
    const clickable = node && node !== current;
    const text = node
      ? namesHTML(node)
      : "<b>" + (rank === "Genus" ? "<i>" + esc(sci) + "</i>" : esc(sci)) + "</b>";
    const html = '<span class="line-rank">' + rank + '</span><span class="line-name">' + text + "</span>";
    return clickable
      ? btn("info/" + node.id, html + icon("next"), "line-rung")
      : '<div class="line-rung">' + html + "</div>";
  }
  function path(rows, tone, current) {
    return (
      '<div class="rank-route" style="--route-tone:' +
      esc(tone) +
      '">' +
      rows.map((r) => rung(r, current)).join("") +
      "</div>"
    );
  }
  window.lineageHTML = (arr, tone, current) =>
    path(
      arr.map((node) => ({ rank: rankOf(node), node })),
      tone,
      current,
    );

  // Each row is a disjoint set. At the next wider fork, exclude all
  // descendants of the branch we came from, including the selected tip.
  function relatives(n) {
    const groups = [];
    for (let child = n; child.up; child = child.up) {
      const group = child.up;
      if (group.size === child.size) continue;
      groups.push({ group, child, count: group.size - child.size });
    }
    return groups;
  }
  function sample({ group, child }) {
    let best;
    for (const k of group.kids) if (k !== child && (!best || k.rep.weight > best.weight)) best = k.rep;
    return best;
  }
  function previewLevels(groups) {
    // Start at the closest fork, then favour familiar ranks so that a
    // tree with many intervening clades still gives a useful comparison.
    const indexes = new Set([0]);
    for (let i = 1; i < groups.length && indexes.size < 3; i++)
      if (levels.includes(rankOf(groups[i].group))) indexes.add(i);
    for (let i = 1; i < groups.length && indexes.size < 3; i++) indexes.add(i);
    return [...indexes].sort((a, b) => a - b);
  }
  function compareButton(n, other) {
    if (!n.leaf) return "";
    const text = esc("Compare " + n.sci + " with " + other.sci);
    return (
      '<button class="kin-compare" data-do="duo/' +
      n.id +
      "/" +
      other.id +
      '" title="' +
      text +
      '" aria-label="' +
      text +
      '">' +
      icon("compare") +
      "</button>"
    );
  }
  function relative(n, other) {
    return '<div class="kin-row">' + row(other, "find") + compareButton(n, other) + "</div>";
  }

  function kinExample(n, branch, i) {
    const { group, count } = branch;
    const text = esc(
      "See " +
        fmt(count) +
        (count === 1 ? " relative" : " relatives") +
        " whose closest shared group is " +
        group.sci,
    );
    return (
      '<div class="kin-example"><button class="kin-group" data-index="' +
      i +
      '" aria-label="' +
      text +
      '" title="' +
      text +
      '"><span>' +
      rankOf(group) +
      " · " +
      scientific(group) +
      "</span><span>" +
      fmt(count) +
      (count === 1 ? " relative" : " relatives") +
      icon("next") +
      "</span></button>" +
      relative(n, sample(branch)) +
      "</div>"
    );
  }
  function kinList(root, n, groups, initial) {
    root.innerHTML =
      '<div class="kin-picker"><label for="kin-level">Closest shared branch</label>' +
      '<select id="kin-level"><option value="-1">All levels</option>' +
      groups
        .map(
          ({ group }, i) =>
            '<option value="' + i + '">' + esc(rankOf(group) + " · " + group.sci) + "</option>",
        )
        .join("") +
      '</select></div><div class="kin-stats"></div><div class="kin-results"></div>';
    const select = root.querySelector("select");
    const stats = root.querySelector(".kin-stats");
    const results = root.querySelector(".kin-results");
    select.value = String(initial);
    let page = 0;
    const step = 8;
    function update() {
      const all = select.value === "-1";
      const { group, child, count } = all ? { count: groups.length } : groups[+select.value];
      const first = page * step;
      const last = Math.min(first + step, count);
      let html = "";
      for (let i = first; i < last; i++) {
        if (all) html += kinExample(n, groups[i], i);
        else {
          let ix = group.lo + i;
          if (ix >= child.lo) ix += child.size;
          html += relative(n, tips[ix]);
        }
      }
      results.innerHTML = html;
      results.scrollTop = 0;
      loadPics(results);
      const unit = all ? "branch" : "relative";
      const desc =
        count === 1
          ? "1 " + unit
          : fmt(first + 1) + "–" + fmt(last) + " of " + fmt(count) + " " + (all ? "branches" : "relatives");
      stats.innerHTML =
        '<span aria-live="polite">' +
        desc +
        "</span>" +
        (count > step
          ? '<button aria-label="Previous relatives"' +
            (!first ? " disabled" : "") +
            ">" +
            icon("prev") +
            '</button><button aria-label="Next relatives"' +
            (last >= count ? " disabled" : "") +
            ">" +
            icon("next") +
            "</button>"
          : "");
      stats.querySelectorAll("button").forEach((b, i) => {
        b.onclick = () => {
          page += i ? 1 : -1;
          update();
          const controls = stats.querySelectorAll("button");
          (controls[i].disabled ? controls[1 - i] : controls[i]).focus({ preventScroll: true });
        };
      });
    }
    results.onclick = (e) => {
      const branch = e.target.closest("[data-index]");
      if (branch) {
        select.value = branch.dataset.index;
        page = 0;
        update();
        select.focus({ preventScroll: true });
      }
    };
    select.onchange = () => {
      page = 0;
      update();
    };
    update();
  }

  function openRoute(n, groups, mode, initial = -1) {
    const ranks = mainRanks(n),
      chain = lineage(n).reverse();
    const caveat = chain.some((g) => rankOf(g) === "Unranked")
      ? " We omit a rank where it conflicts with the species names or other ranks on the branch."
      : "";
    const views = [
      ...(ranks.length ? [["ranks", "Main ranks"]] : []),
      ["tree", "All branches"],
      ["kin", "Relatives"],
    ];
    dialog(
      "Lineage and relatives",
      '<div class="route-subject">' +
        namesHTML(n) +
        '</div><div class="route-switch">' +
        views.map(([key, title]) => '<button data-view="' + key + '">' + title + "</button>").join("") +
        '</div><div id="route-detail"></div>',
      "pedigree",
    );
    const root = $("route-detail");
    const buttons = modal.querySelectorAll("[data-view]");
    function draw(view) {
      for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.view === view));
      root.classList.toggle("show-kin", view === "kin");
      if (view === "kin") kinList(root, n, groups, initial);
      else if (view === "tree")
        root.innerHTML =
          "<p>Each step leads to a larger group. A clade contains a common ancestor and all its descendants." +
          caveat +
          "</p>" +
          lineageHTML(chain, n.colour, n);
      else
        root.innerHTML =
          "<p>The main ranks run from the most specific to the broadest." +
          caveat +
          "</p>" +
          path(ranks, n.colour, n);
      root.scrollTop = 0;
    }
    buttons.forEach((b) => {
      b.onclick = () => draw(b.dataset.view);
    });
    draw(mode === "ranks" && !ranks.length ? "tree" : mode);
  }

  window.ancestry = (n) => {
    const block = document.createElement("section");
    block.className = "kin";
    const groups = relatives(n);
    const max = 5;
    if (groups.length) {
      block.innerHTML =
        '<div class="kin-head"><h3>Relatives</h3><button class="kin-open">Full lineage ' +
        icon("next") +
        "</button></div>" +
        '<div class="kin-intro">Each relative is counted once, at the closest fork it shares with ' +
        scientific(n, false) +
        ".</div>" +
        previewLevels(groups)
          .map((i) => kinExample(n, groups[i], i))
          .join("") +
        '<button class="kin-more">Explore relatives by branch ' +
        icon("next") +
        "</button>";
      block.querySelector(".kin-open").onclick = () => openRoute(n, groups, "ranks");
      block.querySelector(".kin-more").onclick = () => openRoute(n, groups, "kin");
      block.querySelectorAll(".kin-group").forEach((b) => {
        b.onclick = () => openRoute(n, groups, "kin", Number(b.dataset.index));
      });
    }
    if (!n.leaf) {
      const children = document.createElement("div");
      children.className = "kin-children";
      children.innerHTML =
        "<h3>Within this group</h3>" +
        n.kids
          .slice(0, max)
          .map((k) => row(k, "info"))
          .join("") +
        (n.kids.length > max ? '<button class="kin-more">Show more branches</button>' : "");
      const more = children.querySelector(".kin-more");
      if (more) {
        let start = max;
        more.onclick = () => {
          const chunk = n.kids.slice(start, start + max);
          more.insertAdjacentHTML("beforebegin", chunk.map((k) => row(k, "info")).join(""));
          loadPics(children);
          start += chunk.length;
          if (start >= n.kids.length) more.remove();
        };
      }
      block.append(children);
    }
    return block;
  };
})();

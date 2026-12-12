"use strict";

// Picture credits stay with the specimen. Keep the tree functional offline
// and avoid requesting any observation until a reader asks for it.
function emblem(n, large = false) {
  const record = window.silhouettes?.[n.sci];
  if (!record)
    return large ? "" : `<span class="glyph smallpic">${icon(n.extinct ? "fossil" : "branch")}</span>`;
  const [uid, artist, pdm] = record;
  const src = `https://images.phylopic.org/images/${uid}/thumbnail/192x192.png`;
  const graphic = `<img class="silhouette" src="${src}" alt="" draggable="false" referrerpolicy="no-referrer">`;
  if (!large) return graphic;
  return `<figure class="outline">${graphic}<figcaption>${ref("https://www.phylopic.org/images/" + uid, "PhyloPic")} · ${esc(artist)} · ${ref("https://creativecommons.org/publicdomain/" + (pdm ? "mark" : "zero") + "/1.0/", pdm ? "Public domain" : "CC0")}</figcaption></figure>`;
}
document.addEventListener(
  "error",
  (e) => {
    const target = e.target;
    if (!target.matches?.(".silhouette")) return;
    if (target.closest("figure")) target.closest("figure").hidden = true;
    else target.outerHTML = `<span class="glyph smallpic">${icon("branch")}</span>`;
  },
  true,
);
const fieldCache = new Map();
let lastRequest = 0;
function photoControl(n) {
  if (!n.extra || !n.leaf || n.extinct) return "";
  return `<button class="secondary wide" data-field="${n.id}">Look for photos on iNaturalist ${icon("search")}</button>`;
}
async function fieldPhotos(n) {
  showDialog(n.sci, "<p>Looking for openly licensed photographs on iNaturalist…</p>");
  const body = modal.querySelector(".body");
  const href = "https://www.inaturalist.org/observations?taxon_name=" + encodeURIComponent(n.sci);
  try {
    if (!fieldCache.has(n.id)) {
      if (Date.now() - lastRequest < 1300) {
        body.innerHTML = "<p>Allow a moment between photo searches, then try again.</p>";
        return;
      }
      lastRequest = Date.now();
      const query = new URLSearchParams({
        taxon_name: n.sci,
        photos: "true",
        quality_grade: "research",
        photo_license: "cc0",
        order_by: "votes",
        per_page: 8,
      });
      const r = await fetch("https://api.inaturalist.org/v1/observations?" + query, {
        referrerPolicy: "no-referrer",
        credentials: "omit",
        signal: AbortSignal.timeout(12000),
      });
      if (!r.ok) throw Error("No response");
      const matches = (await r.json()).results
        .filter((o) => o.taxon?.name === n.sci && o.taxon.rank === "species" && Number.isInteger(o.id))
        .map((o) => {
          const im = o.photos.find(
            (img) =>
              img.license_code === "cc0" &&
              !img.hidden &&
              /^https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/\d+\/square\.(jpg|jpeg|png)$/i.test(
                img.url,
              ),
          );
          if (!im) return "";
          const imageURL = im.url.replace("/square.", "/medium.");
          return `<figure class="external"><img referrerpolicy="no-referrer" alt="${esc(n.sci)}" src="${esc(imageURL)}"><figcaption class="minor">${esc(im.attribution)} · ${ref("https://www.inaturalist.org/observations/" + o.id, "Observation")} · ${ref("https://creativecommons.org/publicdomain/zero/1.0/", "CC0")}</figcaption></figure>`;
        })
        .filter(Boolean)
        .slice(0, 3);
      fieldCache.set(n.id, matches);
    }
    const photos = fieldCache.get(n.id);
    body.innerHTML =
      (photos.length
        ? '<p class="minor">Research-grade identifications by the iNaturalist community. These records can change as observers review them.</p>' +
          photos.join("")
        : "<p>No public-domain photograph came up under this exact scientific name.</p>") +
      ref(href, "See observations on iNaturalist");
  } catch {
    body.innerHTML =
      "<p>The iNaturalist photo service could not be reached.</p>" +
      ref(href, "See observations on iNaturalist");
  }
}

async function paleoRecord(n) {
  const id = -(n.taxon || reg.links[n.id]?.[2]);
  const uri = `https://paleobiodb.org/data1.2/taxa/single.json?id=${id}&show=attr,class,app,ref&vocab=pbdb`;
  showDialog(
    n.sci,
    `<p class="minor">Paleobiology Database · Taxon ${id}</p>
 <p>${esc(n.note || n.interval || n.name)}</p>
 <div class="recordData"><p class="minor">Looking up the original reference…</p></div>
 ${ref(uri, "Download the source record")}`,
  );
  const panel = modal.querySelector(".recordData");
  try {
    const response = await fetch(uri, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(10000),
    });
    const r = (await response.json()).records[0];
    if (+r.orig_no !== id) throw Error();
    const range = [...new Set([r.early_interval, r.late_interval].filter(Boolean))].join(" to ");
    const classification = [r.phylum, r.class, r.order, r.family, r.genus]
      .filter((k) => k && !k.startsWith("NO_"))
      .map(esc)
      .join(" › ");
    panel.innerHTML = `<h3><i>${esc(r.taxon_name)}</i> ${esc(r.taxon_attr)}</h3><p class="minor">${classification}</p>
   ${r.n_occs && range ? `<h3>${fmt(Number(r.n_occs))} recorded occurrence${r.n_occs === 1 ? "" : "s"}</h3><p>${esc(range)}</p><p class="minor">These are intervals assigned to fossil finds. The species may have lived for only part of an interval, or survived outside those dates.</p>` : ""}
   ${r.primary_reference ? `<h3>Primary reference</h3><p>${esc(r.primary_reference)}</p>` : ""}`;
  } catch {
    panel.innerHTML =
      "<p>The latest database entry could not be reached. The atlas record above is available offline.</p>";
  }
}

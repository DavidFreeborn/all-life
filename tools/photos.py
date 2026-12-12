"""Collect unique open species portraits chosen by iNaturalist contributors.

Run from the repository root with Python 3 and requests. The optional
--offline flag reads only previously saved responses. No API keys are used.
The resulting .work/photos.json holds metadata only, keyed by binomial.
.work/counts.json gives iNaturalist observation counts for the active names
checked, including those for which a different source supplies a portrait.
Use the credit string, link to https://www.inaturalist.org/photos/{photo}
and show the photo's licence (CC BY 4.0, CC BY-SA 4.0 or CC0 1.0).

Sampling deliberately covers multiple parts of the taxonomic tree. Rank in
this sample reflects observation frequency, geographic biases and licence
availability. It cannot estimate relative species richness.

After preparing the EOL index, iNaturalist taxonomy archive and temporary
Open Tree database, run python tools/photos.py --check-placements to write
.work/conflicts.json. The check screens candidate names before illustration
selection. It allows finer taxonomic differences within a named branch.
"""
import argparse
import csv
import gzip
import io
import json
import re
import sqlite3
import time
from pathlib import Path
from zipfile import ZipFile

import requests

WORK = Path(".work")
CACHE = WORK / "inat-portraits"
API = "https://api.inaturalist.org/v1/taxa"


def check_placements():
    """Exclude incompatible or ambiguous placements from either photo source.

    Requires inat.zip, the temporary names.db, and the two portrait indexes.
    A binomial alone can be ambiguous. Check agreement above genus as well.
    """
    candidates, image_names = {}, {}
    conflicts = set()
    for path in [WORK / "bulk/photos.json", WORK / "photos.json"]:
        for name, item in json.loads(path.read_text("utf8")).items():
            candidates.setdefault(name, set()).add(str(item["taxon"]))
            previous = image_names.setdefault(item["photo"], name)
            if previous != name:
                conflicts.update((previous, name))
    tree = json.loads(Path("data.js").read_text("utf8").split("=", 1)[1].strip(" ;\n"))
    ancestry = {}
    for key, node in tree.items():
        ancestry[key] = ancestry.get(node["parent"], set()) | {node["sci"]}
    db = sqlite3.connect("file:.work/names.db?mode=ro", uri=True)
    db.execute("BEGIN")
    required = {
        "Animalia": "Animalia", "Plantae": "Archaeplastida",
        "Fungi": "Fungi", "Bacteria": "Bacteria", "Archaea": "Archaea",
        "Reptilia": "Sauropsida", "Arachnida": "Chelicerata",
        "Magnoliopsida": "Angiospermae", "Liliopsida": "Angiospermae",
        "Orthoptera": "Polyneoptera",
    }
    known = {t["sci"] for t in tree.values() if "source" not in t}
    # A broad agreement such as Animalia cannot justify a species under a
    # different represented family. Check in both directions at stable ranks.
    named_families = {g for g in known if g.endswith(("idae", "aceae"))
                      and g not in {"Polypodiidae", "Magnoliidae"}}
    named_orders = {g for g in known if g.endswith(("ales", "iformes"))
                    and g not in {"Decapodiformes", "Lemuriformes",
                                  "Simiiformes", "Vombatiformes"}} | {
                        "Odonata", "Hemiptera", "Lepidoptera", "Hymenoptera",
                        "Coleoptera", "Diptera", "Araneae", "Primates", "Rodentia",
                        "Carnivora", "Anura", "Caudata", "Testudines"}
    conflicts.update(name for name, ids in candidates.items() if len(ids) > 1)
    checked = set()
    with ZipFile(WORK / "inat.zip") as archive:
        taxa = io.TextIOWrapper(archive.open("taxa.csv"), encoding="utf8", newline="")
        for row in csv.reader(taxa):
            name = row[13]
            if name not in candidates or row[14].lower() != "species":
                continue
            if row[0] not in candidates[name] or name in checked:
                conflicts.add(name)
                continue
            checked.add(name)
            record = db.execute("select anchor,trail from species where name=?", (name,)).fetchone()
            if record is None:
                continue
            branch = ancestry[record[0]]
            path = branch | set(record[1].split("/"))
            ranks = {required.get(g, g) for g in row[4:9] if g}
            if (not (ranks & path) or (ranks & known) - path
                    or (row[7] and (branch & named_orders) - {row[7]})
                    or (row[8] and (branch & named_families) - {row[8]})):
                conflicts.add(name)
    db.close()
    conflicts.update(candidates.keys() - checked)
    print("Excluded names", len(conflicts), "of", len(candidates))
    save(sorted(conflicts), "conflicts")


# Number of 200-record pages to request from each group. Read one page per
# group per round so the early part of the sample also spans the tree.
SAMPLING = [
    # All species, birds, mammals, reptiles, amphibians, ray-finned fish
    (0, 50), (3, 50), (40151, 25), (26036, 18), (20978, 16), (47178, 36),
    # Molluscs, arachnids, plants, insects, fungi
    (47115, 30), (47119, 20), (47126, 50), (47158, 50), (47170, 30),
    # Malacostracans, cnidarians, chromists, protozoa, echinoderms
    (47187, 20), (47534, 12), (48222, 8), (47686, 4), (47549, 6),
    # Sharks and rays, annelids, monocots, mosses, ferns
    (47273, 8), (47491, 7), (47163, 18), (311249, 8), (121943, 10),
    # Conifers, sponges, butterflies and moths, beetles, bees and relatives
    (136329, 4), (48824, 5), (47157, 50), (47208, 50), (47201, 50),
    # Dragonflies and damselflies, daisies, legumes, orchids, roses
    (47792, 12), (47604, 38), (47122, 28), (47217, 34), (47148, 12),
    # Grasses, true bugs, grasshoppers and relatives, flies, sac fungi
    (47434, 18), (47744, 35), (47651, 20), (47822, 35), (48250, 20),
]


def load_page(session, taxon, page, offline):
    path = CACHE / f"{taxon}-{page}.json.gz"
    if path.exists():
        return json.loads(gzip.decompress(path.read_bytes()))
    if offline:
        return []
    params = dict(rank="species", per_page="200", order_by="observations_count",
                  is_active="true", page=page, locale="en")
    if taxon:
        params["taxon_id"] = taxon
    for attempt in range(3):
        # iNaturalist recommends no more than 60 requests a minute.
        time.sleep(max(0, session.last_time + 1.05 - time.monotonic()))
        session.last_time = time.monotonic()
        try:
            response = session.get(API, params=params, timeout=20)
            if response.status_code == 429:
                time.sleep(65)
                continue
            response.raise_for_status()
            data = response.json()["results"]
            path.write_bytes(gzip.compress(json.dumps(data).encode(), compresslevel=2))
            return data
        except requests.RequestException as exc:
            print("Request error", exc, flush=True)
            if attempt == 2:
                raise
            time.sleep(4 * (attempt + 1))
    raise RuntimeError("Rate limited")


def portrait(t):
    p = t.get("default_photo") or {}
    if not t["is_active"] or t.get("extinct") or t.get("provisional"):
        return
    if not re.fullmatch(r"[A-Z][a-z]+ [a-z][a-z-]+", t["name"]):
        return
    if p.get("license_code") not in ("cc-by", "cc-by-sa", "cc0"):
        return
    if any(not f.get("resolved") for f in p.get("flags") or []):
        return
    dim = p.get("original_dimensions") or {}
    if min(dim.get("height") or 500, dim.get("width") or 500) < 220:
        return
    url = p.get("medium_url") or ""
    if not url.startswith(f"https://inaturalist-open-data.s3.amazonaws.com/photos/{p['id']}/medium."):
        return
    return dict(taxon=t["id"], photo=p["id"], url=url, license=p["license_code"],
                credit=p["attribution"], common=t.get("preferred_common_name") or "",
                count=t["observations_count"], group=t.get("iconic_taxon_name") or "")


def save(items, stem):
    if not items and stem != "conflicts":
        raise RuntimeError("No records available from the cache or the network")
    tmp = WORK / f"{stem}.tmp"
    tmp.write_text(json.dumps(items, ensure_ascii=False), encoding="utf-8")
    tmp.replace(WORK / f"{stem}.json")


def collect(offline, rounds, counts_only):
    CACHE.mkdir(exist_ok=True, parents=True)
    session = requests.Session()
    session.headers["User-Agent"] = "TreeOfLifeAtlas/1.0 (https://github.com/DavidFreeborn/all-life)"
    session.last_time = 0
    items, seen, counts = {}, set(), {}
    finished = set()
    for page in range(1, rounds + 1):
        for taxon, pages in SAMPLING:
            if page > pages or taxon in finished:
                continue
            records = load_page(session, taxon, page, offline)
            for t in records:
                if (t["is_active"] and not t.get("extinct") and not t.get("provisional")
                        and re.fullmatch(r"[A-Z][a-z]+ [a-z][a-z-]+", t["name"])):
                    counts[t["name"]] = t["observations_count"]
                if counts_only:
                    continue
                data = portrait(t)
                if data and data["photo"] not in seen and t["name"] not in items:
                    items[t["name"]] = data
                    seen.add(data["photo"])
            if len(records) < 200:
                finished.add(taxon)
        if len(finished) == len(SAMPLING):
            break
        print("Round", page, "names", len(counts), "portraits", len(items), flush=True)
        if not offline:
            save(items, "photos")
            save(counts, "counts")
    if not counts_only:
        save(items, "photos")
    save(counts, "counts")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check-placements", action="store_true",
                        help="Check both photo indexes against iNaturalist taxonomic ranks")
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--rounds", type=int, default=10, choices=range(1, 51))
    parser.add_argument("--counts-only", action="store_true",
                        help="Refresh only the counts from the local cache")
    args = parser.parse_args()
    if args.check_placements:
        check_placements()
    else:
        collect(args.offline or args.counts_only, args.rounds, args.counts_only)

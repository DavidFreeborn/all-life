"""Offline audit of the distributed atlas. Requires Pillow with WebP support.

Checks file and pixel equality, links and attribution as recorded in this edition.
It cannot certify the identity of an organism or test live external URLs.
No build cache, downloaded taxonomies, API access or running site is needed.
"""
from base64 import b64decode
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
STRIDE = 16
LICENCES = {"cc0": "CC0", "cc-by": "CC BY", "cc-by-sa": "CC BY-SA"}


def check(ok, message):
    if not ok:
        raise ValueError(message)


def script(path, prefix, suffix=";"):
    body = (ROOT / path).read_text(encoding="utf8").strip()
    while body.startswith("//"):
        body = body.split("\n", 1)[1].lstrip()
    check(body.startswith(prefix) and body.endswith(suffix), f"Bad wrapper in {path}")
    return json.loads(body[len(prefix):-len(suffix)])


def positive(value):
    return type(value) is int and 0 < value < 2**53


def commons(sci, src):
    for field in ("credit", "license", "terms", "source", "page", "file"):
        check(src[field].strip(), f"{sci} missing {field}")
    source, page = urlsplit(src["source"]), urlsplit(src["page"])
    check((source.scheme, source.netloc) == ("https", "commons.wikimedia.org")
          and source.path.startswith("/wiki/File:")
          and unquote(source.path[11:]).replace("_", " ") == src["file"].replace("_", " "),
          f"{sci} incorrect Commons link")
    check((page.scheme, page.netloc) == ("https", "en.wikipedia.org")
          and page.path.startswith("/wiki/") and len(page.path) > 6, f"{sci} bad article link")
    check(src.get("taxon") is None or positive(src["taxon"]), f"{sci} invalid GBIF ID")
    label = src["license"]
    terms = {
        "CC0": "https://creativecommons.org/publicdomain/zero/1.0",
        "Public domain": "https://commons.wikimedia.org/wiki/Commons:Public_domain",
    }.get(label)
    if not terms:
        match = re.fullmatch(r"CC (BY(?:-SA)?) ([234]\.[05])(?: ([a-z]{2}))?", label)
        check(match, f"{sci} unsupported licence {label}")
        terms = f"https://creativecommons.org/licenses/{match[1].lower()}/{match[2]}"
        if match[3]:
            terms += "/" + match[3]
    check(src["terms"].rstrip("/").removesuffix("/deed.en") == terms,
          f"{sci} licence does not match its link")


def image(key, raw, licence):
    check(raw[:4] == b"RIFF" and raw[8:12] == b"WEBP"
          and int.from_bytes(raw[4:8], "little") + 8 == len(raw), f"{key} invalid WebP")
    with Image.open(BytesIO(raw), formats=("WEBP",)) as im:
        check(im.n_frames == 1 and min(im.size) > 0, f"{key} invalid dimensions or frame count")
        im.load()
        digest = sha256(str(im.size).encode() + im.convert("RGBA").tobytes()).digest()
    return key, licence, sha256(raw).digest(), digest, len(raw)


def plate(job):
    index, rows = job
    items = script(f"plates/{index}.js", f"addPlate({index},", ");")
    check(len(items) == len(rows), f"Wrong number of images in plate {index}")
    results = []
    for data, entry in zip(rows, items):
        key = data[2]
        photo, licence, credit, ext, base = entry
        check(positive(photo) and photo == data[6], f"{key} wrong photo ID in plate {index}")
        # Some iNaturalist objects really have a trailing dot and no extension.
        check(re.fullmatch("(?:jpe?g|png|gif)?", ext, re.I), f"{key} invalid original image extension")
        # Localised CC0 notices can consist simply of “no rights reserved”.
        check(licence in LICENCES and credit.strip()
              and (licence == "cc0" or re.search(LICENCES[licence] + r"(?![A-Z-])", credit)),
              f"{key} missing or inconsistent credit {credit!r} ({licence})")
        results.append(image(key, b64decode(base, validate=True), licence))
    return results


def main():
    atlas = script("data.js", "window.atlas = ")
    field = script("field.js", "window.field=")
    leaves = {k: n for k, n in atlas.items() if "source" in n}
    groups = set(atlas) - leaves.keys()
    seen = defaultdict(dict)
    licences = Counter()
    total = 0

    def unique(category, value, key):
        old = seen[category].get(value)
        check(old is None, f"Repeated {category} for {old} and {key}")
        seen[category][value] = key

    def count(key, licence, raw_hash, pixel_hash, size):
        nonlocal total
        unique("WebP file", raw_hash, key)
        unique("decoded pixels", pixel_hash, key)
        licences[licence] += 1
        total += size

    check({p.name for p in (ROOT / "assets").glob("*.webp")} == {f"{k}.webp" for k in leaves},
          "Missing or unreferenced Commons images")
    for k, n in leaves.items():
        sci, src = n["sci"], n["source"]
        check(n["parent"] in groups and n["photo"] == k == sci.lower().replace(" ", "-"),
              f"{k} bad editorial image reference")
        unique("species", sci, sci)
        unique("Commons file", src["file"].replace("_", " "), sci)
        if src.get("taxon") is not None:
            unique("GBIF ID", src["taxon"], sci)
        commons(sci, src)
        count(*image(sci, (ROOT / "assets" / (k + ".webp")).read_bytes(), src["license"]))
    print(f"Checked {len(leaves):,} Commons images in {len(groups)} named branches.", flush=True)
    for anchor, trail, sci, label, ott, taxon, photo, popularity in field:
        check(anchor in groups and (not trail or re.fullmatch(r"[A-Za-z-]+(?:/[A-Za-z-]+)*", trail)),
              f"{sci} invalid placement")
        check(re.fullmatch(r"[A-Z][a-z-]+ [a-z-]+", sci)
              and sci.lower().replace(" ", "-") not in atlas, f"{sci} invalid or repeated key")
        unique("species", sci, sci)
        for category, value in [("OTT ID", ott), ("iNaturalist taxon", taxon), ("photo ID", photo)]:
            check(positive(value), f"{sci} invalid {category}")
            unique(category, value, sci)
    jobs = [(i // STRIDE, field[i:i + STRIDE]) for i in range(0, len(field), STRIDE)]
    check({p.name for p in (ROOT / "plates").glob("*.js")} == {f"{i}.js" for i, _ in jobs},
          "Missing or unreferenced image plates")
    with ThreadPoolExecutor(max_workers=4) as pool:
        for batch in pool.map(plate, jobs):
            for result in batch:
                count(*result)
    check(sum(licences.values()) == len(seen["species"]), "Incomplete image coverage")
    print(f"Checked {len(field):,} field photos in {len(jobs):,} packets.")
    print(f"{len(seen['species']):,} unique species, images and pixel hashes. {total:,} WebP bytes.")
    print(f"{len(seen['GBIF ID'])} optional GBIF IDs. Licence counts: {dict(sorted(licences.items()))}")


if __name__ == "__main__":
    main()

"""Prepare openly licensed observations from the Encyclopedia of Life archive.

Input .work/bulk/inat.tgz: https://zenodo.org/records/13321604/files/inat_images_100limit.tar.gz
MD5 9dcda3dafb7b2a4c5c56d560b272bd58 (GBIF research grade observations).
Input .work/inat.zip: iNaturalist taxonomy, as described in README.md.

This step produces candidates only. Source licences or availability can change.
Check image files before publishing. Archive observation totals are capped at
100 per taxon, so do not use them as abundance or popularity estimates.
"""
import csv
import io
import json
from pathlib import Path
import re
import tarfile
from collections import Counter
from zipfile import ZipFile


WORK = Path(__file__).resolve().parents[1] / ".work"
OUT = WORK / "bulk"
URL = "https://inaturalist-open-data.s3.amazonaws.com/photos/"
PHOTO = re.compile(re.escape(URL.encode()) + rb"([0-9]+)/original\.(?i:(jpe?g|png))")
TERMS = {
    b"http://creativecommons.org/licenses/by/4.0/": "cc-by",
    b"http://creativecommons.org/licenses/by-sa/4.0/": "cc-by-sa",
}


def taxonomy():
    """Use the current name only if the archival binomial still agrees."""
    with ZipFile(WORK / "inat.zip") as source:
        def rows(name):
            return csv.reader(io.TextIOWrapper(source.open(name + ".csv"),
                                               encoding="utf8", newline=""))
        english = {}
        for r in rows("VernacularNames-english"):
            if len(r) > 4 and r[2] == "en" and 0 < len(r[1]) < 65 and not r[3] and not r[4]:
                english.setdefault(r[0], " ".join(r[1].split()))
        return {r[0]: (r[13], english.get(r[0], ""), r[6] or r[4])
                for r in rows("taxa") if r[14].lower() == "species"}


def photos(rows):
    """Index a few independent CC BY and CC BY-SA contributors per taxon."""
    choices = {}
    skipped = Counter()
    seen = set()
    for row in rows:
        r = row.split(b"\t")
        if len(r) != 13 or r[10] not in TERMS:
            continue
        match = PHOTO.fullmatch(r[6])
        if not match or not r[11].strip():
            continue
        photo = int(match[1])
        if photo in seen:
            skipped["dup"] += 1
            continue
        seen.add(photo)
        owner = " ".join(r[11].decode("utf8").split())
        batch = choices.setdefault(r[1], {})
        option = (photo, match[2].decode("ascii"), TERMS[r[10]])
        if owner not in batch or batch[owner] < option:
            batch[owner] = option
        if len(batch) > 4:
            del batch[min(batch, key=batch.get)]
    print("Archived taxa with open candidates", len(choices), skipped, flush=True)
    return choices


def assemble(rows, choices, taxa):
    records, extras = {}, {}
    ambiguous = set()
    for line in rows:
        r = line.rstrip(b"\n").split(b"\t")
        if len(r) != 10 or r[9] != b"species" or r[0] not in choices:
            continue
        tid = r[1].rsplit(b"/", 1)[-1].decode()
        if tid not in taxa:
            continue
        name, common, group = taxa[tid]
        if (not re.fullmatch(r"[A-Z][a-z-]+ [a-z][a-z-]+", name)
                or name != " ".join(r[2].decode("utf8").split()[:2])):
            continue
        if name in records:
            ambiguous.add(name)
            continue
        options = []
        for owner, (photo, ext, code) in sorted(choices[r[0]].items(),
                                                 key=lambda item: item[1], reverse=True):
            license_name = "CC BY 4.0" if code == "cc-by" else "CC BY-SA 4.0"
            options.append(dict(taxon=int(tid), photo=photo, url=f"{URL}{photo}/medium.{ext}",
                                license=code, credit=f"© {owner} ({license_name})",
                                common=common, count=0, group=group))
        records[name] = options[0]
        if len(options) > 1:
            extras[name] = options[1:]
    for name in ambiguous:
        records.pop(name, None)
        extras.pop(name, None)
    assert len({r["photo"] for r in records.values()}) == len(records)
    print("Species", len(records), "with alternatives", len(extras),
          Counter(r["license"] for r in records.values()), flush=True)
    for key, dataset in [("photos", records), ("extras", extras)]:
        target = OUT / f"{key}.json"
        temp = target.with_suffix(".tmp")
        temp.write_text(json.dumps(dataset, ensure_ascii=False, separators=(",", ":")),
                        encoding="utf8")
        temp.replace(target)


if __name__ == "__main__":
    taxa = taxonomy()
    with tarfile.open(OUT / "inat.tgz", "r:gz") as archive:
        for member in archive:
            if member.name == "./media_resource.tab":
                choices = photos(archive.extractfile(member))
            elif member.name == "./taxon.tab":
                assemble(archive.extractfile(member), choices, taxa)

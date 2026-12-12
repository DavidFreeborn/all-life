"""Build or audit the map's small, local WebP sheets from the distributed portraits.

Run python tools/previews.py --build to regenerate after changing data, order or
framing, then python tools/previews.py to audit. Requires Node and Pillow with
WebP support. No network requests or private build inputs are used.
"""
import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageOps, ImageChops, ImageStat


ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "previews"

# Ask the actual viewer for each slot and crop instead of implementing its
# hierarchy a second time. Only index creation is needed, with no document.
ORDER = """
const vm = require("node:vm"), fs = require("node:fs");
const scope = vm.createContext({performance, Image: class {decode(){return new Promise(()=>{})}}});
scope.window = scope;
for (const name of ["data","catalog","group-plates","field","common","species","previews"])
  vm.runInContext(fs.readFileSync(name+".js", "utf8"),scope);
process.stdout.write(vm.runInContext(`(() => {
  const slots = previewSlots(), ordered = [];
  for (const t of tips) {
    const pos = slots[t.lo]-1;
    if (ordered[pos]) throw Error("Duplicate preview slot " + pos);
    ordered[pos] = [t.id, t.field, t.im, focalPoints[t.id] || "50% 50%"];
  }
  if(ordered.length !== tips.length) throw Error("Wrong number of preview slots");
  return JSON.stringify(ordered);
})()`,scope));
"""


@lru_cache(maxsize=96)
def packet(index):
    source = (ROOT / "plates" / f"{index}.js").read_text(encoding="utf8").strip()
    key = f"addPlate({index},"
    if not source.startswith(key) or not source.endswith(");"):
        raise ValueError(f"Invalid portrait pack {index}")
    return json.loads(source[len(key):-2])


def tile(row, stride):
    key, field, photo, focus = row
    if field is None:
        data = (ROOT / "assets" / (key + ".webp")).read_bytes()
    else:
        entry = packet(field // 16)[field % 16]
        if entry[0] != photo:
            raise ValueError(f"Wrong photo for {key}")
        data = base64.b64decode(entry[4], validate=True)
    with Image.open(BytesIO(data)) as im:
        focus = tuple(float(x.strip("%")) / 100 for x in focus.split())
        return ImageOps.fit(im.convert("RGB"), (stride, stride), Image.Resampling.LANCZOS,
                            centering=focus)


def sheet(job):
    key, rows, build = job
    dest = DEST / f"{key}.webp"
    stride = 128 if key < 8 else 64
    pad = stride // 32
    size = (stride * 8, stride * 8)
    source = Image.new("RGB", size)
    for idx, row in enumerate(rows):
        source.paste(tile(row, stride), (idx % 8 * stride, idx // 8 * stride))
    if build:
        source.save(dest, "WEBP", quality=76 if key < 8 else 36, method=4)
    hashes = []
    with Image.open(dest, formats=("WEBP",)) as image:
        if image.size != size:
            raise ValueError(f"Incorrect grid size in {dest}")
        image.load()
        # Validate every live cell against the matching full-size portrait.
        for idx, row in enumerate(rows):
            x, y = idx % 8 * stride, idx // 8 * stride
            box = (x + pad, y + pad, x + stride - pad, y + stride - pad)
            actual = image.crop(box)
            hashes.append(sha256(actual.tobytes()).digest())
            diff = ImageChops.difference(source.crop(box), actual)
            if sum(ImageStat.Stat(diff).mean) / 3 > 30:
                raise ValueError(f"Image mismatch for {row[0]} in {dest}")
    return hashes, dest.stat().st_size


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", action="store_true")
    args = parser.parse_args()
    rows = json.loads(subprocess.check_output(["node", "-e", ORDER], cwd=ROOT))
    if args.build:
        DEST.mkdir(exist_ok=True)
    jobs = [(i // 64, rows[i:i + 64], args.build) for i in range(0, len(rows), 64)]
    hashes, total = set(), 0
    with ThreadPoolExecutor(max_workers=4) as pool:
        for n, (pixels, size) in enumerate(pool.map(sheet, jobs), 1):
            hashes.update(pixels)
            total += size
            if n % 100 == 0:
                print(f"Checked {n} sheets, {total:,} bytes", flush=True)
    if len(hashes) != len(rows):
        raise ValueError("Missing or duplicate preview pixels")
    if {f.name for f in DEST.glob("*.webp")} != {f"{i}.webp" for i, _, _ in jobs}:
        raise ValueError("Unexpected preview files")
    print(f"{len(rows):,} unique portraits, {len(jobs)} sheets, {total:,} bytes")


if __name__ == "__main__":
    main()

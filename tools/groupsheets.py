"""Build or verify the map's compact sheets for automatically grouped taxa.

Run python tools/groupsheets.py --build to regenerate after changing portraits,
groups or traversal order. Run without arguments for a read-only comparison
with the original portraits. Requires Node and Pillow with WebP support.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
import subprocess

from PIL import Image, ImageChops, ImageOps, ImageStat
from previews import ROOT, tile

DEST = ROOT / "groupsheets"
LAYOUT = """
const vm = require("node:vm"), fs = require("node:fs");
const scope = vm.createContext({});
scope.window = scope;
for(const name of ["data","catalog","group-plates","field","common","species","groupsheets"])
  vm.runInContext(fs.readFileSync(name+".js", "utf8"),scope);
process.stdout.write(vm.runInContext(`JSON.stringify(groupSheetOrder().map(n=>{
  if(n.ids.length<2 || n.ids.length>3) throw Error(n.id);
  return n.ids.map(id=>{
    const t=names[id];
    if(!t.leaf || !contains(n,t))throw Error(n.id+" does not contain "+id);
    return [id,t.field,t.im,focalPoints[id]||"50% 50%"];
  });
}))`,scope));
"""


def sheet(job):
    index, groups, build = job
    path = DEST / f"{index}.webp"
    source = Image.new("RGB", (640, 640), "#fcfaf3")
    boxes = []
    for i, parts in enumerate(groups):
        x, y = (i % 8) * 80, (i // 8) * 80
        boxes.append((x + 2, y + 2, x + 78, y + 78))
        rects = ([(0, 0, 39, 80), (41, 0, 39, 80)] if len(parts) == 2
                 else [(0, 0, 42, 80), (44, 0, 36, 39), (44, 41, 36, 39)])
        for row, (dx, dy, w, h) in zip(parts, rects):
            panel = ImageOps.fit(tile(row, 100), (w, h), Image.Resampling.LANCZOS)
            source.paste(panel, (x + dx, y + dy))
    if build:
        source.save(path, "WEBP", quality=39, method=4)
    hashes = []
    with Image.open(path, formats=("WEBP",)) as actual:
        if actual.size != source.size:
            raise ValueError(f"Unexpected dimensions for {path}")
        for pos, box in enumerate(boxes):
            cell = actual.crop(box)
            hashes.append(sha256(cell.tobytes()).digest())
            diff = ImageChops.difference(cell, source.crop(box))
            if sum(ImageStat.Stat(diff).mean) / 3 > 28:
                raise ValueError(f"Incorrect mosaic on {path}, cell {pos}")
    return path.stat().st_size, hashes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", action="store_true")
    args = parser.parse_args()
    groups = json.loads(subprocess.check_output(["node", "-e", LAYOUT], cwd=ROOT))
    if args.build:
        DEST.mkdir(exist_ok=True)
    jobs = [(i // 64, groups[i:i + 64], args.build) for i in range(0, len(groups), 64)]
    hashes, total = set(), 0
    with ThreadPoolExecutor(max_workers=4) as pool:
        for n, (size, pixels) in enumerate(pool.map(sheet, jobs), 1):
            total += size
            hashes.update(pixels)
            if not n % 40:
                print(f"Checked {n} sheets, {total:,} bytes", flush=True)
    if len(hashes) != len(groups):
        raise ValueError("Duplicate group portraits")
    if {f.name for f in DEST.glob("*.webp")} != {f"{i}.webp" for i, _, _ in jobs}:
        raise ValueError("Missing or extra sheet")
    print(f"Verified {len(hashes):,} unique groups on {len(jobs)} sheets, {total:,} bytes")


if __name__ == "__main__":
    main()

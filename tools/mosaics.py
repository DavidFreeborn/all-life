"""Pack square group portraits from the local sources used by plates.css.

Run python tools/mosaics.py --build after changing group photos, crops, order
or framing. Run without arguments to verify. Requires Node and Pillow.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageOps, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "mosaics"

# Ask the actual group-plates.js renderer for the focal points. This avoids
# maintaining another manually curated table of 250 compositions.
LAYOUT = """
const vm = require("node:vm"), fs = require("node:fs");
const scope = vm.createContext({
  Image: class {decode() {return new Promise(()=>{})}},
  document: {createElement() {
    return {style:{}, children:[], classList:new Set(), setAttribute(){},
            append(node) {this.children.push(node)}};
  }}
});
scope.window = scope;
for (const name of ["data","group-plates","mosaics"])
  vm.runInContext(fs.readFileSync(name+".js","utf8"),scope);
process.stdout.write(vm.runInContext(`JSON.stringify(mosaicOrder().map(id => {
  const grid = plate(id).children[0];
  const ids = plateIds[id].slice(0,3);
  const crops = ids.map((k,i)=>[k,grid.children[i].style.backgroundPosition || "50% 50%"]);
  return [id, widePlates.has(id), crops];
}))`, scope));
"""


def mosaic(wide, crops):
    # Portrait plates split left/right; wide plates transpose that geometry.
    # Two-panel plates use equal halves. For three, the first takes 1.15fr.
    image = Image.new("RGB", (168, 168), "#fcfaf3")
    if len(crops) == 2:
        rects = [(0, 0, 83, 168), (85, 0, 83, 168)]
    elif len(crops) == 3:
        rects = [(0, 0, 89, 168), (91, 0, 77, 83), (91, 85, 77, 83)]
    else:
        raise ValueError("Each square plate needs two or three species")
    for (key, focus), (x, y, width, height) in zip(crops, rects):
        if wide:
            x, y, width, height = y, x, height, width
        pos = tuple(float(v.strip("%")) / 100 for v in focus.split())
        with Image.open(ROOT / "assets" / (key + ".webp")) as source:
            panel = ImageOps.fit(source.convert("RGB"), (width, height),
                                 Image.Resampling.LANCZOS, centering=pos)
        image.paste(panel, (x, y))
    return image


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", action="store_true")
    args = parser.parse_args()
    groups = json.loads(subprocess.check_output(["node", "-e", LAYOUT], cwd=ROOT))
    if args.build:
        DEST.mkdir(exist_ok=True)
    hashes, files, size = set(), set(), 0
    for start in range(0, len(groups), 25):
        path = DEST / f"{start // 25}.webp"
        files.add(path)
        sheet = Image.new("RGB", (880, 880), "#fcfaf3")
        locations = {}
        for i, (group, wide, crops) in enumerate(groups[start:start + 25]):
            x, y = 4 + i % 5 * 176, 4 + i // 5 * 176
            sheet.paste(mosaic(wide, crops), (x, y))
            locations[group] = x, y, x + 168, y + 168
        if args.build:
            sheet.save(path, "WEBP", quality=84, method=5)
        size += path.stat().st_size
        with Image.open(path, formats=("WEBP",)) as actual:
            if actual.size != sheet.size:
                raise ValueError(f"Grid size changed in {path}")
            for group, box in locations.items():
                cell = actual.crop(box)
                hashes.add(sha256(cell.tobytes()).digest())
                diff = ImageChops.difference(sheet.crop(box), cell)
                if sum(ImageStat.Stat(diff).mean) / 3 > 18:
                    raise ValueError(f"Unexpected picture for {group} in {path}")
    if len(hashes) != len(groups) or files != set(DEST.glob("*.webp")):
        raise ValueError("Missing or duplicate pictures, or unexpected sheets")
    print(f"Checked {len(groups)} distinct mosaics in {len(files)} sheets, {size:,} bytes")


if __name__ == "__main__":
    main()

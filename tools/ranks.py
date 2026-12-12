"""Build the small rank index from the atlas's pinned classification files.

Run after tools/field.py. The number of arrows in the drawing does not imply
a formal rank. Resolve each added group on the source species' own path and
leave conflicting placements unranked. Genus names are already present as
the first word of a species name, so avoid shipping thousands of duplicates.
"""
from collections import defaultdict
import csv
import json
from pathlib import Path
import tarfile

root = Path(__file__).resolve().parent.parent
work = root / ".work"


def read(name, key):
    return json.loads((root / name).read_text(encoding="utf8").split(key)[1].strip(";\n"))


def ott_rows():
    def read_rows(f):
        next(f)
        for line in f:
            uid, up, name, rank, _ = line.split(b"\t|\t", 4)
            yield int(uid), int(up or 0), name.decode(), rank.decode()

    if (work / "taxonomy.tsv").exists():
        with (work / "taxonomy.tsv").open("rb") as f:
            yield from read_rows(f)
    else:
        with tarfile.open(work / "ott3.7.3.tgz") as t:
            yield from read_rows(t.extractfile("ott3.7.3/taxonomy.tsv"))


def paleo_rows():
    with (work / "paleo.csv").open(encoding="utf8", newline="") as f:
        for r in csv.reader(f):
            if r and r[0].isdigit() and not any(c in r[3] for c in "VIF"):
                yield -int(r[0]), -int(r[6] or 0), r[5], r[4]


# These named branches span several classifications. Main ranks follow
# the source records (Open Tree, Paleobiology Database and GBIF).
# A branch that crosses ranks in different classifications is treated
# as an unranked clade here, e.g. Dinosauria includes the class Aves.
# Bacterial phylum names: https://lpsn.dsmz.de/text/names-of-phyla
spine = {
    "Root": "life",
    "Domain": "bacteria archaea",
    "Kingdom": "animals fungi plastids",
    "Subkingdom": "dikarya",
    "Phylum": ("cyano bacillota actino proteo amoebae diatoms ciliates red chlorophytes moss vascular "
               "sac club sponges jellies cnidaria annelids molluscs arthropods echino chordates"),
    "Unranked": "lycophytes",  # Already inside the phylum Tracheophyta in this tree.
    "Subphylum": "pezizo chelicerates myriapods vertebrates",
    "Class": ("halo methano brown ferns lichens mushrooms antho bivalves snails ceph malacostraca "
              "insects trilobites cartilage amphibians birds mammals"),
    "Subclass": "trueferns coleoids theria",
    "Infraclass": "fold teleost neognaths marsupials",
    "Superorder": "tenarms rays batrachia lepido palaeo fowl euarch laur",
    "Order": ("asparagales caryophyllales cups gilled boletes polypores octopus spiders decapods "
              "dragonflies hemiptera hymenoptera beetles flies lepidoptera minnows salamanders frogs "
              "squamates turtles crocs landfowl swift shore corac pic parrots passerines monotremes "
              "diprotodontia dasyures sirenians proboscidea rodents primates bats odd even carnivora"),
    "Suborder": "iguania sloths haplo ruminants whalehippo dogsplus catsplus",
    "Infraorder": "snakes lemurs simians whales seals",
    "Parvorder": "americanmonkeys catarrhines baleen toothed",
    "Superfamily": "butterflies apes",
    "Family": ("pine cypress grasses rose beech peas daisy nightshades mint nymph salmon horned tyrants "
               "raptors ducks auks corvids pigeons dugongs elephants rabbits monkeys greatapes "
               "rhinos deer bovids dolphins dogs bears weasels cats"),
    "Subfamily": "africanapes smallcats",
    "Tribe": "hominini elephantini",
    "Genus": "mammoths pan homo bison panthera",
}
atlas = read("data.js", "window.atlas = ")
catalogue = read("catalog.js", "window.register=")
field = read("field.js", "window.field=")
assert all(k in atlas for group in spine.values() for k in group.split())
assert len(set(" ".join(spine.values()).split())) == len(" ".join(spine.values()).split())

links = [(k, trail.split("/"), uid, sci) for k, trail, sci, _, uid, *_ in field if trail]
for key, (i, trail, uid, _) in catalogue["links"].items():
    if trail and catalogue["spine"][i] == atlas[key]["parent"]:
        links.append((atlas[key]["parent"], trail.split("/"), uid, atlas[key]["sci"]))

targets = {uid for _, _, uid, _ in links}
nodes = {}
for rows in (ott_rows, paleo_rows):
    for uid, parent, name, rank in rows():
        if uid in targets or rank not in ("species", "subspecies", "no rank - terminal",
                                          "varietas", "variety", "form", "strain"):
            nodes[uid] = (parent, name, rank)

group_ranks = defaultdict(set)
keys = {}
different_genus = set()
accepted = set(("kingdom subkingdom phylum subphylum class subclass infraclass order "
                "suborder superfamily family subfamily genus").split())
for anchor, trail, uid, sci in links:
    key = anchor
    path = {}
    for _ in range(140):
        if uid not in nodes:
            break
        uid, name, rank = nodes[uid]
        if rank in accepted:
            path.setdefault(name, rank.capitalize())
    for part in trail:
        key += "~" + part
        keys[key] = part
        if part in path:
            group_ranks[key].add(path[part])
        if part != sci.split(" ")[0]:
            different_genus.add(key)

# Some records in the source files repeat or reverse ranks on a single
# path. Keep the named branch, but withhold the conflicting rank. Use the
# full path so this decision never spreads to a different use of the name.
# tools/check_ancestry.cjs checks the result on every path in the atlas.
unranked = {
    # A second family inside Santalaceae, or an order inside Blattoidea.
    "eudicots~Santalales~Santalaceae~Visceae",
    "eudicots~Santalales~Santalaceae~Thesieae",
    "poly~Dictyoptera~Blattodea~Blattoidea~Termitoidae",
    # Orders or suborders containing one or more orders.
    "amoebae~Discosea~Longamoebia",
    "proto~Platyhelminthes~Rhabditophora~Seriata",
    "perch~Pelagiaria",
    "teleost~Acanthomorphata",
    "reptiles~Reptilia~Eureptilia~Sauropterygia",
    "therapsids~Anomodontia",
    "holo~Choanoflagellida",
    # A suborder above another suborder.
    "synapsids~Eupelycosauria",
}

index = defaultdict(set)
special = {}
for key, name in keys.items():
    found = group_ranks[key]
    if len(found) != 1:
        print("unresolved", key, sorted(found))
        special[key] = "Group"
    elif key in unranked or (found == {"Genus"} and key in different_genus):
        # Some source genera encompass species published here under a
        # different genus. Each binomial still supplies its own genus.
        special[key] = "Unranked"
    elif found == {"Genus"}:
        continue  # Inferred from the first word of every descendant name.
    else:
        rank = next(iter(found))
        index[rank].add(name)
for name in set.union(*index.values()):
    ranks = [rank for rank, group in index.items() if name in group]
    if len(ranks) > 1:
        for rank in ranks:
            index[rank].remove(name)
        for key, taxon in keys.items():
            if taxon == name and key not in special and len(group_ranks[key]) == 1:
                special[key] = next(iter(group_ranks[key]))
assert sum(map(len, index.values())) == len(set.union(*index.values())), "Rank conflict"
encoded = {rank: " ".join(sorted(names)) for rank, names in sorted(index.items())}
payload = json.dumps({"spine": spine, "groups": encoded, "special": special}, separators=(",", ":"))
(root / "ranks.js").write_text(
    "// Generated by tools/ranks.py\nwindow.rankData=" + payload + ";\n", encoding="utf8", newline="\n"
)
print(len(group_ranks), "source branches,", len(payload), "bytes")

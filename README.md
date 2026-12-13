# The Tree of Life

[Explore the atlas](https://davidfreeborn.github.io/all-life/) · [Follow the frogs](https://davidfreeborn.github.io/all-life/#frogs) · [Find Stuart’s robber frog](https://davidfreeborn.github.io/all-life/#craugastor-xucanebi)

Follow the ancestry of living and extinct organisms and see where two lineages meet. Try [a kingfisher and a tyrannosaur](https://davidfreeborn.github.io/all-life/#compare/tyrannosaurus-rex/alcedo-atthis), [a human and a Neanderthal](https://davidfreeborn.github.io/all-life/#compare/homo-sapiens/homo-neanderthalensis) or [a mammoth and an Asian elephant](https://davidfreeborn.github.io/all-life/#compare/mammuthus-primigenius/elephas-maximus).

[![A rooted tree with named groups and representative species, from bacteria to mammals](preview.png)](https://davidfreeborn.github.io/all-life/)

## Exploring

Read from left to right. The forks trace shared ancestry. Each row names a group and shows examples of its species. A dotted line leads to examples of a group that continues to branch on the same page. A bracket brings several rows under one name. Counts include all illustrated species within the group. For example, the count for reptiles includes the birds, which also have a row of their own.

Scroll or pinch over a species to follow it as new portraits appear alongside it. Drag up and down to move through the tree. **Back** retraces your steps and **All life** restores the overview. Older links to either layout open the same rooted tree.

Select a mosaic marked **+** to explore that part of a group. Select the name for notes on the whole group. A single portrait opens the notes for one species. Select the photograph in the notes to see the full frame, creator and licence.

Point to a species to see its lineage along the bottom of the chart. Even a family with only one illustrated genus has a place in that path. Try [the genus *Craugastor*](https://davidfreeborn.github.io/all-life/#frogs~Neobatrachia~Hyloidea~Craugastoridae~Craugastorinae~Craugastor), which includes 16 species in this collection.

**Browse** lets you filter the photographic index by branch and by living or extinct species. The Living filter includes all species without a recorded extinction here. Some records are incomplete, so this filter alone cannot establish whether a species survives. Copy the address to share a filtered page, such as [extinct species](https://davidfreeborn.github.io/all-life/#list/life/0/1). The link button in a group’s notes shares the notes themselves, as in [Caniformia](https://davidfreeborn.github.io/all-life/#notes/dogsplus?tree).

**Full lineage** shows the main taxonomic ranks first. **All branches** includes intermediate groups and unranked branches. **Relatives** counts each species at the nearest branch it shares with your selection. For example, a person and a bonobo meet at a closer fork than a person and a gorilla. The gorilla branch excludes the bonobos you have already seen.

**Compare** accepts two species chosen by name or on the tree. **Highlight on tree** marks their portraits A and B, traces their branches in blue and orange and identifies the shared group in green. **Trace both lineages** shows the named groups along both paths and back to the root.

Press / for search. Use the arrow keys and Enter to choose a result. With the tree in focus, use + and − to zoom, arrows to pan, Home for all life and Escape to close a panel. The **Guide** includes the sources and methods.

## Interpreting the results

The tree contains **56,409 illustrated species** in **12,003 named groups**, including **65 species marked extinct**. Each species has its own local portrait. A mosaic shows several members of a group, photographed separately. The 250 original group compositions have individually selected species. Other group portraits draw on the species in their branches. A member of a group can also appear in another mosaic higher up the tree.

The tree is a selection. It favours organisms that people have seen and photographed. The availability of an openly licensed image also affects which species appear. Search and comparison use this same illustrated collection. The [previous edition](https://github.com/DavidFreeborn/all-life/tree/bc056e5) and its reference index of 2,336,825 two-part names remain available in the repository. Names without pictures are excluded from the interactive edition. Counts refer to distinct scientific names. Synonyms can inflate them. Community identifications and published classifications can change.

Scientific names come first, followed by English names where available. Genus and species names appear in italics. For nine forks without a formal name in this edition, two descendant names joined by a plus sign identify the branch where they meet. The shorthand follows the idea of a [minimum clade](https://www.phylonames.org/code/articles/9).

The atlas retains a branch but leaves it **unranked** when a source rank conflicts with the names or other ranks along the same path. For example, the name Dictyoptera occurs in two places. One is a beetle genus. The other branch includes both mantises and cockroaches. A rank assigned to one use of the name need not apply to the other.

The atlas finds the smallest shared group in the displayed hierarchy. Many species have only a taxonomic placement. The common ancestor of a pair can be more recent than the available classification resolves. A fork with several descendants leaves the order of their separation open. Branch lengths have no time scale. Selected forks have individually sourced age estimates or fossil bounds. An extinct relative appears as a tip, without any implication that it was a direct ancestor.

The [UsefulCharts tree by Matt Baker](https://usefulcharts.com/products/evolution-classification-of-life) inspired the original atlas.

## Running the site

Open `index.html` in a modern browser or serve the repository as static files. GitHub Pages serves the root of `main`. All portraits and the tree work from a complete local copy. Opening a field entry requests a larger version of its image from the public iNaturalist collection. The preview remains in place if the larger version is unavailable.

- `tree.txt`, `records.json` and `data.js` contain the original 455 species, 250 groups, editorial notes and image records.
- `field.js` contains the additional 55,954 binomials, their placements, common names where available and source identifiers. `plates/` has 3,498 packets of up to 16 WebP previews, each carrying the photo identifier, credit and licence. The gallery and field notes use these packets.
- The tree uses smaller WebP sheets from `previews/`, `mosaics/` and `groupsheets/`. Each sheet contains nearby species or groups likely to appear together. The browser loads these as the tree expands and can fall back to the original image packets if a sheet fails to load.
- `ranks.js` and `ancestry.js` provide rank labels, lineage and relatives. Intermediate taxonomic ranks can differ across classifications. A named group can have no assigned rank.
- `species.js` builds the tree and indexes the image files. `atlas.js` orders sister branches for the page. Every group occupies a continuous interval of species. The opening examples in `specimens.js` give priority to distinctive representatives of different branches.
- As a row gains space, it divides near its centre, favouring existing branch boundaries. Each half inherits its existing portraits and fills vacant places with other members. Its heading is the closest group containing the entire interval. The same heading can recur where several small branches share a parent. The divisions of the page carry no evolutionary meaning.
- `map.js` connects the headings through the original ancestry. `motion.js` follows the same positions for zooming and dragging. Regions stop expanding once individual portraits reach reading size. Branch lengths measure neither time nor relative abundance. `app.js` handles navigation, notes and comparison.
- `catalog.js` and `catalog/` retain the larger name index used during the build. The browser only uses the small manifest for the original species placements.

## Sources and rebuilding

The checked-in site includes the complete packaged edition. To rebuild the illustrated data, run `python tools/build.py`. For the catalogue, use Python 3.10 or later and put the following files in `.work/`. The downloads were checked on 12 December 2026. The last two sources change over time.

| Local file | Source | SHA-256 of this edition |
| --- | --- | --- |
| `ott3.7.3.tgz` | [Open Tree Taxonomy 3.7.3](https://files.opentreeoflife.org/ott/ott3.7.3/ott3.7.3.tgz) | `7603aeb68ff45749773b4885811b1280d057f8c178b93bd903849fb7f237dfb3` |
| `opentree16.1_tree.tgz` | [Open Tree synthesis 16.1](https://files.opentreeoflife.org/synthesis/opentree16.1/opentree16.1_tree.tgz) | `c447c83e49f0cf61fa96d9a02c6135b809abf315ad384fdb26b88359a28da12c` |
| `paleo.csv` | [Paleobiology Database accepted taxa with appearance data](https://paleobiodb.org/data1.2/taxa/list.csv?all_records&status=accepted&show=app&limit=all) | `76ff1085d5bef99b192e7a5da200f86278bd3af7d76c396fa3484db76d3e7caa` |
| `inat.zip` | [iNaturalist contributors’ taxonomy and English names](https://www.inaturalist.org/taxa/inaturalist-taxonomy.dwca.zip) | `e7901520bc36329dc3f8f24fb9175b729b832252576e8e619ce4cd28271b2961` |

Run `python tools/catalog.py`. The build checks membership in the synthetic tree, then uses named Open Tree taxonomic groups. It keeps accepted extinct species from the Paleobiology Database, excluding flagged spelling variants, trace fossils and form taxa. It uses the fossil source on exact matches and gives the illustrated tree precedence. Each record joins the most specific compatible illustrated group recognisable from its classification. The remaining named ranks below that group supply more detail. The browser never needs the original archives.

### Photographic collection

This release includes the public index and images. Changes to live sources can produce a different selection on a later build. Run from the repository root with Python, requests, Node.js 24 and sharp. Use an empty output directory when building a fresh selection.

1. Run `python tools/index_names.py` to build a local SQLite index of the Open Tree records.
2. Download [the Encyclopedia of Life archive of research-grade iNaturalist observations](https://doi.org/10.5281/zenodo.13321604) to `.work/bulk/inat.tgz`. This archived dataset carries no quality ranking. Run `python tools/bulk.py`. The script checks that the current iNaturalist taxon ID and scientific name agree with the archive.
3. Run `python tools/photos.py --rounds 10` for contributor-selected species images and observation counts, then `python tools/photos.py --check-placements`. The checks reject ambiguous matches and conflicts with known higher groups. Field placements follow Open Tree where finer classifications differ. The build groups [skippers with butterflies](https://pmc.ncbi.nlm.nih.gov/articles/PMC3267136/) and [seals, sea lions and walruses with pinnipeds](https://marinemammalscience.org/science-and-publications/list-marine-mammal-species-subspecies/).
4. Run `node tools/portraits.cjs 52500` and `node tools/portraits.cjs 11000 1 --primary`. The original downloads overlapped as the sample grew. Availability and download order affect the final cut. The checked-in packets record the exact selection and credits. The local build uses public [iNaturalist Open Data](https://registry.opendata.aws/inaturalist-open-data/) images distributed under CC BY 4.0, CC BY-SA 4.0 or CC0 1.0.
5. Run `python tools/field.py --publish` to write the local web assets. This command does not upload files.
6. Run `python tools/ranks.py` to build the rank index. The original branches use the classifications listed in that script. Additional groups use their paths in Open Tree or the Paleobiology Database.
7. Rebuild the map portraits with Node and Python with Pillow installed. Run `python tools/previews.py --build`, `python tools/mosaics.py --build` and `python tools/groupsheets.py --build` whenever the portraits, their framing or their order in the tree changes.

## Verification

- Run `python tools/verify_portraits.py` with Pillow to check all image files, identifiers, credits, licence codes and decoded pixels. The audit cannot establish that every field identification is correct.
- With Playwright and Chrome installed, run `node tools/check.cjs` for navigation, search, comparison and layout tests. Specify an optional deployed URL. The environment variables `ENGINE` and `EXE` select a different Playwright browser and executable.
- Run `node tools/continuity.cjs` to check every subdivision at four screen sizes and follow nine routes in both directions. The checks cover missing or misplaced species, label collisions, ancestry, position and reversibility. For a historical comparison set `BASELINE=1` in the environment to replay the frog route against commit `146c10d`.
- Run `node tools/layout.cjs` for touch, partial transitions, legacy links, comparison visibility and reduced motion in Chrome.
- Run `node tools/gestures.cjs` to check pointer anchoring, reversal, dragging and two-finger pinches with moving and stationary centres.
- Run `node tools/motion.cjs` to sample 150 successive wheel inputs over each of two species at 1440 × 900. It checks uninterrupted scale changes, portrait identity, vertical drift, reversal and requests for full image packets. Each series gives the sample count, median, 95th percentile and maximum. The render time measures JavaScript and canvas calls in milliseconds. The frame interval measures milliseconds between successive browser animation callbacks.
- Run `node tools/check_ancestry.cjs` to check rank order and relative counts for every species and exercise the lineage and relatives controls. Set `CHANNEL=chrome` to use system Chrome.
- Run `node tools/check_credits.cjs` to compare every rendered credit and both links with the original metadata. It uses the local records and does not request third-party pages.
- Run the three portrait sheet scripts without `--build` to check each cell against its source and test uniqueness.
- Run `python tools/verify_catalog.py` to audit the separate reference index.

## Image credits

The [Wikimedia Commons image records](records.json) give each original file, creator and licence. Field photos link to the photographer and original licence from the species entry. The atlas uses resized WebP copies and crops them in some views. Any adaptation of a share-alike image retains the same terms.

[EB Garamond](fonts/OFL.txt) is bundled under the SIL Open Font License.

David Freeborn · [Interactive Tools](https://www.davidpeterwallisfreeborn.com/fun/)

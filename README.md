# The Tree of Life

[Explore the atlas](https://davidfreeborn.github.io/all-life/) · [Open the circular view](https://davidfreeborn.github.io/all-life/#life?circle)

Follow the ancestry of living and extinct organisms and see where two lineages meet. Try [a kingfisher and a tyrannosaur](https://davidfreeborn.github.io/all-life/#compare/tyrannosaurus-rex/alcedo-atthis), [a human and a Neanderthal](https://davidfreeborn.github.io/all-life/#compare/homo-sapiens/homo-neanderthalensis) or [a mammoth and an Asian elephant](https://davidfreeborn.github.io/all-life/#compare/mammuthus-primigenius/elephas-maximus).

[![The branching tree of cellular life with the common kingfisher in focus](preview.png)](https://davidfreeborn.github.io/all-life/)

## Exploring

Choose a fork or a portrait to open a branch. Switch between **Tree** and **Circle** without losing the selection. Scroll or pinch to zoom, drag to pan, and select the percentage to fit the view. When a group has illustrated descendants, magnification reveals examples from two different branches. The drawing stays in place while you zoom.

**Compare species** accepts names or selections from the diagram. Follow A and B to the green fork. **Trace both lineages** lists the intervening groups and the shared path back to cellular life. The address bar records the selected branch or comparison.

Search recognises common and scientific names. For the extended catalogue, type the start of a name. **Browse species** lists the illustrations, all the records in a branch or the records marked extinct. Select the page count to jump to a particular record. **View on tree** shows the selected part of the catalogue.

On a keyboard, press `/` to search. Use the arrow keys and Enter in the results. Press `+` or `-` to zoom and use the arrow keys to pan. Home fits the tree. Escape closes an open menu, resets magnification or goes up one branch.

## Interpreting the results

The illustrated tree presents 455 species in 250 named groups. Of these species, 65 are extinct. Its branches follow published research on evolutionary relationships. The broader catalogue includes 2,336,825 distinct two-part scientific names, of which 182,172 are marked extinct. The counts refer to the records in this edition. Synonyms can inflate them and identical names can conceal distinct organisms. An unmarked record may belong to a species whose status is unknown.

The atlas finds the smallest shared group in the displayed hierarchy. Many species have only a taxonomic placement. The common ancestor of a pair can be more recent than the available classification resolves. A fork with several descendants leaves the order of their separation open. Branch lengths have no time scale. Selected forks have individually sourced age estimates or fossil bounds. An extinct relative appears as a tip, without any implication that it was a direct ancestor.

The **Model and methodology** section below the tree describes the biological assumptions and links to the literature. The choice of a branching view follows a teaching tradition exemplified by [Matt Baker’s UsefulCharts](https://usefulcharts.com/products/evolution-classification-of-life).

## Running the site

Open `index.html` in a modern browser or serve the repository as static files. GitHub Pages serves the root of `main`. The tree, its search packets, the 455 illustrations and comparisons work locally. The catalogue uses the browser’s native gzip decompressor. No server-side code, account or API key is required.

- `tree.txt` and `records.json` contain the illustrated hierarchy, notes, photographic credits and source records. Two spaces mark one level of the tree. Group lines begin with `@`. Species lines start with a scientific name.
- `app.js` handles navigation, search, notes and comparisons. `tree-view.js` draws the two layouts and animates a single camera transform. `catalogue.js` loads only the relevant name and branch packets. `media.js` handles the external sources.
- `data.js`, `catalog.js`, `catalog/` and `silhouettes.js` are generated assets. Each catalogue packet holds at most 6,144 records. The catalogue stores separate ranges for names marked extinct and other names. Its scientific and English indexes refer to records by signed position.

## Sources and rebuilding

The checked-in site includes the complete packaged edition. To rebuild the illustrated data, run `python tools/build.py`. For the catalogue, use Python 3.10 or later and put the following files in `.work/`. The downloads were checked on 12 December 2026. The last two sources change over time.

| Local file | Source | SHA-256 of this edition |
| --- | --- | --- |
| `ott3.7.3.tgz` | [Open Tree Taxonomy 3.7.3](https://files.opentreeoflife.org/ott/ott3.7.3/ott3.7.3.tgz) | `7603aeb68ff45749773b4885811b1280d057f8c178b93bd903849fb7f237dfb3` |
| `opentree16.1_tree.tgz` | [Open Tree synthesis 16.1](https://files.opentreeoflife.org/synthesis/opentree16.1/opentree16.1_tree.tgz) | `c447c83e49f0cf61fa96d9a02c6135b809abf315ad384fdb26b88359a28da12c` |
| `paleo.csv` | [Paleobiology Database accepted taxa with appearance data](https://paleobiodb.org/data1.2/taxa/list.csv?all_records&status=accepted&show=app&limit=all) | `76ff1085d5bef99b192e7a5da200f86278bd3af7d76c396fa3484db76d3e7caa` |
| `inat.zip` | [iNaturalist contributors’ taxonomy and English names](https://www.inaturalist.org/taxa/inaturalist-taxonomy.dwca.zip) | `e7901520bc36329dc3f8f24fb9175b729b832252576e8e619ce4cd28271b2961` |

Run `python tools/catalog.py`. The build checks membership in the synthetic tree, then uses named Open Tree taxonomic groups. It keeps accepted extinct species from the Paleobiology Database, excluding flagged spelling variants, trace fossils and form taxa. It uses the fossil source on exact matches and gives the illustrated tree precedence. Each record joins the most specific compatible illustrated group recognisable from its classification. The remaining named ranks below that group supply more detail. The browser never needs the original archives.

For the optional silhouette index, store the 163 JSON pages from [PhyloPic build 564](https://api.phylopic.org/images?build=564&filter_license_by=false&filter_license_nc=false&page=0&embed_items=true) as `.work/phylo/0` through `.work/phylo/162`, changing the page parameter. Run `python tools/silhouettes.py`. It retains only public-domain images with an exact scientific name in the extended catalogue.

## Verification

- `python tools/verify_catalog.py` decompresses every published packet, verifies the branch ranges and checks every search pointer, illustrated entry and silhouette match.
- With Playwright installed, run `node tools/check.cjs` for local interactions. Add a deployed URL to test the hosted site. The environment variables `ENGINE` and `CHANNEL` select the browser and channel.
- `node tools/layout.cjs` checks for clipped or overlapping labels across the illustrated branches and example comparisons in both views. Additional viewport sizes can be passed as arguments such as `390x844`. Inspect the actual rendered views alongside the measurements.

## Images and external services

The [image records](records.json) give the original Wikimedia Commons files, creators and licences, including the images in the preview. Each image retains its original terms. The files were resized and converted to WebP. The page crops some views for display. Any adaptation of a share-alike image is available under the same licence. The [GBIF](https://www.gbif.org/) links identify individual name records.

When a matching entry is displayed, the browser can load a public-domain silhouette from [PhyloPic](https://www.phylopic.org/articles/image-usage). Credits for all 4,193 matches appear in [the silhouette index](silhouettes.js). The optional photo search requests public-domain images from research-grade iNaturalist observations matching the scientific name. Opening a fossil record requests its current description and original reference from the Paleobiology Database. External services can change or be unavailable.

[EB Garamond](fonts/OFL.txt) is bundled under the SIL Open Font License.

David Freeborn · [Interactive Tools](https://www.davidpeterwallisfreeborn.com/fun/)

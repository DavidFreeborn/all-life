# The Tree of Life

[Explore the illustrated tree](https://davidfreeborn.github.io/all-life/)

The atlas traces relationships among 390 living species through 210 named groups. Each outer tip represents a species. The portraits identify examples and open a closer view of their branch. Zooming reveals finer detail. Search accepts common and scientific names.

[Compare a kingfisher with a crocodile](https://davidfreeborn.github.io/all-life/#compare/alcedo-atthis/crocodylus-niloticus) or [follow the branch containing whales and hippos](https://davidfreeborn.github.io/all-life/#whalehippo).

[![The Tree of Life, with the common kingfisher in focus](preview.png)](https://davidfreeborn.github.io/all-life/)

## Interpretation

The tree is a curated teaching selection. Many groups are omitted and familiar animals and plants are overrepresented. A comparison finds the smallest group in this tree containing both species. A junction with more than two descendants leaves their order open. Branch length, angle and the size of a pictured group have no time scale. Counts refer only to the species included here.

The diagram traces cellular ancestry, following the host in the origin of eukaryotes. It does not depict gene transfer, hybridisation or every symbiotic event. The page’s **Model and methodology** section explains the choices and links to the research behind the major branches.

## Use and verification

Open `index.html` directly, or serve this directory with any static web server. Fonts, species images and navigation work locally. External references need a connection. GitHub Pages serves the root of `main`. There are no client-side API requests, third-party scripts or analytics.

- `tree.txt` contains the editorial outline. Two spaces mark one level. Each group line gives an @identifier, common label, technical label, pictured species and note. Species lines give the scientific name, common name and note. Fields are separated by vertical bars.
- `records.json` records each Commons file, author, licence, further reading and available GBIF name match. Some GBIF names are synonyms or have uncertain status. These matches supply reference links and ranks, not the branching order.
- `assets/` holds the corresponding WebP images. A species file uses the lower-case scientific name with spaces replaced by hyphens.
- `python tools/build.py` checks the hierarchy, images, licence fields and representative relationships, then writes `data.js`. Python 3.10 or later is sufficient. The script runs without a network connection.
- `app.js` lays out the tree and handles search, comparison and navigation. `style.css` provides the responsive layout.
- With Playwright and its browser installed, run `node tools/check.cjs` to exercise the local site or pass the published URL as the argument. The optional environment variables `ENGINE` and `CHANNEL` select the browser engine and channel. `node tools/layout.cjs` measures label and control clearance on the branch views. Check the rendered views as well.

## Images and attribution

The [image records](records.json) identify the Wikimedia Commons creators, source files and terms for every image, including those in the preview. The site also lists credits under **Model and methodology**. Each image retains its individual licence or public-domain status. Images were resized and converted to WebP, with circular crops for the diagram. Any adaptation of a share-alike image is available under that same licence. Select an image in the notes to see the full frame and its credit.

[EB Garamond](fonts/OFL.txt) is bundled under the SIL Open Font License. The illustrated trees by [Matt Baker at UsefulCharts](https://usefulcharts.com/products/evolution-classification-of-life) inspired this independent project.

David Freeborn · [Interactive Tools](https://www.davidpeterwallisfreeborn.com/fun/)

// Measure actual painted labels, controls and portrait positions, not text estimates.
const { chromium } = require(process.env.PW_PATH || "playwright"),
  { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch(process.env.CHANNEL ? { channel: process.env.CHANNEL } : {});
  try {
    const p = await b.newPage({ reducedMotion: "reduce" });
    await p.goto(pathToFileURL(process.cwd() + "/index.html").href);
    await p.evaluate(() => document.fonts.ready);
    for (const spec of process.argv.slice(2).length
      ? process.argv.slice(2)
      : ["1440x900", "1280x720", "820x700", "390x844", "320x640"]) {
      const [width, height] = spec.split("x").map(Number);
      await p.setViewportSize({ width, height });
      const result = await p.evaluate(() => {
        let stats = {},
          tested = 0;
        const report = (code, k, extra) => {
          const rec = (stats[code] ??= { n: 0, eg: [] });
          rec.n++;
          if (rec.eg.length < 3) rec.eg.push([k, extra]);
        };
        const within = (a, b, d = 1) =>
          a.left + d < b.right && a.right - d > b.left && a.top + d < b.bottom && a.bottom - d > b.top;
        const all = (n) => Array.from(n);
        for (const layout of ["tree", "circle"]) {
          mode = layout;
          for (const node of [...nodes.filter((n) => !n.leaf), ...examples]) {
            root = Array.isArray(node) ? life : node;
            pair = Array.isArray(node) ? node.map((k) => names[k]) : null;
            sheet = chosen = null;
            draw();
            tested++;
            const k = layout + "/" + (pair ? node[0] : root.id),
              box = plot.getBoundingClientRect();
            const els = all(scene.querySelectorAll('.disc,.caption,.fork[data-at="1"]')).map((e) => [
              e.getBoundingClientRect(),
              e,
            ]);
            for (let j = 0; j < els.length; j++) {
              const [r, e] = els[j],
                id = e.closest("[data-node]").dataset.node;
              if (
                r.top < box.top - 1 ||
                r.left < box.left - 1 ||
                r.right > box.right + 1 ||
                r.bottom > box.bottom + 1
              )
                report(layout + " clipped", k, id);
              for (let l = j + 1; l < els.length; l++) {
                const [s, f] = els[l];
                if (within(r, s, 2))
                  report(layout + " overlap " + e.className + "/" + f.className, k, [
                    id,
                    f.closest("[data-node]").dataset.node,
                  ]);
              }
            }
            if (
              document.documentElement.scrollWidth > innerWidth ||
              $("controls").scrollWidth > $("controls").clientWidth + 1 ||
              $("maptop").scrollWidth > $("maptop").clientWidth + 1
            )
              report("width", k);
          }
        }
        return { tested, stats };
      });
      console.log(spec, JSON.stringify(result));
      if (Object.keys(result.stats).length) process.exitCode = 1;
    }
  } finally {
    await b.close();
  }
})();

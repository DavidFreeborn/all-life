const { chromium } = require(process.env.PW_PATH || "playwright"),
  { pathToFileURL } = require("node:url");
(async () => {
  const browser = await chromium.launch(process.env.CHANNEL ? { channel: process.env.CHANNEL } : {});
  try {
    const page = await browser.newPage();
    page.on("pageerror", (e) => {
      console.error(e);
      process.exitCode = 1;
    });
    await page.goto(pathToFileURL(process.cwd() + "/index.html").href);
    await page.evaluate(() => document.fonts.ready);
    const sizes =
      process.argv.length > 2
        ? process.argv.slice(2)
        : "1440x900 1280x720 1024x768 820x1180 390x844 320x680 1366x620 768x640 1920x1080 900x640 992x590".split(
            " ",
          );
    for (const v of sizes) {
      const [width, height] = v.split("x").map(Number);
      await page.setViewportSize({ width, height });
      const results = await page.evaluate(() => {
        const report = {};
        const rect = (el) => el.getBoundingClientRect();
        const overlaps = (a, b, gap = 3) =>
          a.x < b.right + gap && a.right > b.x - gap && a.y < b.bottom + gap && a.bottom > b.y - gap;
        const corner = (a, x, y) =>
          Math.hypot(Math.max(a.x - x, 0, x - a.right), Math.max(a.y - y, 0, y - a.bottom));
        const visible = (el) => el.offsetWidth > 0 && el.offsetHeight > 0;
        for (const n of nodes.filter((x) => !x.source)) {
          root = n;
          chosen = null;
          displayNotes();
          geometry();
          const add = (k, ...more) => {
            (report[k] ??= []).push([root.id, ...more]);
          };
          const area = rect(plot);
          if (document.documentElement.scrollWidth > window.innerWidth) add("overflow");
          const pictures = [...labels.querySelectorAll(".tag img")];
          const caps = [...labels.querySelectorAll(".caption,.above")];
          const fixed = [$("crumbs"), $("hint"), $("browse"), document.querySelector(".zoom")].filter(
            visible,
          );
          const mid = rect(labels.querySelector(".hub"));
          if (pictures.length !== caps.length) add("nocap", pictures.length, caps.length);
          for (const [i, el] of caps.entries()) {
            const a = rect(el),
              id = el.closest("button").dataset.node;
            if (a.left < area.left || a.right > area.right || a.top < area.top || a.bottom > area.bottom)
              add("offscreen", id);
            const rng = document.createRange();
            rng.selectNodeContents(el);
            if (
              [...rng.getClientRects()].some(
                (r) => corner(r, mid.x + mid.width / 2, mid.y + mid.height / 2) < layout.R + 3,
              )
            )
              add("lines", id);
            for (const im of pictures) {
              if (im.closest("button") === el.closest("button")) continue;
              const b = rect(im);
              if (corner(a, b.x + b.width / 2, b.y + b.height / 2) < b.width / 2 + 3)
                add("image", id, im.closest("button").dataset.node);
            }
            for (const c of fixed) if (overlaps(a, rect(c), 3)) add("control", id, c.id || "zoom");
            for (const cap of caps.slice(i + 1))
              if (overlaps(a, rect(cap), 2)) add("text", id, cap.closest("button").dataset.node);
          }
          for (const [i, el] of pictures.entries()) {
            const a = rect(el);
            for (const im of pictures.slice(i + 1)) {
              const b = rect(im);
              if (Math.hypot(a.x - b.x, a.y - b.y) < a.width + 3)
                add("overlap", el.closest("button").dataset.node, im.closest("button").dataset.node);
            }
            for (const c of fixed)
              if (overlaps(a, rect(c), 2))
                add("occluded", el.closest("button").dataset.node, c.id || "zoom");
          }
        }
        return report;
      });
      if (Object.keys(results).length) {
        console.error(v, results);
        process.exitCode = 1;
      } else console.log(v, "passed");
    }
  } finally {
    await browser.close();
  }
})();

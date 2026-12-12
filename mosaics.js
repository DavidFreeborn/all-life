"use strict";

// Keep all initial branches together on one sheet, including mobile layouts.
function mosaicOrder() {
  const first =
    "bacteria halo sar ferns flowers fungi cnidaria molluscs insects echino rayfins amphibians lepido ornithischia birds mammals green arthropods";
  return [...new Set([...first.split(" "), ...Object.keys(plateIds)])];
}

const getMosaic = (() => {
  const cells = new Map();
  const sheets = [];
  mosaicOrder().forEach((id, index) => {
    cells.set(id, {
      key: Math.floor(index / 25),
      img: null,
      x: (index % 5) * 176 + 4,
      y: (Math.floor(index / 5) % 5) * 176 + 4,
      s: 168,
    });
  });
  function load(key) {
    const img = new Image();
    sheets[key] = img;
    img.decoding = "async";
    img.src = "mosaics/" + key + ".webp";
    img.decode().then(
      () => {
        for (const cell of cells.values()) if (cell.key === key) cell.img = img;
        if (typeof previewReady === "function") previewReady();
      },
      () =>
        setTimeout(() => {
          sheets[key] = null;
        }, 5000),
    );
  }
  load(0);
  return function getMosaic(n) {
    const cell = cells.get(n.id);
    if (!cell) return null;
    if (!sheets[cell.key]) load(cell.key);
    return cell.img ? cell : null;
  };
})();

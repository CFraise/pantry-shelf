"use strict";
// ── ingredient photos on a dark page ────────────────────────────────────────
// Every ingredient photo the app draws is sorted into one of two looks:
//   cutout: the subject alone on a dark tile. Used for transparent pictures, and
//           for ones on a plain pale backdrop, which have it removed first.
//   scene:  any other photo. It fills its frame, so nothing shows round it.
// This watches the page, so screens just draw a normal <img> of the photo.
// Stored photos aren't changed.
const PHOTO_BOXES = ".ing-top .pic, .tile .pic, .thumb, .shelf-body .mini, .bin .mosaic > div, .banner-track button, .lp-pic, .pic-choice";
const CUT_EDGE = 480;            // px: enough for the largest frame on a sharp phone screen
const _looks = new Map();        // stored photo's address -> {kind, src}, or a pending Promise

function photoLook(src) {
  if (!_looks.has(src)) _looks.set(src, new Promise(resolve => {
    const scene = { kind: "scene", src };
    const im = new Image();
    im.onerror = () => resolve(scene);
    im.onload = () => {
      try {
        const cut = cutOut(im);
        if (!cut) return resolve(scene);
        cut.toBlob(b => resolve(b ? { kind: "cutout", src: URL.createObjectURL(b) } : scene), "image/png");
      } catch (_) { resolve(scene); }
    };
    im.src = src;
  }).then(look => { _looks.set(src, look); return look; }));
  return _looks.get(src);
}

function dressPhoto(img) {
  const src = img.getAttribute("src") || "", box = img.parentElement;
  // Recipe and place photos set their own fit, and stay as they are.
  if (!src.startsWith("/img/") || img.style.objectFit || !box || !box.matches(PHOTO_BOXES)) return;
  const wear = look => {
    if (img.getAttribute("src") !== src) return;       // redrawn as something else meanwhile
    box.classList.remove("reading");
    box.classList.add(look.kind);
    if (look.src !== src) img.src = look.src;
  };
  const look = photoLook(src);
  if (look.kind) return wear(look);
  box.classList.add("reading");                        // hidden for a moment, so white doesn't flash
  look.then(wear);
}

new MutationObserver(changes => {
  for (const c of changes) for (const n of c.addedNodes) {
    if (n.nodeType !== 1) continue;
    if (n.tagName === "IMG") dressPhoto(n);
    else n.querySelectorAll("img").forEach(dressPhoto);
  }
}).observe(document.documentElement, { childList: true, subtree: true });

// The subject on its own, trimmed to its edges; null for a photo with a real background.
function cutOut(im) {
  const k = Math.min(1, CUT_EDGE / Math.max(im.naturalWidth, im.naturalHeight));
  const w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  cx.drawImage(im, 0, 0, w, h);
  const data = cx.getImageData(0, 0, w, h), px = data.data;
  const edge = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
  const share = test => edge.filter(test).length / edge.length;
  if (share(p => px[p * 4 + 3] < 20) < .5) {
    // The backdrop's colour is the middle one round the edge. White may have the
    // subject touching it; an off-white or pale grey one has to run nearly all round.
    const mid = c => { const v = edge.map(p => px[p * 4 + c]).sort((a, b) => a - b); return v[v.length >> 1]; };
    const bg = [mid(0), mid(1), mid(2)];
    const off = (p, c) => bg[c] - px[p * 4 + c];                 // how much darker than the backdrop
    const far = p => Math.max(off(p, 0), off(p, 1), off(p, 2));
    const tint = p => far(p) - Math.min(off(p, 0), off(p, 1), off(p, 2));
    const pale = Math.min(...bg);
    if (pale < 205 || share(p => Math.abs(far(p)) < 14 && tint(p) < 14) < (pale > 235 ? .5 : .85)) return null;
    // Spread in from the edges, so white inside the subject (a label) is kept.
    const NEAR = 9, FAR = 33, seen = new Uint8Array(w * h), todo = [];
    const visit = p => { if (!seen[p] && far(p) < FAR && tint(p) < 16) { seen[p] = 1; todo.push(p); } };
    edge.forEach(visit);
    let gone = 0;
    while (todo.length) {
      const p = todo.pop(), x = p % w, a = Math.max(0, Math.min(1, (far(p) - NEAR) / (FAR - NEAR)));
      if (x) visit(p - 1);
      if (x < w - 1) visit(p + 1);
      if (p >= w) visit(p - w);
      if (p < w * (h - 1)) visit(p + w);
      // take the backdrop back out of half-covered pixels, or they'd leave a halo
      if (a) for (let c = 0; c < 3; c++) px[p * 4 + c] = Math.max(0, (px[p * 4 + c] - bg[c] * (1 - a)) / a);
      px[p * 4 + 3] = Math.round(a * 255);
      if (a < .5) gone++;
    }
    if (gone > w * h * .93) return null;      // a white subject on white: leave it alone
    cx.putImageData(data, 0, 0);
  }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let p = 0; p < w * h; p++) if (px[p * 4 + 3] > 40) {
    const x = p % w, y = (p - x) / w;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return null;
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext("2d").drawImage(cv, -x0, -y0);
  return out;
}

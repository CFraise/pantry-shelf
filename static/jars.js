"use strict";
// ── Container presets: flat container graphics + the container picker ───────
// Everything is drawn to scale (100 viewBox units = a 1 L mason jar's height,
// ~17 cm, so 1 cm ≈ 5.9 units). Each preset's viewBox is w × h. The contents
// fill to the stock level and take their colour from the ingredient's photo.

const JARS = {
  "Spice Jar":       { size: "120 ml", w: 30 },
  "Simply Organic": { size: "150 ml", w: 30, note: "150 ml · green lid" },
  "Vanilla Bottle":  { size: "125 ml", w: 30, note: "125 ml · white cap" },
  "Small Mason Jar": { size: "500 ml", w: 46 },
  "Large Mason Jar": { size: "1 L",    w: 52 },
  // LocknLock flip-top pantry containers (Starfrit): the 7 L end-on, the 5 L side-on.
  "LocknLock 7L":    { size: "7 L",    w: 118, h: 141, label: "LocknLock", note: "7 L · wheels" },
  "LocknLock 5L":    { size: "5 L",    w: 160, h: 112, label: "LocknLock", note: "5 L · flip-top" },
  "Rubbermaid 5.4L": { size: "5.4 L",  w: 112, h: 159, label: "Rubbermaid", note: "5.4 L · red lid" },
  "IKEA 365+ Jar":   { size: "4 L",    w: 88,  h: 135, label: "IKEA 365+", note: "4 L" },
  "Halvtom Bottle":  { size: "300 ml", w: 45,  h: 112, label: "Halvtom", note: "300 ml · pourer" },
  // Store packaging. You can't see in, so a strip down the side shows the level.
  // The plain ones have no size of their own and take their colour from the photo.
  "Baking Powder Tub": { size: "450 g", w: 50, label: "Baking Powder", note: "450 g · yellow lid", pack: true },
  "Tub":             { size: "", w: 50, pack: true },
  "Bag":             { size: "", w: 62, pack: true },
  "Box":             { size: "", w: 62, h: 112, pack: true },
  "Can":             { size: "", w: 46, pack: true },
  "Bottle":          { size: "", w: 42, h: 124, pack: true },
};
const PRESET_SIZES = new Set(Object.values(JARS).map(j => j.size).filter(Boolean));
const jarH = kind => JARS[kind].h || 100;

// Rounded-rectangle path.
const rr = (x, y, w, h, r) =>
  `M${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + r} L${x + w},${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} L${x + r},${y + h} Q${x},${y + h} ${x},${y + h - r} L${x},${y + r} Q${x},${y} ${x + r},${y} Z`;

// LocknLock lid: teal rim, hinged flip door on top, wide locking tab over the front.
const llLid = (w, y, door) => id => `
  <rect class="jar-lid-teal" x="${door[0]}" y="${y - 4.5}" width="${door[1]}" height="6" rx="2" fill="url(#${id}t)"/>
  <rect class="jar-lid-teal" x="0" y="${y}" width="${w}" height="13" rx="3" fill="url(#${id}t)"/>
  <line class="jar-seam-teal" x1="2" y1="${y + 9}" x2="${w - 2}" y2="${y + 9}"/>
  <rect class="jar-lid-teal" x="${w * .15}" y="${y + 11}" width="${w * .7}" height="10" rx="2" fill="url(#${id}t)"/>`;

// Per-container geometry: body path (also the fill clip), lid, the fillable span
// (top → bottom), where the shine runs, and any extras drawn on top.
const JAR_SHAPES = {
  "Spice Jar": {
    body: "M5,46 L5,44 L25,44 L25,46 Q28,46 28,50 L28,96 Q28,99 25,99 L5,99 Q2,99 2,96 L2,50 Q2,46 5,46 Z",
    lid: { x: 3, y: 36.5, w: 24, h: 8, rx: 1.5 }, ridges: "v", top: 47, bottom: 98, shineX: 5, headroom: 35,
  },
  // Square glass spice bottle, ~11.5 cm: rounded shoulders, green ribbed metal lid.
  "Simply Organic": {
    body: "M4.5,42 L25.5,42 C25.5,45.5 29,46.5 29,51 L28.4,96 Q28.2,99 25,99 L5,99 Q1.8,99 1.6,96 L1,51 C1,46.5 4.5,45.5 4.5,42 Z",
    top: 44, bottom: 98, shineX: 4, headroom: 30,
    lidSvg: id => `
      <path class="jar-lid-green" d="M3.4,33.4 Q3.4,31.6 5.2,31.6 L24.8,31.6 Q26.6,31.6 26.6,33.4 L26.6,38.6 L27.4,41.4 Q27.4,42.6 26.4,42.6 L3.6,42.6 Q2.6,42.6 2.6,41.4 L3.4,38.6 Z" fill="url(#${id}n)"/>
      <g class="jar-ribs">${Array.from({ length: 15 }, (_, i) => `<line x1="${(4.6 + i * 1.486).toFixed(1)}" y1="33.8" x2="${(4.6 + i * 1.486).toFixed(1)}" y2="38"/>`).join("")}</g>
      <line class="jar-lid-glint" x1="3.8" y1="39.7" x2="26.2" y2="39.7"/>`,
  },
  // Dark brown extract bottle, ~13.5 cm: narrow neck flaring to a wide base, white ribbed cap.
  "Vanilla Bottle": {
    body: "M8,31 L22,31 Q23.8,31 23.8,33 C23.8,39 23,42 23.1,46 C23.4,52 28,68 28.9,77.6 L29.1,95.5 Q29,99 25.6,99 L4.4,99 Q1,99 0.9,95.5 L1.1,77.6 C2,68 6.6,52 6.9,46 C7,42 6.2,39 6.2,33 Q6.2,31 8,31 Z",
    top: 34, bottom: 98, tint: "dark",
    // where a label can go, and half the glass's width at each height
    taper: { from: 53, to: 95, half: [[46, 8.1], [53, 9.4], [60.5, 10.8], [69, 12.6], [77.6, 13.9], [98, 14.1]] },
    shine: "9,35 L11,35 L10.6,46 L6,76 L3.8,76 L8.6,46 Z", headroom: 17,
    lidSvg: id => `
      <rect class="jar-lid" x="7" y="19" width="16" height="11.8" rx="1.2" fill="url(#${id}w)"/>
      <g class="jar-ridges">${Array.from({ length: 13 }, (_, i) => `<line x1="${8.2 + i * 1.13}" y1="20.4" x2="${8.2 + i * 1.13}" y2="29"/>`).join("")}</g>`,
  },
  "Small Mason Jar": {
    body: "M8,33 L38,33 L38,37 C38,40 43,42 43,48 L43,93 Q43,99 37,99 L9,99 Q3,99 3,93 L3,48 C3,42 8,40 8,37 Z",
    lid: { x: 7, y: 25.5, w: 32, h: 8, rx: 1.5 }, ridges: "h", top: 39, bottom: 98, headroom: 25,
    threads: [34.5, 36.5],
  },
  "Large Mason Jar": {
    body: "M10,8 L42,8 L42,13 C42,17 49,19 49,26 L49,92 Q49,99 42,99 L10,99 Q3,99 3,92 L3,26 C3,19 10,17 10,13 Z",
    lid: { x: 9, y: 1, w: 34, h: 8, rx: 1.5 }, ridges: "h", top: 15, bottom: 98,
    threads: [10, 12],
  },
  "LocknLock 7L": {
    body: rr(2, 16, 114, 117, 7), top: 22, bottom: 132, shineX: 8,
    lidSvg: llLid(118, 5, [10, 72]),
    extras: `<rect class="jar-wheel-axle" x="10" y="130" width="98" height="4" rx="2"/>
      <circle class="jar-wheel" cx="20" cy="134.5" r="6"/><circle class="jar-wheel" cx="98" cy="134.5" r="6"/>
      <circle class="jar-hub" cx="20" cy="134.5" r="2"/><circle class="jar-hub" cx="98" cy="134.5" r="2"/>`,
  },
  // Side-on: flat across the back half, then the lid slopes down to the front
  // (left). The flip door is the sloped front half.
  "LocknLock 5L": {
    body: "M9,38 L80,17 L151,17 Q157,17 157,23 L157,105 Q157,111 151,111 L9,111 Q3,111 3,105 L3,44 Q3,39 9,38 Z",
    top: 21, bottom: 110, shine: "9,48 L13,47 L13,104 L9,104 Z",
    lidSvg: id => `
      <path class="jar-lid-teal" d="M3,33 L79,10 L156,10 Q160,10 160,14 L160,18 Q160,21 157,21 L81,21 L4,45 Q0,46 0,42 L0,37 Q0,34 3,33 Z" fill="url(#${id}t)"/>
      <path class="jar-lid-teal" d="M12,30.3 L11.5,26.6 L75.5,7.2 Q78.5,6.4 79,9 L79,10.3 Z" fill="url(#${id}t)"/>
      <polyline class="jar-seam-teal" fill="none" points="2,42 80,18.5 158,18.5"/>`,
  },
  "Rubbermaid 5.4L": {
    body: rr(3, 12, 106, 146, 5), top: 18, bottom: 157, shineX: 30,
    lidSvg: id => `
      <rect class="jar-spout" x="8" y="13" width="30" height="9" rx="4.5"/>
      <rect class="jar-lid-red" x="1" y="4" width="110" height="10" rx="3" fill="url(#${id}r)"/>
      <line class="jar-seam-red" x1="3" y1="11" x2="109" y2="11"/>`,
    // the moulded grip channel down the left side
    extras: `<path class="jar-edge jar-grip" d="M5,24 C22,27 23,40 23,62 L23,152"/>`,
  },
  "IKEA 365+ Jar": {
    body: rr(3, 12, 82, 122, 8), top: 16, bottom: 133, shineX: 9,
    lidSvg: id => `
      <rect class="jar-lid" x="1" y="2" width="86" height="12" rx="4" fill="url(#${id}w)"/>
      <line class="jar-seal" x1="4" y1="13" x2="84" y2="13"/>`,
  },
  // Brown glass cone (gentle taper, ~6 cm at the shoulder to ~8 cm at the base)
  // under a tall beige cap with a slight waist and a flip-lid loop at the top.
  "Halvtom Bottle": {
    body: "M10,36 L35,36 L42.2,104 Q43,111 37,111 L8,111 Q2,111 2.8,104 Z",
    top: 39, bottom: 110, tint: "brown", labelW: 27, shine: "11.6,42 L14.2,42 L8.2,104 L5.6,104 Z",
    lidSvg: id => `
      <path class="jar-cap" d="M10,36.5 L35,36.5 C34,28 33.5,22 33.5,18 C33.5,12 34,8 34,5 Q34,2.5 31.5,2.5 L13.5,2.5 Q11,2.5 11,5 C11,8 11.5,12 11.5,18 C11.5,22 11,28 10,36.5 Z" fill="url(#${id}b)"/>
      <line class="jar-cap-rim" x1="11.4" y1="5.6" x2="33.6" y2="5.6"/>
      <path class="jar-cap-loop" d="M14.6,5.8 L14.6,9.6 Q16.1,11.6 17.6,9.6 L17.6,5.8"/>`,
  },
  // E.D. Smith baking powder, ~13 cm: white tub, dark green label, ribbed yellow lid.
  "Baking Powder Tub": {
    body: rr(2, 33, 46, 66, 6), top: 47, bottom: 91, window: [40.6, 47, 4.4, 44], headroom: 19,
    skin: id => `<path class="pack-white" d="${rr(2, 33, 46, 66, 6)}"/><rect x="2" y="42" width="46" height="51" fill="#17513a"/>
      <path id="${id}arc" d="M6,53.5 Q21,46.5 36,53.5" fill="none"/>
      <g class="pack-print"><text font-size="6.4" textLength="28" lengthAdjust="spacingAndGlyphs"><textPath href="#${id}arc" startOffset="50%">E.D.SMITH</textPath></text>
        ${[["BAKING", 63.4, 8], ["POWDER", 71, 8], ["POUDRE", 78.6, 8], ["À PÂTE", 86.2, 7.6]].map(([w, y, s]) => `<text x="21" y="${y}" font-size="${s}" textLength="31" lengthAdjust="spacingAndGlyphs">${w}</text>`).join("")}
        <text x="21" y="91.4" font-size="3.6">450 g</text></g>
      <path class="pack-rule" d="M7,55.6 H35"/>`,
    lidSvg: id => `<rect x="3.4" y="20" width="43.200" height="14" rx="2" fill="#f0d02c" stroke="#a88a10" stroke-width=".5"/>
      <g class="pack-ribs">${Array.from({ length: 20 }, (_, i) => `<path d="M${(5.6 + i * 2.04).toFixed(1)},22.6 V32.6"/>`).join("")}</g>
      <rect x="3.400" y="20" width="43.200" height="14" rx="2" fill="url(#${id}s)"/>`,
  },
  "Tub": {
    body: rr(2, 33, 46, 66, 6), top: 46, bottom: 92, window: [40.6, 46, 4.4, 46], headroom: 19,
    skin: () => `<path class="pack-white" d="${rr(2, 33, 46, 66, 6)}"/><rect class="pack-c" x="2" y="42" width="46" height="51"/><rect class="pack-panel" x="7" y="54" width="28" height="25" rx="2"/>`,
    lidSvg: id => `<rect class="pack-c" x="3.4" y="21" width="43.2" height="13" rx="2"/><rect x="3.4" y="21" width="43.2" height="13" rx="2" fill="url(#${id}s)"/>`,
  },
  "Bag": {
    body: "M7,14 L55,14 L56,24 C59,40 61,60 60,92 Q60,99 53,99 L9,99 Q2,99 2,92 C1,60 3,40 6,24 Z",
    top: 34, bottom: 94, window: [50, 34, 4.6, 60], headroom: 6,
    skin: () => `<path class="pack-c" d="M7,14 L55,14 L56,24 C59,40 61,60 60,92 Q60,99 53,99 L9,99 Q2,99 2,92 C1,60 3,40 6,24 Z"/>
      <path class="pack-fold" d="M6,24 H56 M7,17.500 H55 M12,28 C10,34 11,38 9,46 M8,84 C11,88 10,92 13,96"/><rect class="pack-panel" x="11" y="44" width="33" height="32" rx="3"/>`,
    lidSvg: () => `<path class="pack-crimp" d="M7,14 L8.500,11 L10.700,14 L13,11 L15.200,14 L17.400,11 L19.600,14 L21.800,11 L24,14 L26.200,11 L28.400,14 L30.600,11 L32.800,14 L35,11 L37.200,14 L39.400,11 L41.600,14 L43.800,11 L46,14 L48.200,11 L50.400,14 L52.700,11 L55,14 Z"/>`,
  },
  "Box": {
    body: "M2,14 L10,6 L60,6 L60,103 L52,111 L2,111 Z", top: 24, bottom: 105, window: [44.500, 24, 4.600, 81], shine: "0,0",
    skin: () => `<path class="pack-c" d="M2,14 L10,6 L60,6 L60,103 L52,111 L2,111 Z"/><path class="pack-dark" d="M52,14 L60,6 L60,103 L52,111 Z"/><path class="pack-light" d="M2,14 L10,6 L60,6 L52,14 Z"/>
      <path class="pack-fold" d="M2,14 H52 V111 M22,14 L30,6"/><rect class="pack-panel" x="7" y="38" width="33" height="38" rx="2"/>`,
    lidSvg: () => "",
  },
  "Can": {
    body: rr(2, 36, 42, 63, 2.500), top: 43, bottom: 92, window: [37.400, 43, 4, 49], headroom: 32,
    skin: id => `<path d="${rr(2, 36, 42, 63, 2.500)}" fill="url(#${id}l)"/><rect class="pack-c" x="2.600" y="41" width="40.800" height="53"/><rect class="pack-panel" x="7" y="53" width="26" height="26" rx="13"/>`,
    lidSvg: id => `<rect class="jar-lid" x="1" y="34" width="44" height="3.600" rx="1.600" fill="url(#${id}l)"/><rect class="jar-lid" x="1" y="96.400" width="44" height="3.200" rx="1.600" fill="url(#${id}l)"/>`,
  },
  "Bottle": {
    body: "M15,16 L27,16 L27,27 C27,36 40,38 40,50 L40,116 Q40,123 33,123 L9,123 Q2,123 2,116 L2,50 C2,38 15,36 15,27 Z",
    top: 56, bottom: 116, window: [33.200, 56, 4, 60], shine: "0,0",
    skin: () => `<path class="pack-white" d="M15,16 L27,16 L27,27 C27,36 40,38 40,50 L40,116 Q40,123 33,123 L9,123 Q2,123 2,116 L2,50 C2,38 15,36 15,27 Z"/>
      <rect class="pack-c" x="2" y="53" width="38" height="58"/><rect class="pack-panel" x="6" y="66" width="23.500" height="30" rx="2"/>`,
    lidSvg: id => `<rect class="pack-c" x="13" y="4" width="16" height="13" rx="1.600"/><rect x="13" y="4" width="16" height="13" rx="1.600" fill="url(#${id}s)"/>`,
  },
};

let _jarSeq = 0;
const TRIM = .8;                   // share of a short jar's headroom that ``trim`` cuts
// How far down a trimmed graphic the lid starts, in % of its height.
function lidTopPct(kind) {
  const room = JAR_SHAPES[kind]?.headroom || 0;
  return room ? room * (1 - TRIM) / (jarH(kind) - room * TRIM) * 100 : 0;
}

// scale = CSS px per viewBox unit. photo = show the ingredient's photo as the
// contents (faint above the fill line) instead of its colour. trim = cut most
// of the empty space above short jars, so they're drawn bigger than true scale
// where the container is sized to fit (shelves and tiles). Returns "" for containers that aren't presets.
function jarSvg(kind, { level = 0, scale = 1.15, sid = null, img = null, title = "", photo = false, label = "", trim = false, color: chosen = "", form = "", packs = null } = {}) {
  const J = JARS[kind], S = JAR_SHAPES[kind];
  if (!J) return "";
  const id = `jar${++_jarSeq}`, L = S.lid, H = jarH(kind);
  const y0 = trim ? (S.headroom || 0) * TRIM : 0, vh = H - y0;
  const fillY = S.bottom - (S.bottom - S.top) * Math.max(0, Math.min(LMAX, level)) / LMAX;
  const color = chosen ? chosen.split(",")[0] : img ? jarColorCached(img) : null;
  const look = contentsLook(chosen, form), k = .7 + J.w / 100;       // bigger bits in bigger containers, so they still read
  const few = J.w < 60 ? k * 1.4 : k;                  // the last few bits in an empty one
  const asPhoto = photo && img, wrap = J.pack && !asPhoto;        // draw the packaging itself
  const peek = wrap && packs == null, [wx, wy, ww, wh] = S.window || [];
  const packColor = J.pack && img ? jarColorCached(img) : null;
  let lid = S.lidSvg ? S.lidSvg(id) : "";
  if (L) {
    const ridges = S.ridges === "v"
      ? Array.from({ length: 11 }, (_, i) => `<line x1="${L.x + 2 + i * (L.w - 4) / 10}" y1="${L.y + 1}" x2="${L.x + 2 + i * (L.w - 4) / 10}" y2="${L.y + L.h - 2.2}"/>`).join("")
      : `<line x1="${L.x + 1}" y1="${L.y + 2.5}" x2="${L.x + L.w - 1}" y2="${L.y + 2.5}"/><line x1="${L.x + 1}" y1="${L.y + 5}" x2="${L.x + L.w - 1}" y2="${L.y + 5}"/>`;
    lid = `<rect x="${L.x}" y="${L.y}" width="${L.w}" height="${L.h}" rx="${L.rx}" fill="url(#${id}l)" class="jar-lid"/>
      <g class="jar-ridges">${ridges}</g>`;
  }
  return `<svg class="jar${packs === 0 ? " none-left" : ""}${S.tint ? ` tint-${S.tint}` : ""}" viewBox="0 ${y0} ${J.w} ${vh}" width="${J.w * scale}" height="${vh * scale}"
      ${sid != null ? `data-sid="${sid}" data-top="${S.top}" data-bottom="${S.bottom}" data-h="${H}"` : ""}
      ${img && !chosen ? `data-img="${esc(img)}"` : ""} ${J.pack && img ? `data-pack="${esc(img)}"` : ""} style="${packColor ? `--pack-fill:${packColor};` : ""}--jw:${J.w};--jh:${vh};${color ? `--jar-fill:${color}` : ""}" role="img" aria-label="${esc(title || kind)}">
    ${title ? `<title>${esc(title)}</title>` : ""}
    <defs>
      <clipPath id="${id}c"><path d="${wrap ? `M${wx},${wy} h${ww} v${wh} h${-ww} Z` : S.body}"/></clipPath>
      ${J.pack ? `<linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-opacity=".28"/><stop offset=".25" stop-opacity="0"/><stop offset=".7" stop-opacity=".03"/><stop offset="1" stop-opacity=".34"/></linearGradient>` : ""}
      <linearGradient id="${id}l" x1="0" x2="1"><stop offset="0" stop-color="#eef1f4"/><stop offset=".45" stop-color="#b9c0c8"/><stop offset=".75" stop-color="#8d96a0"/><stop offset="1" stop-color="#d7dbe0"/></linearGradient>
      <linearGradient id="${id}w" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eceef0"/><stop offset="1" stop-color="#cfd3d8"/></linearGradient>
      <linearGradient id="${id}t" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4cc3bb"/><stop offset=".6" stop-color="#25a29b"/><stop offset="1" stop-color="#17797a"/></linearGradient>
      <linearGradient id="${id}b" x1="0" x2="1"><stop offset="0" stop-color="#c9bfb1"/><stop offset=".35" stop-color="#f3efe8"/><stop offset=".7" stop-color="#e2dbd0"/><stop offset="1" stop-color="#bcb2a4"/></linearGradient>
      <linearGradient id="${id}r" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c8344a"/><stop offset=".6" stop-color="#a8223a"/><stop offset="1" stop-color="#7f1528"/></linearGradient>
      <linearGradient id="${id}n" x1="0" x2="1"><stop offset="0" stop-color="#1f5a41"/><stop offset=".35" stop-color="#4f9a78"/><stop offset=".7" stop-color="#2d7355"/><stop offset="1" stop-color="#174632"/></linearGradient>
      <pattern id="${id}g" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx=".8" cy=".8" r=".35"/><circle cx="2.3" cy="2.1" r=".3"/></pattern>
      ${level > 0 && look.bits && !(photo && img) ? bitsPattern(`${id}m`, look, k) : ""}
    </defs>
    ${wrap ? `${S.skin(id)}<path d="${S.body}" fill="url(#${id}s)"/>` : `<path class="jar-glass" d="${S.body}"/>`}
    ${peek ? `<rect class="pack-window" x="${wx}" y="${wy}" width="${ww}" height="${wh}"/>` : ""}
    ${wrap && !peek ? "" : asPhoto ? `<g clip-path="url(#${id}c)">${photoFill(img, J.w, S, fillY, level)}</g>` : level > 0 ? `<g clip-path="url(#${id}c)">
      <rect class="jar-c" x="0" y="${fillY}" width="${J.w}" height="${H - fillY}"/>
      ${look.solid ? `<rect class="jar-gaps" x="0" y="${fillY}" width="${J.w}" height="${H - fillY}"/>` : ""}
      ${look.wet ? "" : `<rect class="jar-grain" x="0" y="${fillY}" width="${J.w}" height="${H - fillY}" fill="url(#${id}${look.bits ? "m" : "g"})"/>`}
      ${look.solid ? looseRow(look, k, J.w, fillY) : `<rect class="jar-surface" x="0" y="${fillY}" width="${J.w}" height="1.2"/>`}</g>`
      : `<g class="jar-left" clip-path="url(#${id}c)">${leftovers(look, few, J.w, S.bottom)}</g>`}
    ${peek ? `<rect class="pack-frame" x="${wx}" y="${wy}" width="${ww}" height="${wh}"/>` : ""}
    ${S.tint ? `<path class="jar-tint" d="${S.body}"/>` : ""}
    ${(S.threads || []).map(y => `<line class="jar-thread" x1="${L.x + 1.5}" y1="${y}" x2="${L.x + L.w - 1.5}" y2="${y}"/>`).join("")}
    ${J.pack ? "" : `<path class="jar-shine" d="M${shineFor(kind)}"/>`}
    <path class="jar-edge" d="${S.body}"/>
    ${S.extras || ""}
    ${lid}
    ${level > 0 || asPhoto || packs != null ? "" : spill(look, few, J.w, H)}
    ${label ? jarLabel(kind, label) : ""}
    ${packs > 1 ? `<g class="pack-badge" transform="translate(${J.w - 9} ${H - 10})"><rect x="-9" y="-8" width="19" height="16" rx="8"/><text x=".5" y="4">×${packs}</text></g>` : ""}
  </svg>`;
}

// ── what the contents look like ─────────────────────────────────────────────
// Each form is one piece drawn round (0,0) in ``c``: ``tile`` is the size of the
// repeating square it's scattered over and ``grid`` how many pieces go across it.
// Powder has no pieces of its own; a mix of colours gets coloured specks.
const PETAL = Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45})" d="M0,0 C1.7,-1.6 1.7,-4.4 0,-6.4 C-1.7,-4.4 -1.7,-1.6 0,0 Z"/><ellipse class="bit-dark" transform="rotate(${i * 45})" cx="0" cy="-3.6" rx=".55" ry="1.2"/>`).join("");
const FORMS = {
  "":     { name: "Powder", tile: 14, grid: 5, reach: 1.8, draw: () => `<path d="M-1.3,-.3 L-.2,-1.1 L1.2,-.5 L1,.8 L-.6,1.1 Z"/>` },
  flakes: { name: "Flakes & herbs", tile: 20, grid: 5, reach: 3.2, draw: () => `<path d="M-2.9,-.5 L-.6,-1.7 L2.8,-.6 L1.9,1 L-1.4,1.5 Z"/>` },
  seeds:  { name: "Seeds & beans", tile: 18, grid: 5, reach: 2.4, draw: () => `<ellipse rx="2.2" ry="1.6"/><ellipse class="bit-light" cx="-.6" cy="-.5" rx=".7" ry=".4"/>` },
  cloves: { name: "Cloves", tile: 24, grid: 4, reach: 5, draw: () => `<path d="M-.7,4.6 L-1.1,-1.4 L-2.4,-3 L-.9,-2.6 L0,-3 L.9,-2.6 L2.4,-3 L1.1,-1.4 L.7,4.6 Z"/><circle cx="0" cy="-3.4" r="1.4"/>` },
  leaves: { name: "Leaves", tile: 30, grid: 3, reach: 8.5, draw: () => `<path d="M-8,0 C-4.5,-3.9 3.5,-3.9 8,0 C3.5,3.9 -4.5,3.9 -8,0 Z"/><path class="bit-line" d="M-8,0 L6.5,0 M-3.5,0 L-1.5,-2 M-3.5,0 L-1.5,2 M.8,0 L2.8,-1.8 M.8,0 L2.8,1.8"/>` },
  stars:  { name: "Star anise", tile: 30, grid: 3, reach: 6.6, draw: () => PETAL + `<circle class="bit-dark" r=".9"/>` },
  sticks: { name: "Sticks", tile: 30, grid: 4, reach: 13, turn: 16, draw: () => `<rect x="-2.4" y="-12" width="4.8" height="24" rx="1.6"/><path class="bit-line" d="M-.4,-11 L-.4,11 M.9,-11 L.9,11"/>` },
};
FORMS.liquid = { name: "Liquid", tile: 14, grid: 5, reach: 3.4, turn: 1, draw: () => `<path d="M0,-3.4 C1,-1.6 2.3,-.4 2.3,1.1 A2.3,2.3 0 0 1 -2.3,1.1 C-2.3,-.4 -1,-1.6 0,-3.4 Z"/><ellipse class="bit-light" cx="-.8" cy="1.1" rx=".5" ry=".9"/>` };
const FILL = "var(--jar-fill, #c8935a)";      // the first colour, which may still be on its way from the photo

// color: "" or "#a,#b…". ``bits``: pieces to scatter; ``solid``: pieces with gaps between, not powder.
function contentsLook(color, form) {
  const F = FORMS[form] || FORMS[""], colors = [FILL, ...(color || "").split(",").slice(1)];
  if (F === FORMS.liquid) return { F, colors, wet: true };          // smooth, in the first colour only
  return { F, colors, solid: F !== FORMS[""], bits: F !== FORMS[""] || colors.length > 1 };
}
// The same "random" numbers every time, so nothing jumps about between redraws.
function steadyRandom(seed) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const piece = (F, c, x, y, turn, k = 1) =>
  `<g class="bit" style="fill:${c}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.round(turn)})${k === 1 ? "" : ` scale(${k.toFixed(2)})`}">${F.draw()}</g>`;
const turnOf = (F, rnd) => F.turn ? (rnd() - .5) * 2 * F.turn : rnd() * 360;

const _bits = new Map();        // the inside of each pattern, by form and colours
function bitsPattern(id, { F, colors }, k) {
  const key = F.name + colors.join();
  if (!_bits.has(key)) {
    const T = F.tile, n = F.grid, rnd = steadyRandom(7), out = [];
    const order = Array.from({ length: n * n }, (_, i) => i).sort(() => rnd() - .5);
    order.forEach((cell, i) => {
      const x = (cell % n + .15 + rnd() * .7) * T / n, y = (Math.floor(cell / n) + .15 + rnd() * .7) * T / n, turn = turnOf(F, rnd);
      // pieces over an edge are drawn again on the far side, so the tiles join up
      for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T])
        if (x + dx > -F.reach && x + dx < T + F.reach && y + dy > -F.reach && y + dy < T + F.reach)
          out.push(piece(F, colors[i % colors.length], x + dx, y + dy, turn));
    });
    _bits.set(key, out.join(""));
  }
  return `<pattern id="${id}" width="${F.tile}" height="${F.tile}" patternUnits="userSpaceOnUse" patternTransform="scale(${k.toFixed(2)})">${_bits.get(key)}</pattern>`;
}
// Whole pieces along the fill line, so the top is uneven instead of sliced flat.
function looseRow({ F, colors }, k, w, y) {
  const rnd = steadyRandom(3), step = F.tile / F.grid * k, out = [];
  for (let x = step / 2, i = 0; x < w; x += step, i++)
    out.push(piece(F, colors[i % colors.length], x, y + (F.turn ? 9 * k : k) + rnd() * 2 * k, turnOf(F, rnd), k));
  return out.join("");
}

// Empty: a little left in the bottom, and a bit spilled on the shelf around it.
// Big pieces lie flat and there are fewer of them.
const lying = (F, rnd) => F.turn || F === FORMS.cloves ? 90 + (rnd() - .5) * 30 : F === FORMS.leaves ? (rnd() - .5) * 24 : rnd() * 360;
const small = F => Math.min(1, 5 / F.reach);
function leftovers({ F, colors, solid, wet }, k, w, floor) {
  if (wet) return `<rect class="bit" style="fill:${FILL}" x="-1" y="${floor - 1.8 * k}" width="${w + 2}" height="${1.8 * k + 3}"/>`;
  const rnd = steadyRandom(11), c = i => colors[i % colors.length];
  if (solid) return [.3, .52, .72].map((f, i) => piece(F, c(i), w * f, floor - 2 * k, lying(F, rnd), k * small(F))).join("");
  return [[.3, 3.6, 1.7], [.52, 5.2, 2.7], [.74, 3, 1.4]].map(([f, rx, ry], i) =>
    `<ellipse class="bit" style="fill:${c(i)}" cx="${w * f}" cy="${floor}" rx="${rx * k}" ry="${ry * k}"/>`).join("")
    + [.2, .41, .63, .84].map((f, i) => `<circle class="bit" style="fill:${c(i + 1)}" cx="${w * f}" cy="${floor - 1.2 * k}" r="${.8 * k}"/>`).join("");
}
// A flat pool that has run out from under one side, its shine, and two stray drops.
function pool(k, w, floor) {
  const p = (x, y) => `${(w + x * k).toFixed(1)},${(floor + y * k).toFixed(1)}`;
  return `<g class="jar-spill jar-pool" style="fill:${FILL}">
    <path class="bit" d="M${p(-13, .5)} C${p(-10, -.9)} ${p(-4, -.7)} ${p(-1, -1.3)} C${p(2.5, -2)} ${p(6.5, -1.7)} ${p(8, -.4)} C${p(9.3, .8)} ${p(7, 1.7)} ${p(4, 1.7)} C${p(1.5, 1.7)} ${p(0, 2.5)} ${p(-3.5, 2.3)} C${p(-7, 2.1)} ${p(-14.5, 2)} ${p(-13, .5)} Z"/>
    <path class="pool-shine" d="M${p(.8, -.6)} C${p(2.8, -1.1)} ${p(5, -1)} ${p(6.2, -.2)}"/>
    <ellipse class="bit" cx="${-3 * k}" cy="${floor + .3}" rx="${1.3 * k}" ry="${.6 * k}"/><ellipse class="bit" cx="${w * .18}" cy="${floor + 1.2 * k}" rx="${.9 * k}" ry="${.45 * k}"/></g>`;
}
function spill({ F, colors, solid, wet }, k, w, floor) {
  if (wet) return pool(k, w, floor);
  const rnd = steadyRandom(5), c = i => colors[i % colors.length];
  const at = solid ? [[-3, 0], [w + 2.5, 0], [w * .62, .8]] : [[-4.6, 0, .7], [-2, .5, 1.2], [w * .24, 1, .8], [w * .7, 1.1, 1], [w + 1.4, .4, 1.4], [w + 3.9, -.1, .9], [w + 6, .5, .6]];
  return `<g class="jar-spill">${at.map(([x, y, r], i) => solid
    ? piece(F, c(i), x, floor - 1.2 * k + y, lying(F, rnd), k * small(F) * .9)
    : `<ellipse class="bit" style="fill:${c(i)}" cx="${x}" cy="${floor - r * k * .6 + y}" rx="${r * k * 1.15}" ry="${r * k * .85}"/>`).join("")}</g>`;
}

// The photo cropped to the container body: a ghost of it all the way up, and
// solid up to the fill line.
function photoFill(img, w, S, fillY, level) {
  const h = S.bottom + 2 - S.top;
  const im = `<image href="${imgSrc(img)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`;
  const layer = (y, cls) => `<svg class="${cls}" x="0" y="${y}" width="${w}" height="${S.bottom + 2 - y}" viewBox="0 ${y - S.top} ${w} ${S.bottom + 2 - y}" overflow="hidden">
    <rect class="jar-photo-bg" x="0" y="0" width="${w}" height="${h}"/>${im}</svg>`;
  return layer(S.top, "jar-photo-ghost") + (level > 0 ? layer(fillY, "jar-photo")
    + `<rect class="jar-photo-line" x="0" y="${fillY}" width="${w}" height="1.4"/>` : "");
}

// ── handwritten name labels ─────────────────────────────────────────────────
// A paper sticker centred on the container. Tries the name across and sideways,
// on 1–3 lines, and keeps whichever lets the writing be biggest.
const LABEL_FONT = "Patrick Hand";
const _labelCx = document.createElement("canvas").getContext("2d");
function textEm(s) {               // width of s in ems
  _labelCx.font = `100px "${LABEL_FONT}", cursive`;
  return _labelCx.measureText(s).width / 100;
}
// Redraw once the font arrives, since the fit was measured with a fallback.
const loadLabelFont = () => document.fonts?.load(`20px "${LABEL_FONT}"`).then(() => {
  if (UI.jarLabels && !modalStack.length) render();
}).catch(() => {});

// Every way to break the words over up to ``max`` lines.
function lineBreaks(words, max) {
  if (max === 1 || words.length === 1) return [[words.join(" ")]];
  const out = [[words.join(" ")]];
  for (let i = 1; i < words.length; i++)
    for (const rest of lineBreaks(words.slice(i), max - 1)) out.push([words.slice(0, i).join(" "), ...rest]);
  return out;
}

// A label on sloping glass: the sticker's sides follow the glass, and the
// writing is as big as its narrow top edge allows.
function taperedLabel(S, w, cap, text) {
  const { from, to, half } = S.taper, EDGE = 1.6, PAD = 2, mid = (from + to) / 2;
  const halfAt = y => {
    const i = Math.max(1, half.findIndex(p => p[0] >= y)), [y0, a] = half[i - 1], [y1, b] = half[i];
    return a + (b - a) * (y - y0) / (y1 - y0) - EDGE;
  };
  let best = null;
  for (const side of [false, true]) for (const lines of lineBreaks(text.trim().split(/\s+/).slice(0, 6), 3)) {
    const em = Math.max(...lines.map(textEm));
    for (let fs = cap; fs > 1; fs -= .2) {
      const tall = side ? em * fs + 2 * PAD : lines.length * fs + PAD, wide = side ? lines.length * fs + 1 : em * fs + PAD;
      if (tall > to - from || wide / 2 > halfAt(mid - tall / 2)) continue;
      if (!best || fs > best.fs * (side && !best.side ? 1.2 : 1.02)) best = { fs, side, lines, tall };
      break;
    }
  }
  if (!best) return "";
  const { fs, side, lines, tall } = best, cx = w / 2, y1 = mid - tall / 2, y2 = mid + tall / 2;
  const ys = [y1, ...half.map(p => p[0]).filter(y => y > y1 && y < y2), y2];
  const pts = [...ys.map(y => [cx + halfAt(y), y]), ...ys.reverse().map(y => [cx - halfAt(y), y])];
  return `<g class="jar-label"><path d="M${pts.map(p => p.map(n => n.toFixed(1)).join()).join(" L")} Z"/>
    <g transform="translate(${cx} ${mid})${side ? " rotate(-90)" : ""}">${lines.map((l, i) =>
      `<text x="0" y="${(i - (lines.length - 1) / 2) * fs + fs * .32}" font-size="${fs}">${esc(l)}</text>`).join("")}</g></g>`;
}

function jarLabel(kind, text) {
  if (JAR_SHAPES[kind].taper) return taperedLabel(JAR_SHAPES[kind], JARS[kind].w, jarH(kind) * .16, text);
  const S = JAR_SHAPES[kind], w = JARS[kind].w, span = S.bottom - S.top, LH = 1.0, PAD = 2;
  const front = S.window && S.window[0] + 1;           // packaging: stay clear of the level strip
  const boxW = front ? front - 5 : S.labelW || (w - 6) * .84, cap = jarH(kind) * .16;
  let best = null;
  for (const side of [false, true]) {
    const [len, thick] = side ? [span * .92, boxW] : [boxW, span * .62];
    for (const lines of lineBreaks(text.trim().split(/\s+/).slice(0, 6), 3)) {
      const em = Math.max(...lines.map(textEm));
      const fs = Math.min((len - 2 * PAD) / em, (thick - PAD) / (lines.length * LH), cap);
      // only turn sideways when it's clearly bigger
      if (!best || fs > best.fs * (side && !best.side ? 1.2 : 1.02)) best = { fs, side, lines, em };
    }
  }
  const { fs, side, lines, em } = best, cx = (front || w) / 2 + (front ? .5 : 0), cy = (S.top + S.bottom) / 2;
  const bw = em * fs + 2 * PAD, bh = lines.length * LH * fs + PAD;
  return `<g class="jar-label" transform="translate(${cx} ${cy}) rotate(${side ? -90 : -1.5})">
    <rect x="${-bw / 2}" y="${-bh / 2}" width="${bw}" height="${bh}" rx="1.5"/>
    ${lines.map((l, i) => `<text x="0" y="${(i - (lines.length - 1) / 2) * LH * fs + fs * .32}" font-size="${fs}">${esc(l)}</text>`).join("")}</g>`;
}

// ── how items look in a kitchen area ────────────────────────────────────────
// Always in their container, filled to the level with the contents' colour or,
// with Photos on, the ingredient's photo. Labels adds the names; Meters swaps
// the shelves for tiles with the name and level. All remembered per device.

// {cls, html} for one item. ``shelf``: it stands on a shelf, the only place
// name labels are drawn (tiles have the name underneath). Items without a
// preset container keep their photo.
function stockVisual(ing, st, { shelf = false } = {}) {
  if (!JARS[st.container]) return { cls: "", html: pic(ing) };
  const labels = shelf && UI.jarLabels;
  return {
    cls: "v-jar",
    html: jarSvg(st.container, { level: st.level, img: ing.image, color: ing.color, form: ing.form, packs: st.packs, title: `${ing.name} · ${st.container} · ${stText(st)}`,
      photo: UI.jarPhotos, trim: true, label: labels ? ing.label_name || ing.name : "" }),
  };
}

// Elsewhere items show their photo, unless they're in store packaging we can draw.
const packVisual = (ing, st) => JARS[st.container]?.pack ? stockVisual(ing, st) : null;

function jarViewControl() {
  const btn = (key, text, title, off = false) => `<button class="btn ${UI[key] && !off ? "on" : ""}" ${off ? "disabled" : ""} data-act="jar-toggle" data-key="${key}" aria-pressed="${UI[key]}" title="${title}">${text}</button>`;
  return btn("jarPhotos", "🖼️ Photos", "Fill the containers with the ingredient's photo instead of its colour")
    + btn("jarLabels", "🏷️ Labels", UI.jarMeters ? "Names are already shown under the meters" : "Handwritten name labels on the containers", UI.jarMeters)
    + btn("jarMeters", "📊 Meters", "Show each item's name and how full it is, instead of the shelf");
}

ACT["jar-toggle"] = el => {
  const key = el.dataset.key;
  UI[key] = !UI[key];
  try { localStorage.setItem(key, UI[key] ? "1" : "0"); } catch (_) { /* private mode */ }
  render();
  if (key === "jarLabels" && UI.jarLabels) loadLabelFont();
};
if (UI.jarLabels) loadLabelFont();

// A soft vertical highlight down the left side of the glass.
function shineFor(kind) {
  const S = JAR_SHAPES[kind];
  if (S.shine) return S.shine;
  const x = S.shineX ?? 7.5, w = JARS[kind].w > 80 ? 4 : 2.6;
  return `${x},${S.top + 4} L${x + w},${S.top + 4} L${x + w},${S.bottom - 6} L${x},${S.bottom - 6} Z`;
}

// ── contents colour, sampled from the ingredient photo ──────────────────────
const _jarColors = new Map();   // image -> colour string, or a pending Promise

function jarColorCached(img) {
  const c = _jarColors.get(img);
  if (typeof c === "string") return c;
  if (!c) _jarColors.set(img, sampleColor(imgSrc(img)).then(col => {
    _jarColors.set(img, col);
    document.querySelectorAll(`svg.jar[data-pack="${CSS.escape(img)}"]`).forEach(s => s.style.setProperty("--pack-fill", col));
    document.querySelectorAll(`svg.jar[data-img="${CSS.escape(img)}"]`).forEach(s => s.style.setProperty("--jar-fill", col));
    return col;
  }));
  return null;
}

// "#rrggbb" or "rgb(r,g,b)" -> [r, g, b]
const rgbOf = c => c[0] === "#" ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).map(Number);
const hexOf = c => "#" + rgbOf(c).map(n => n.toString(16).padStart(2, "0")).join("");

// Where a photo's colour falls when sorting: round the rainbow from red, then
// whites, greys and blacks from light to dark, then things with no photo.
function colorRank(ing) {
  const c = ing.color || (ing.image && jarColorCached(ing.image));
  if (c) {
    const [r, g, b] = rgbOf(c), mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
    if (d < 24 || d / mx < .16) return 1000 - (r + g + b) / 3;
    const h = 60 * (mx === r ? (g - b) / d : mx === g ? 2 + (b - r) / d : 4 + (r - g) / d);
    return (h + 375) % 360;                       // pinkish reds start the row, not end it
  }
  return 2000;
}
// Colours are read from the photos in the background: redraw once they're in.
let _colorWait = null;
function awaitColors(imgs) {
  const pending = imgs.map(i => _jarColors.get(i)).filter(c => c instanceof Promise);
  if (_colorWait || !pending.length) return;
  _colorWait = Promise.all(pending).then(cs => {
    _colorWait = null;
    if (cs.some(Boolean) && UI.shelfSort === "color") render();    // none readable: don't keep trying
  });
}

// Average of the photo's "subject" pixels: skips transparency and the white
// studio background, and leans towards saturated pixels so a red spice reads
// red rather than the beige of its shading. Mostly-white photos (salt, flour)
// come out pale.
function sampleColor(src) {
  return new Promise(resolve => {
    const im = new Image();
    im.onload = () => {
      try {
        const N = 48, cv = document.createElement("canvas");
        cv.width = cv.height = N;
        const cx = cv.getContext("2d", { willReadFrequently: true });
        cx.drawImage(im, 0, 0, N, N);
        const px = cx.getImageData(0, 0, N, N).data;
        let r = 0, g = 0, b = 0, w = 0, kept = 0, seen = 0;
        for (let i = 0; i < px.length; i += 4) {
          if (px[i + 3] < 200) continue;
          seen++;
          const R = px[i], G = px[i + 1], B = px[i + 2];
          const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
          if (mn > 228) continue;                       // white background
          const sat = mx ? (mx - mn) / mx : 0, wt = 0.15 + sat * 2;
          r += R * wt; g += G * wt; b += B * wt; w += wt; kept++;
        }
        if (!seen || kept / seen < 0.03) return resolve("#ece6da");
        resolve(`rgb(${Math.round(r / w)},${Math.round(g / w)},${Math.round(b / w)})`);
      } catch (_) { resolve(null); }
    };
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

// Tap on a jar → level at that height (detail screen).
function jarLevelAt(svg, clientY) {
  const r = svg.getBoundingClientRect();
  const y = (clientY - r.top) / r.height * (+svg.dataset.h || 100), top = +svg.dataset.top, bot = +svg.dataset.bottom;
  return Math.max(0, Math.min(LMAX, Math.round((bot - y) / (bot - top) * LMAX)));
}

// ── picker: the presets + "Other…" free text ─────────────────────────────────
// inputAttrs go on the free-text input so the existing change handlers save it.
// look = {img, color, form}: draws them holding that ingredient.
function containerPicker(value, inputAttrs, look = {}) {
  const other = !!value && !JARS[value];
  const btn = k => `<button type="button" class="cbtn ${k === value ? "sel" : ""}" data-cpick="${k}" title="${k}${JARS[k].size ? ` (${JARS[k].size})` : ""}">
      <span class="cicon">${jarSvg(k, { level: 7, scale: 0.4, ...look })}</span><span>${JARS[k].label || k.replace(" Jar", "")}<small>${JARS[k].note || JARS[k].size}</small></span></button>`;
  const kinds = Object.keys(JARS);
  return `<div class="cpick">
    ${kinds.filter(k => !JARS[k].pack).map(btn).join("")}
    <span class="cpick-head">Store packaging</span>
    ${kinds.filter(k => JARS[k].pack).map(btn).join("")}
    <button type="button" class="cbtn ${other ? "sel" : ""}" data-cpick=""><span class="cicon cother-ic">✎</span><span>Other<small>type it</small></span></button>
    <input class="cother" ${inputAttrs} value="${esc(other ? value : "")}" placeholder="Bag, Box, Bottle…" ${other ? "" : "hidden"}>
  </div>`;
}

// Redraw the pickers inside ``el`` for a different colour, form or photo.
function repaintPickers(el, look) {
  $$(".cbtn", el).forEach(b => { if (b.dataset.cpick) $(".cicon", b).innerHTML = jarSvg(b.dataset.cpick, { level: 7, scale: 0.4, ...look }); });
}

// Size to use after picking ``kind``: the preset's, unless a custom size was typed.
const jarSizeFor = (kind, currentQty) =>
  JARS[kind]?.size && (!currentQty || PRESET_SIZES.has(currentQty.trim())) ? JARS[kind].size : currentQty;

// Shared click handling; returns true if it handled the click.
// onPick(container, qty) saves; "Other…" just reveals the text box.
function cpickClick(btn, qtyNow, onPick) {
  const k = btn.dataset.cpick, box = btn.closest(".cpick");
  if (k) { onPick(k, jarSizeFor(k, qtyNow)); return true; }
  box.querySelectorAll(".cbtn").forEach(b => b.classList.toggle("sel", b === btn));
  const inp = box.querySelector(".cother");
  inp.hidden = false; inp.focus();
  return true;
}

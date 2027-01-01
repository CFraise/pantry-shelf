"use strict";
// ── Container presets: flat container graphics + the container picker ───────
// Everything is drawn to scale (100 viewBox units = a 1 L mason jar's height,
// ~17 cm, so 1 cm ≈ 5.9 units). Each preset's viewBox is w × h. The contents
// fill to the stock level and take their colour from the ingredient's photo.

// group: where the picker lists it. pack: store packaging, so it can also be counted
// unopened. see: packaging you can see into. hide: a container you can't see into,
// which gets the same level strip as packaging.
const JARS = {
  "Spice Jar":       { group: "small", size: "120 ml", w: 30 },
  "Simply Organic": { group: "small", size: "150 ml", w: 30, note: "150 ml · green lid" },
  "Vanilla Bottle":  { group: "small", size: "125 ml", w: 30, note: "125 ml · white cap" },
  "Blueberry Mill":  { group: "small", size: "", w: 36, h: 120, label: "Le Creuset Mill", note: "20 cm · blueberry", hide: true },
  "Silver Lid Jar":  { group: "glass", size: "250 ml", w: 40, note: "250 ml · clear" },
  "Mini Mason Jar":  { group: "glass", size: "330 ml", w: 42 },
  "Small Mason Jar": { group: "glass", size: "500 ml", w: 46 },
  "Large Mason Jar": { group: "glass", size: "1 L",    w: 52 },
  "Bonne Maman Jar": { group: "glass", size: "325 ml", w: 46, label: "Bonne Maman", note: "325 ml · gingham lid" },
  // LocknLock flip-top pantry containers (Starfrit): the 7 L end-on, the 5 L side-on.
  "LocknLock 7L":    { group: "bins", size: "7 L",    w: 118, h: 141, label: "LocknLock", note: "7 L · wheels" },
  "LocknLock 5L":    { group: "bins", size: "5 L",    w: 160, h: 112, label: "LocknLock", note: "5 L · flip-top" },
  "Rubbermaid 5.4L": { group: "bins", size: "5.4 L",  w: 112, h: 159, label: "Rubbermaid", note: "5.4 L · red lid" },
  "IKEA 365+ Jar":   { group: "bins", size: "4 L",    w: 88,  h: 135, label: "IKEA 365+", note: "4 L" },
  "OXO POP Medium":  { group: "bins", size: "1.6 L",  w: 62,  h: 118, label: "OXO POP", note: "Medium · 1.6 L" },
  "OXO POP Tall":    { group: "bins", size: "2.1 L",  w: 62,  h: 156, label: "OXO POP", note: "Tall · 2.1 L" },
  "Halvtom Bottle":  { group: "pour", size: "300 ml", w: 45,  h: 112, label: "Halvtom", note: "300 ml · pourer" },
  "Brugdhaj Bottle": { group: "pour", size: "200 ml", w: 38,  h: 114, label: "Brugdhaj", note: "200 ml · beige", hide: true },
  "OXO Squeeze Bottle": { group: "pour", size: "355 ml", w: 38, h: 122, label: "OXO Squeeze", note: "355 ml · white lid" },
  // Store packaging. If you can't see in, a strip down the side shows the level.
  // The plain ones have no size of their own and take their colour from the photo.
  "Baking Powder Tub": { group: "pack", size: "450 g", w: 50, label: "Baking Powder", note: "450 g · yellow lid", pack: true },
  "Corn Starch Tub":  { group: "pack", size: "1 kg",   w: 74, h: 112, label: "Corn Starch", note: "1 kg · blue lid", pack: true },
  "Corn Syrup Bottle": { group: "bottles", size: "500 ml", w: 50, h: 114, label: "Corn Syrup", note: "500 ml · Crown", pack: true, see: true },
  "Coconut Oil Tub":  { group: "pack", size: "2.48 L", w: 84, h: 106, label: "Coconut Oil", note: "2.48 L · orange lid", pack: true, see: true },
  "Olive Oil Bottle": { group: "bottles", size: "2 L",    w: 68, h: 172, label: "Olive Oil", note: "2 L · green glass", pack: true, see: true },
  "Cooking Spray Can": { group: "bottles", size: "482 g", w: 38, h: 138, label: "Cooking Spray", note: "482 g · black cap", pack: true },
  "Soy Sauce Jug":    { group: "bottles", size: "1.89 L", w: 84, h: 152, label: "Soy Sauce", note: "1.89 L · Kikkoman", pack: true, see: true },
  "Rice Flour Bag":   { group: "pack", size: "800 g",  w: 74, h: 112, label: "Rice Flour", note: "800 g · Suraj", pack: true },
  "Yogurt Tub":       { group: "pack", size: "1.36 kg", w: 80, label: "Greek Yogurt", note: "1.36 kg · Kirkland", pack: true },
  "Bouillon Jar":     { group: "pack", size: "597 g", w: 58, label: "Better Than Bouillon", note: "597 g · gold lid", pack: true, see: true },
  "Vegenaise Jar":    { group: "pack", size: "355 ml", w: 46, label: "Vegenaise", note: "355 ml · orange lid", pack: true, see: true },
  "Milk Jug":         { group: "bottles", size: "4 L", w: 92, h: 160, label: "Milk", note: "4 L · Island Farms", pack: true, see: true },
  "Worcestershire Bottle": { group: "bottles", size: "291 ml", w: 40, h: 124, label: "Worcestershire", note: "291 ml · No Name", pack: true, see: true },
  "Cider Vinegar Bottle": { group: "bottles", size: "473 ml", w: 46, h: 112, label: "Cider Vinegar", note: "473 ml · Only Goodness", pack: true, see: true },
  "Red Wine Vinegar Bottle": { group: "bottles", size: "500 ml", w: 42, h: 156, label: "Red Wine Vinegar", note: "500 ml · Berio", pack: true, see: true },
  "Peanut Oil Bottle": { group: "bottles", size: "1 L", w: 58, h: 150, label: "Peanut Oil", note: "1 L · Great Value", pack: true, see: true },
  "Michiu Bottle":    { group: "bottles", size: "600 ml", w: 46, h: 154, label: "Cooking Wine", note: "600 ml · Michiu", pack: true, see: true },
  "Rice Vinegar Bottle": { group: "bottles", size: "710 ml", w: 52, h: 148, label: "Rice Vinegar", note: "710 ml · Mizkan", pack: true, see: true },
  "Chinkiang Bottle": { group: "bottles", size: "550 ml", w: 42, h: 146, label: "Chinkiang", note: "550 ml · black vinegar", pack: true, see: true },
  "Smoked Paprika Tin": { group: "spices", size: "75 g", w: 36, label: "Smoked Paprika", note: "75 g · red lid", pack: true },
  "Furikake Jar":     { group: "spices", size: "50 g", w: 34, label: "Furikake", note: "50 g · Ajishima", pack: true, see: true },
  "Star Anise Jar":   { group: "spices", size: "17 g", w: 32, label: "Star Anise", note: "17 g · Morton & Bassett · red lid", pack: true, see: true },
  "Tajin Bottle":     { group: "spices", size: "255 g", w: 38, h: 108, label: "Tajin", note: "255 g · green cap", pack: true, see: true },
  "Ajinomoto Panda":  { group: "spices", size: "70 g", w: 30, label: "MSG", note: "70 g · Aji-no-moto panda", pack: true, see: true },
  "Ground Cloves Jar": { group: "spices", size: "37 g", w: 32, label: "Ground Cloves", note: "37 g · Club House", pack: true, see: true },
  "Umami Jar":        { group: "spices", size: "60 g", w: 30, label: "Umami Seasoning", note: "60 g · Trader Joe's", pack: true, see: true },
  "Montreal Chicken Jar": { group: "spices", size: "170 g", w: 36, label: "Montreal Chicken", note: "170 g · Club House", pack: true, see: true },
  "Food Colour Box":  { group: "spices", size: "3 × 15 ml", w: 58, label: "Food Colour", note: "3 × 15 ml · Club House", pack: true },
  "Tub":             { group: "pack", size: "", w: 50, pack: true },
  "Bag":             { group: "pack", size: "", w: 62, pack: true },
  "Box":             { group: "pack", size: "", w: 62, h: 112, pack: true },
  "Can":             { group: "pack", size: "", w: 46, pack: true },
  "Bottle":          { group: "pack", size: "", w: 42, h: 124, pack: true },
};
const JAR_GROUPS = {               // name, and the container that stands for the group
  small: ["Spice jars & mills", "Spice Jar"], glass: ["Mason & glass jars", "Large Mason Jar"], bins: ["Pantry bins", "OXO POP Medium"],
  pour: ["Oil & squeeze bottles", "Halvtom Bottle"], bottles: ["Store bottles & jugs", "Soy Sauce Jug"],
  spices: ["Store spices", "Tajin Bottle"], pack: ["Store tubs, bags & boxes", "Box"],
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
// A ribbed plastic cap, and a few printed words: [text, baseline, size, fitted width or 0, colour].
const cap = (id, x, y, w, h, color, ribs) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${color}"/>
  <g class="cap-ribs">${Array.from({ length: ribs }, (_, i) => `<path d="M${(x + 2 + i * (w - 4) / (ribs - 1)).toFixed(1)},${y + 3} V${y + h - 1.5}"/>`).join("")}</g>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="url(#${id}s)" stroke="rgba(0,0,0,.4)" stroke-width=".5"/>`;
const words = (x, lines) => `<g class="pack-words">${lines.map(([t, y, fs, w, c]) => `<text x="${x}" y="${y}" font-size="${fs}" fill="${c}"${w ? ` textLength="${w}" lengthAdjust="spacingAndGlyphs"` : ""}>${t}</text>`).join("")}</g>`;
// OXO POP: a clear square box, white lid with the round button you press.
const oxoPop = h => ({
  body: rr(3, 15, 56, h - 16, 5), top: 20, bottom: h - 2, shineX: 8,
  lidSvg: id => `<rect x="19" y="1.5" width="24" height="5" rx="2" fill="url(#${id}w)" stroke="#9aa2aa" stroke-width=".5"/><rect class="jar-lid" x="1" y="5" width="60" height="11" rx="3" fill="url(#${id}w)"/><line class="jar-seal" x1="4" y1="16.5" x2="58" y2="16.5"/>`,
});
// A round bottle or jar standing on y = h - 1: neck of half-width ``n`` from y0 to y1, full width from y2.
const flask = (w, h, n, y0, y1, y2, r = 6) => { const c = w / 2, d = y2 - y1, m = (y1 + d * .55).toFixed(1), k = (y1 + d * .45).toFixed(1);
  return `M${c - n},${y0} H${c + n} V${y1} C${c + n},${m} ${w - 1.5},${k} ${w - 1.5},${y2} V${h - 1 - r} Q${w - 1.5},${h - 1} ${w - 1.5 - r},${h - 1} H${1.5 + r} Q1.5,${h - 1} 1.5,${h - 1 - r} V${y2} C1.5,${k} ${c - n},${m} ${c - n},${y1} Z`; };
// A wrap-around paper label from edge to edge.
const band = (w, y, h, c) => `<rect x="1.5" y="${y}" width="${w - 3}" height="${h}" fill="${c}"/>`;
const JAR_SHAPES = {
  "Silver Lid Jar": {
    body: flask(40, 100, 15.5, 55, 57, 61), lid: { x: 3.5, y: 47, w: 33, h: 8, rx: 1.5 }, ridges: "h", top: 58, bottom: 98, headroom: 46,
  },
  // Island Farms 4 L: milky plastic, a handle you can see through, red label.
  "Milk Jug": {
    body: "M33,16 L57,16 L57,24 C59,36 86,42 88,70 L90,148 Q90,159 80,159 L12,159 Q2,159 2,148 L4,70 C6,42 31,36 33,24 Z M67,48 C60,56 61,82 69,87 C78,89 80,76 78,66 C76,57 71,50 67,48 Z",
    top: 36, bottom: 158, rule: "evenodd", tint: "milk", shine: "9,70 L13,70 L12,90 L8,90 Z",
    extras: `<path d="M3.2,104 C4,96 9,94 16,95 L60,101 Q72,103 73,113 L74,146 H2 Z" fill="#dc3a2c"/><rect x="6" y="113" width="26" height="29" fill="#fbfaf5"/><path d="M8,118 H30 M8,122 H26 M8,126 H29 M8,130 H24 M8,134 H28 M8,138 H25" stroke="#3a3a3a" stroke-width="1"/>
      <path d="M36,110 Q50,105 64,111 V125 Q50,130 36,125 Z" fill="#3c9444" stroke="#fff" stroke-width="1"/>`,
    print: () => words(50, [["island", 116.5, 6.6, 18, "#fff"], ["FARMS", 123.5, 7, 23, "#fff"], ["4 L", 140, 9, 0, "#fff"]]) + words(19, [["3.25%", 110.5, 8, 22, "#fff"]]),
    lidSvg: id => cap(id, 31, 4, 28, 13, "#d8322b", 14),
  },
  "Worcestershire Bottle": {
    body: flask(40, 124, 6.5, 17, 30, 68), top: 32, bottom: 122, shine: "6,66 L8.5,64 L8.5,71 L6,71 Z",
    extras: band(40, 74, 38, "#f6d911"),
    print: () => words(20, [["no name", 83, 8, 27, "#1b1b1b"], ["Worcestershire", 94, 7.2, 34, "#2c7a3d"], ["sauce", 102, 7.2, 16, "#2c7a3d"]]),
    lidSvg: id => cap(id, 12, 3, 16, 15, "#1d1d1f", 8),
  },
  // Only Goodness: a stack of rings up the neck.
  "Cider Vinegar Bottle": {
    body: "M15,18 L31,18 L31,22 L36,50 C37,57 44.5,58 44.5,67 L44.5,104 Q44.5,111 38,111 L8,111 Q1.5,111 1.5,104 L1.5,67 C1.5,58 9,57 10,50 L15,22 Z",
    top: 24, bottom: 110, shine: "6,64 L8.5,63 L8.5,70 L6,70 Z",
    extras: `<path class="jar-edge" style="stroke-width:.7;opacity:.7" d="${[27, 32, 37, 42, 47].map(y => `M${15 - (y - 22) * .18},${y} Q23,${y + 2.5} ${31 + (y - 22) * .18},${y}`).join(" ")}"/>${band(46, 71, 32, "#fbfaf5")}${band(46, 71, 13, "#2f8f45")}${band(46, 99, 4, "#c9302c")}<circle cx="5.5" cy="92" r="4" fill="#c9302c"/><circle cx="40.5" cy="92" r="4" fill="#c9302c"/>`,
    print: () => words(23, [["ONLY GOODNESS", 79.5, 5.6, 36, "#fff"], ["apple cider", 90.5, 6, 25, "#c9302c"], ["vinegar", 97, 6, 18, "#c9302c"]]),
    lidSvg: id => cap(id, 13, 3, 20, 15, "#f1f2f3", 11),
  },
  "Red Wine Vinegar Bottle": {
    body: flask(42, 156, 7, 20, 36, 60, 4), top: 38, bottom: 154, shine: "6,62 L8.5,60 L8.5,80 L6,80 Z",
    extras: band(42, 88, 46, "#efe7cf") + band(42, 88, 2, "#b08d3c") + band(42, 132, 2, "#b08d3c"),
    print: () => words(21, [["FILIPPO", 99, 6.8, 26, "#2c4a2b"], ["BERIO", 106.5, 7.6, 26, "#2c4a2b"], ["Red Wine", 117, 6.6, 27, "#7a1420"], ["Vinegar", 124, 6.6, 22, "#7a1420"], ["500 ml", 130.5, 4.4, 0, "#444"]]),
    lidSvg: id => cap(id, 12.5, 3, 17, 18, "#c9a63c", 9),
  },
  // Great Value: a ribbed grip at the waist.
  "Peanut Oil Bottle": {
    body: "M21,17 L37,17 L37,24 C38,34 56.5,36 56.5,50 C56.5,60 51,62 51,70 C51,78 56.5,80 56.5,88 L56.5,142 Q56.5,149 50,149 L8,149 Q1.5,149 1.5,142 L1.5,88 C1.5,80 7,78 7,70 C7,62 1.5,60 1.5,50 C1.5,36 20,34 21,24 Z",
    top: 28, bottom: 148, shine: "7,48 L9.5,46 L9.5,56 L7,56 Z",
    extras: `<path class="jar-edge" style="stroke-width:.9;opacity:.6" d="${[16, 24, 34, 42].map(x => `M${x},61 Q${x + 2},70 ${x},79`).join(" ")}"/>${band(58, 93, 44, "#b9531f")}<rect x="6" y="97" width="46" height="13" rx="2" fill="#fbfaf5"/>`,
    print: () => words(29, [["Great Value", 106.5, 8, 40, "#1f4f9e"], ["PEANUT OIL", 121, 8, 42, "#fff"], ["HUILE D'ARACHIDE", 130, 5, 42, "#fbe3cf"]]),
    lidSvg: id => cap(id, 19, 3, 20, 15, "#f0cf2a", 11),
  },
  "Michiu Bottle": {
    body: flask(46, 154, 7, 20, 36, 66), top: 38, bottom: 152, shine: "6,68 L8.5,66 L8.5,80 L6,80 Z",
    extras: `${band(46, 86, 50, "#e2695f")}<rect x="6" y="90" width="34" height="32" rx="3" fill="#f8ead3"/><path d="M11,118 Q8,106 12,95 M12,95 l-2.5,3 M12,95 l2,4 M10.5,102 l-3,2 M10.5,102 l3,2.5 M10,109 l-2.5,2 M10,109 l3,2" stroke="#e09a3c" stroke-width="1.2" fill="none"/>`,
    print: () => words(26, [["米", 105, 14, 0, "#3a3f7a"], ["酒", 119, 14, 0, "#3a3f7a"]]) + words(23, [["MICHIU", 128, 5.6, 22, "#fff"], ["COOKING WINE", 134, 4.6, 32, "#fff"]]),
    lidSvg: id => cap(id, 14, 4, 18, 17, "#c9a63c", 10),
  },
  "Rice Vinegar Bottle": {
    body: flask(52, 148, 8, 19, 32, 62), top: 34, bottom: 146, shine: "7,64 L9.5,62 L9.5,72 L7,72 Z",
    extras: `${band(52, 76, 34, "#fbfaf5")}${band(52, 110, 20, "#86bf3a")}${band(52, 107, 8, "#7a5a33")}<g fill="#b9963f"><rect x="20" y="79" width="12" height="2"/><rect x="20" y="82" width="12" height="2"/><circle cx="26" cy="87" r="2.2"/></g>`,
    print: () => words(26, [["mizkan", 96.5, 10, 34, "#1b1b1b"], ["RICE VINEGAR", 104.5, 6.4, 41, "#5a9a22"], ["NATURAL", 113.3, 5.4, 24, "#fff"], ["710 ml", 126, 5, 0, "#1b1b1b"]]),
    lidSvg: id => cap(id, 15.5, 4, 21, 16, "#c9a63c", 12),
  },
  "Chinkiang Bottle": {
    body: flask(42, 146, 6.5, 17, 34, 66), top: 36, bottom: 144, shine: "6,68 L8.5,66 L8.5,80 L6,80 Z",
    extras: `<path d="M12.8,47 L21,52 L29.2,47 L32,54 L21,62 L10,54 Z" fill="#f2cf1d" stroke="#b3202a" stroke-width=".8"/>${band(42, 86, 46, "#f2cf1d")}<path d="M12,88 H30 L28,97 H14 Z" fill="#b3202a"/>`,
    print: () => words(21, [["恒順", 95.3, 7, 0, "#fbe9a0"], ["镇江香醋", 109, 9, 35, "#b3202a"], ["CHINKIANG", 118, 6.6, 35, "#1b1b1b"], ["VINEGAR", 125, 6.2, 28, "#1b1b1b"], ["550 ml", 130.5, 4, 0, "#444"]]),
    lidSvg: id => cap(id, 13, 3, 16, 15, "#f0cf2a", 8),
  },
  // Cape Herb & Spice: a slim cream tin.
  "Smoked Paprika Tin": {
    body: rr(2, 38, 32, 61, 2), top: 46, bottom: 94, window: [28.2, 46, 3.4, 48], headroom: 31,
    skin: id => `<path d="${rr(2, 38, 32, 61, 2)}" fill="#f3ead6"/><rect x="2" y="96.5" width="32" height="2.5" rx="1" fill="url(#${id}l)"/>
      ${words(15, [["Cape Herb", 47.5, 4.6, 20, "#1b1b1b"], ["SMOKED", 56, 6.2, 22, "#1b1b1b"], ["PAPRIKA", 62.5, 6.2, 23, "#1b1b1b"], ["75 g", 93.5, 4.4, 0, "#1b1b1b"]])}
      <path d="M7,76 C8,69 14,66 20,67 C24,68 25,72 22,75 C18,79 11,80 7,76 Z" fill="#b8202a"/><path d="M21,67.5 q2,-3 4.5,-2.5" stroke="#5c8a3a" stroke-width="1.3" fill="none"/><path d="M5,86 Q15,73 25,86 Z" fill="#9c1f1c"/>`,
    lidSvg: id => cap(id, 1.5, 33, 33, 6.5, "#b8202a", 14),
  },
  "Vegenaise Jar": {
    body: flask(46, 100, 18, 41, 44, 52, 8), top: 44, bottom: 98, shine: "0,0", headroom: 28,
    extras: `${band(46, 55, 30, "#f6efcf")}<path d="M1.5,55 H44.5 V60 Q34,56 23,60 Q12,64 1.5,59 Z" fill="#8fbf3a"/><path d="M1.5,55 H18 Q10,62 1.5,61 Z" fill="#ee9a2e"/>${band(46, 82.5, 2.5, "#c9302c")}<rect x="5" y="61" width="36" height="7" rx="1.5" fill="#23304f"/>`,
    print: () => words(23, [["Earth Island", 66.3, 5.4, 30, "#fff"], ["VEGENAISE", 77, 7.4, 38, "#1b1b1b"], ["355 ml", 81.5, 3.8, 0, "#444"]]),
    lidSvg: id => cap(id, 3.5, 30, 39, 12, "#e0562a", 22),
  },
  "Furikake Jar": {
    body: "M3.5,42 L30.5,42 L29,95 Q28.8,99 25,99 L9,99 Q5.2,99 5,95 Z", top: 44, bottom: 98, shine: "0,0", headroom: 33,
    extras: `<path d="M3.9,54 H30.1 L29.3,84 H4.7 Z" fill="#f4e7b4"/><path d="M3.9,54 H30.1 L29.7,68 Q17,72 4.3,68 Z" fill="#1f9a8f"/><path d="M8,82 q4,-5 9,-4 q6,-1 9,4 Z" fill="#8a4a2a"/><path d="M10,81 l2,-1.5 M16,79.5 l2,1 M21,81 l2,-1" stroke="#2e3a24" stroke-width="1"/>`,
    print: () => words(17, [["瀬戸の香", 61, 5.8, 21, "#1b1b1b"], ["FURIKAKE", 67, 5, 21, "#fff"], ["RICE SEASONING", 75.5, 3.6, 21, "#1b1b1b"]]),
    lidSvg: id => `<rect x="1.5" y="35" width="31" height="7.5" rx="2" fill="url(#${id}w)" stroke="#9aa2aa" stroke-width=".5" opacity=".92"/><line class="jar-seal" x1="3" y1="39.5" x2="31" y2="39.5"/>`,
  },
  // Morton & Bassett: clear glass printed in white, so the spice shows through.
  "Star Anise Jar": {
    body: flask(32, 100, 12.5, 43, 46, 50, 5), top: 46, bottom: 98, shineX: 4, headroom: 32,
    extras: `<circle cx="16" cy="69" r="8.5" fill="rgba(20,14,10,.45)" stroke="#fff" stroke-width=".8"/>`,
    print: () => words(16, [["M&amp;B", 70.5, 6, 0, "#fff"], ["SPICES", 74.5, 3, 9, "#fff"], ["MORTON &amp; BASSETT", 88, 3.8, 25, "#fff"]]),
    lidSvg: id => `<rect x="1.8" y="34" width="28.4" height="9.5" rx="1.8" fill="#9c2636"/><rect x="1.8" y="34" width="28.4" height="9.5" rx="1.8" fill="url(#${id}s)" stroke="#5c101c" stroke-width=".5"/>`,
  },
  "Tajin Bottle": {
    body: "M12,19 L26,19 L26,25 C26,30 35,30 36,37 C36.8,43 34,44 34,49 L34,72 C34,77 36.5,80 36.5,86 L36.5,101 Q36.5,107 31,107 L7,107 Q1.5,107 1.5,101 L1.5,86 C1.5,80 4,77 4,72 L4,49 C4,44 1.2,43 2,37 C3,30 12,30 12,25 Z",
    top: 29, bottom: 106, shineX: 6, 
    extras: `<path d="M4,48 H34 V75 H4 Z" fill="#c9282d"/><path d="M4,48 H34 V54 L4,64 Z" fill="#2f9a45"/><path d="M8,90 h22 M8,94 h22 M8,98 h22" stroke="rgba(255,255,255,.28)" stroke-width="1"/>`,
    print: () => words(19, [["Tajín", 65, 11, 25, "#fff"], ["CLÁSICO", 72, 4.8, 17, "#fbe9a0"]]),
    lidSvg: id => cap(id, 10, 4, 18, 15.5, "#43b02a", 9),
  },
  // The Aji-no-moto panda: a round face under a red shaker top.
  "Ajinomoto Panda": {
    body: "M4.5,60 L25.5,60 L25.5,67 C25.5,69.5 24.5,70.5 25.5,72 C30.5,77 30.5,91 23.5,97 Q21.5,99 18.5,99 L11.5,99 Q8.5,99 6.5,97 C-.5,91 -.5,77 4.5,72 C5.5,70.5 4.5,69.5 4.5,67 Z",
    top: 62, bottom: 98, shine: "0,0", headroom: 44,
    extras: `<g fill="#d8262e"><ellipse cx="8.7" cy="82.5" rx="4.4" ry="3.1" transform="rotate(-32 8.7 82.5)"/><ellipse cx="21.3" cy="82.5" rx="4.4" ry="3.1" transform="rotate(32 21.3 82.5)"/><ellipse cx="15" cy="89" rx="1.7" ry="1"/></g><g fill="#fff"><circle cx="10" cy="83" r=".8"/><circle cx="20" cy="83" r=".8"/></g><path d="M10.5,90.5 Q15,94 19.5,90.5" stroke="#d8262e" stroke-width=".8" fill="none"/>`,
    print: () => words(15, [["AJI-NO-MOTO", 67, 4.2, 19, "#ff6a6e"]]),
    lidSvg: id => `<rect x="4" y="46" width="22" height="14.5" rx="1.8" fill="#d8262e"/><rect x="11" y="48.5" width="13" height="4" rx=".8" fill="#9c1620"/><rect x="4" y="46" width="22" height="14.5" rx="1.8" fill="url(#${id}s)" stroke="#8a1018" stroke-width=".5"/>`,
  },
  "Ground Cloves Jar": {
    body: rr(2, 65, 28, 34, 4), top: 67, bottom: 98, shine: "0,0", headroom: 54,
    extras: `<rect x="2" y="70.5" width="28" height="22.5" fill="#d93a30"/><path d="M12.5,77.5 V74 L16,71.5 L19.5,74 V77.5 Z" fill="#1b1b1b"/><g fill="#6b3f22"><path d="M23,91.5 l3,-6 1.5,.8 -3,6 Z"/><circle cx="27" cy="84.8" r="1.6"/></g>`,
    print: () => words(16, [["CLUB", 76.6, 2.8, 6, "#fff"], ["Ground", 83.5, 5.4, 16, "#fff"]]) + words(13, [["Cloves", 89.5, 5.4, 16, "#fff"]]),
    lidSvg: id => `<rect x="1" y="56" width="30" height="10" rx="2.5" fill="#d3222f"/><line x1="1.5" y1="61.5" x2="30.5" y2="61.5" stroke="#8a1018" stroke-width=".6"/><rect x="1" y="56" width="30" height="10" rx="2.5" fill="url(#${id}s)" stroke="#8a1018" stroke-width=".5"/>`,
  },
  "Umami Jar": {
    body: flask(30, 100, 11.5, 43, 46, 52, 4), top: 47, bottom: 98, shine: "0,0", headroom: 32,
    extras: `${band(30, 56, 34, "#e9e1ca")}<path d="M1.5,58 H28.5 M1.5,88 H28.5" stroke="#2b3550" stroke-width=".6"/>`,
    print: () => words(15, [["TRADER JOE'S", 62.5, 3.4, 18, "#8a6242"], ["MUSHROOM", 68.8, 5.2, 23, "#8a6242"], ["&amp; COMPANY", 74.3, 4.8, 22, "#8a6242"], ["UMAMI", 82, 7, 22, "#6b4526"], ["60 g", 86.8, 3.4, 0, "#8a6242"]]),
    lidSvg: id => `<rect x="1.8" y="34" width="26.4" height="9.5" rx="1.8" fill="#b8917a"/><rect x="1.8" y="34" width="26.4" height="9.5" rx="1.8" fill="url(#${id}s)" stroke="#6b4a38" stroke-width=".5"/>`,
  },
  "Montreal Chicken Jar": {
    body: "M5,31 L31,31 L31,34 C31,37 34,38 34,42 L33,46 L33,78 C33,83 34.5,86 34.5,90 L34.5,94 Q34.5,99 30,99 L6,99 Q1.5,99 1.5,94 L1.5,90 C1.5,86 3,83 3,78 L3,46 L2,42 C2,38 5,37 5,34 Z",
    top: 36, bottom: 98, shine: "0,0", headroom: 15,
    extras: `<rect x="3" y="46" width="30" height="34" fill="#1d1a1a"/><path d="M12.5,54.5 V50 L18,46.8 L23.5,50 V54.5 Z" fill="#c9282d"/><path d="M3,64 L33,60 V67 H3 Z" fill="#c8742c"/><rect x="3" y="67" width="30" height="13" fill="#1f7a43"/>`,
    print: () => words(18, [["CLUB", 53.3, 3.4, 8, "#fff"], ["LA GRILLE", 62.5, 6.6, 27, "#fff"], ["MONTREAL", 73, 5, 24, "#fff"], ["CHICKEN", 78.3, 5, 21, "#fff"]]),
    lidSvg: id => cap(id, 3, 17, 30, 14.5, "#1d1d1f", 15),
  },
  // Three little bottles in a pink box, a row of iced cookies on the front.
  "Food Colour Box": {
    body: "M2,48 L9,42 L56,42 L56,93 L49,99 L2,99 Z", top: 53, bottom: 94, window: [43, 53, 3.6, 41], shine: "0,0", headroom: 38,
    skin: () => `<path d="M2,48 L9,42 L56,42 L56,93 L49,99 L2,99 Z" fill="#f3cfc0"/><path class="pack-dark" style="opacity:.6" d="M49,48 L56,42 V93 L49,99 Z"/><path class="pack-light" d="M2,48 L9,42 L56,42 L49,48 Z"/><path class="pack-fold" d="M2,48 H49 V99"/>
      <path d="M17,58 V53 L22.5,49.8 L28,53 V58 Z" fill="#c9282d"/>${words(22.5, [["CLUB", 56.5, 3.4, 8, "#fff"], ["Food Colour", 66, 7, 34, "#1b1b1b"], ["COLORANT ALIMENTAIRE", 71.5, 3.6, 35, "#1b1b1b"], ["3 × 15 ml", 96, 3.8, 0, "#1b1b1b"]])}
      <g stroke="#b9793f" stroke-width="1">${["#d8262e", "#ee7d2a", "#f0c92a", "#5aa03c", "#3a86c8"].map((c, i) => `<circle cx="${8 + i * 7.3}" cy="83" r="5" fill="${c}"/>`).join("")}</g>`,
    lidSvg: () => "",
  },
  "Yogurt Tub": {
    body: "M3,20 L77,20 L71.5,94 Q71,99 66,99 L14,99 Q9,99 8.5,94 Z", top: 30, bottom: 93, window: [64, 30, 4, 63], headroom: 9,
    skin: () => `<path class="pack-white" d="M3,20 L77,20 L71.5,94 Q71,99 66,99 L14,99 Q9,99 8.5,94 Z"/><rect x="20" y="29" width="30" height="9" fill="#1b1b1d"/><path d="M14,50 Q9,62 17,74 M56,50 Q61,62 53,74" stroke="#2f8f45" stroke-width="2.2" stroke-dasharray="3 1.3" fill="none"/>
      ${words(35, [["KIRKLAND", 35.8, 6.4, 26, "#fff"], ["organic", 46, 5, 0, "#333"], ["GREEK", 55, 9, 28, "#1f7a43"], ["YOGURT", 63.5, 9, 34, "#1f7a43"], ["YOGOURT GREC", 71.5, 5.6, 32, "#1f7a43"], ["1.36 kg", 88, 5.4, 0, "#333"]])}`,
    lidSvg: id => `<rect x="1" y="11" width="78" height="9.5" rx="2.5" fill="url(#${id}w)" stroke="#9aa2aa" stroke-width=".5"/><line class="jar-seal" x1="3" y1="17" x2="77" y2="17"/>`,
  },
  // Better Than Bouillon: the paste shows above and below the label.
  "Bouillon Jar": {
    body: flask(58, 100, 25, 44, 47, 52, 8), top: 47, bottom: 98, shine: "0,0", headroom: 31,
    extras: `${band(58, 56, 32, "#1d1a16")}${band(58, 56, 2.5, "#d9b441")}${band(58, 85.5, 2.5, "#d9b441")}<ellipse cx="29" cy="79.5" rx="20" ry="5.5" fill="#f2e6c0"/><g><ellipse cx="20" cy="79" rx="5" ry="2.6" fill="#c9302c"/><ellipse cx="29" cy="80.5" rx="5" ry="2.6" fill="#e0a526"/><ellipse cx="38" cy="79" rx="5" ry="2.6" fill="#4a8a3a"/></g>`,
    print: () => words(29, [["BETTER THAN", 65.5, 6.6, 42, "#f6e7b0"], ["BOUILLON", 73, 7.8, 44, "#f6e7b0"]]),
    lidSvg: id => cap(id, 2.5, 33, 53, 11.5, "#c9a63c", 30),
  },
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
  // Le Creuset mill, ~20 cm: knob, ball top, waisted body with rings, blue fading to navy.
  "Blueberry Mill": {
    body: "M10.5,37 L25.5,37 C25.5,50 25.2,58 29,68 C31.5,75 30,82 28.5,87 L33,99 L34,116 Q34,119 31,119 L5,119 Q2,119 2,116 L3,99 L7.5,87 C6,82 4.5,75 7,68 C10.8,58 10.5,50 10.5,37 Z",
    top: 42, bottom: 92, window: [16, 42, 4, 50], labelY: [96, 120], labelW: 28,
    skin: id => `<path d="M10.5,37 L25.5,37 C25.5,50 25.2,58 29,68 C31.5,75 30,82 28.5,87 L33,99 L34,116 Q34,119 31,119 L5,119 Q2,119 2,116 L3,99 L7.5,87 C6,82 4.5,75 7,68 C10.8,58 10.5,50 10.5,37 Z" fill="url(#${id}u)"/>
      <g fill="url(#${id}u)" stroke="#101d38" stroke-width=".5"><rect x="6.4" y="86.5" width="23.2" height="4.6" rx="2.3"/><rect x="5.2" y="91" width="25.6" height="4.6" rx="2.3"/><rect x="4" y="95.5" width="28" height="4.6" rx="2.3"/></g>`,
    lidSvg: id => `<path d="M15.6,3 L20.4,3 L19.4,6 L19.4,9 L16.6,9 L16.6,6 Z" fill="#c9ced4" stroke="#6f7882" stroke-width=".5"/>
      <path d="M18,8 C27.5,8 31.5,14 31.5,19 C31.5,24 27,28 24.5,29.4 L11.5,29.4 C9,28 4.5,24 4.5,19 C4.5,14 8.5,8 18,8 Z" fill="#4f7fb5" stroke="#1d3a66" stroke-width=".5"/>
      <g fill="#426fa6" stroke="#1d3a66" stroke-width=".5"><rect x="7.6" y="28.8" width="20.8" height="4.4" rx="2.2"/><rect x="6.6" y="33" width="22.8" height="4.6" rx="2.3"/></g>
      <ellipse cx="12" cy="15.5" rx="2.6" ry="4" fill="#fff" opacity=".3"/>`,
  },
  "Mini Mason Jar": {
    body: "M8,49 L34,49 L34,52.5 C34,55 39,56.5 39,61 L39,93.5 Q39,99 33.5,99 L8.5,99 Q3,99 3,93.5 L3,61 C3,56.5 8,55 8,52.5 Z",
    lid: { x: 7, y: 41.5, w: 28, h: 8, rx: 1.5 }, ridges: "h", top: 54, bottom: 98, headroom: 41, threads: [50.5, 52.3],
  },
  // The jam jar: faceted shoulders and a red and white gingham lid.
  "Bonne Maman Jar": {
    body: "M7,50 L39,50 L39,53 L43,59 L43,91 L40.5,96.5 Q39.5,99 36.5,99 L9.5,99 Q6.5,99 5.5,96.5 L3,91 L3,59 L7,53 Z",
    top: 54, bottom: 98, headroom: 39,
    lidSvg: id => `<rect x="5" y="40" width="36" height="10.5" rx="1.8" fill="#fbf7f2"/><g fill="#c0202e">${Array.from({ length: 9 }, (_, i) => `<rect x="${5 + i * 4}" y="40" width="2" height="10.5" opacity=".55"/>`).join("")}${[40.8, 44.4, 48].map(y => `<rect x="5" y="${y}" width="36" height="1.8" opacity=".55"/>`).join("")}</g>
      <rect x="5" y="40" width="36" height="10.5" rx="1.8" fill="url(#${id}s)" stroke="#8a1420" stroke-width=".5"/>`,
    extras: `<path class="jar-edge" style="stroke-width:.6;opacity:.6" d="M11,58 V95 M35,58 V95"/>`,
  },
  "OXO POP Medium": oxoPop(118),
  "OXO POP Tall": oxoPop(156),
  // Glazed stoneware, ~19 cm with its steel pourer.
  "Brugdhaj Bottle": {
    body: "M6,31 Q5,27 8,26 L30,26 Q33,27 32,31 L31.5,34 C35,37 36.5,41 36.5,46 L36.5,105 Q36.5,113 30,113 L8,113 Q1.5,113 1.5,105 L1.5,46 C1.5,41 3,37 6.5,34 Z",
    top: 46, bottom: 107, window: [30, 46, 3.6, 61],
    skin: id => `<path d="M6.5,34 L31.5,34 C35,37 36.5,41 36.5,46 L36.5,105 Q36.5,113 30,113 L8,113 Q1.5,113 1.5,105 L1.5,46 C1.5,41 3,37 6.5,34 Z" fill="#c9b79f"/><rect x="5" y="25.5" width="28" height="7" rx="3.5" fill="#cdbca5" stroke="#94826a" stroke-width=".5"/>
      <rect x="6" y="48" width="3" height="52" rx="1.5" fill="#fff" opacity=".28"/>`,
    lidSvg: id => `<rect x="9" y="23.4" width="20" height="2.8" rx="1.2" fill="url(#${id}l)" stroke="#5c646d" stroke-width=".4"/><path d="M17.6,23.5 L17.6,4 L21.4,4 L21.4,23.5 Z" fill="url(#${id}l)" stroke="#5c646d" stroke-width=".4"/><path d="M22,2.4 L16,2.4 L14,4 L13.5,8 L16.8,8 L17.6,5 L22,4.6 Z" fill="#59616a"/>`,
  },
  "OXO Squeeze Bottle": {
    body: "M5,35 L33,35 Q36.5,36 36.5,41 L36.5,116 Q36.5,121 31.5,121 L6.5,121 Q1.5,121 1.5,116 L1.5,41 Q1.5,36 5,35 Z",
    top: 39, bottom: 120, shineX: 5, tint: "milk",
    lidSvg: id => `<g fill="url(#${id}w)" stroke="#9aa2aa" stroke-width=".5"><path d="M27,24 C33,20 33,9 27,6.5 L20,5.5" fill="none" stroke="#d6dade" stroke-width="2.2"/><path d="M15.4,24.5 L17.4,8 L21,8 L23,24.5 Z"/><path d="M16.4,8.6 L14,2 L22.4,6.4 L21.6,9 Z"/><rect x="5" y="23.5" width="28" height="11.8" rx="2"/></g>
      <g class="jar-ridges">${[9, 13, 17, 21, 25, 29].map(x => `<line x1="${x}" y1="26" x2="${x}" y2="33"/>`).join("")}</g>`,
  },
  // Fleischmann's corn starch: square yellow tub with a grip, blue screw lid.
  "Corn Starch Tub": {
    body: "M8,15 L66,15 Q72,15 72,21 L72,30 Q72,33 69,35 L69,90 Q73,92 73,96 L73,105 Q73,111 67,111 L7,111 Q1,111 1,105 L1,96 Q1,92 5,90 L5,35 Q2,33 2,30 L2,21 Q2,15 8,15 Z",
    top: 36, bottom: 104, window: [62.5, 36, 4.4, 68],
    skin: () => `<path d="M8,15 L66,15 Q72,15 72,21 L72,30 Q72,33 69,35 L69,90 Q73,92 73,96 L73,105 Q73,111 67,111 L7,111 Q1,111 1,105 L1,96 Q1,92 5,90 L5,35 Q2,33 2,30 L2,21 Q2,15 8,15 Z" fill="#f2c614"/>
      <rect x="9" y="33" width="50" height="62" rx="2.5" fill="#f8efc4"/><rect x="9" y="85" width="50" height="10" rx="2" fill="#1f4f9e"/>${words(34, [["Fleischmann's", 42.5, 7.4, 45, "#1b3f86"], ["CORN STARCH", 52, 6.6, 43, "#2a64b4"], ["FÉCULE DE MAÏS", 59.5, 5.4, 43, "#2a64b4"], ["1 kg", 92.3, 5.6, 0, "#fff"]])}
      <ellipse cx="34" cy="73" rx="19" ry="7.5" fill="#fff" stroke="#d8cfae" stroke-width=".6"/><g fill="#b4523c"><ellipse cx="28" cy="72" rx="5" ry="3"/><ellipse cx="38" cy="73.5" rx="5.5" ry="3"/></g><circle cx="33" cy="69.5" r="2.2" fill="#5c8a3a"/>`,
    lidSvg: id => cap(id, 6, 2, 62, 13, "#25408f", 24),
  },
  // Crown Lily White: clear flat flask, blue neck and label.
  "Corn Syrup Bottle": {
    body: "M17,17 L33,17 L33,32 C33,40 48,42 48,53 L48,106 Q48,113 41,113 L9,113 Q2,113 2,106 L2,53 C2,42 17,40 17,32 Z",
    top: 34, bottom: 112, shine: "5,54 L7.5,54 L7.5,60 L5,60 Z",
    extras: `<path d="M3,62 H47 V104 H3 Z" fill="#1f3f95"/><path d="M3,88 H47 V104 H3 Z" fill="#f1d27c"/><path d="M18.5,70.5 L17,65.5 L21,68 L25,64 L29,68 L33,65.5 L31.5,70.5 Z" fill="#e3b341"/>`,
    print: () => words(25, [["CROWN", 80, 9.5, 38, "#fff"], ["CORN SYRUP", 86, 4.8, 32, "#dbe5ff"], ["500 ml", 98, 5, 0, "#1f3f95"]]),
    lidSvg: id => `<rect x="17.2" y="16" width="15.6" height="14" fill="#1f3f95"/>` + cap(id, 15.5, 3, 19, 13.5, "#23449f", 9),
  },
  "Coconut Oil Tub": {
    body: "M12,22 L72,22 L72,27 C78,29 82,32 82,39 L82,95 Q82,105 72,105 L12,105 Q2,105 2,95 L2,39 C2,32 6,29 12,27 Z",
    top: 30, bottom: 104, shineX: 6, tint: "milk",
    extras: `<path d="M3,46 H73 V88 H3 Z" fill="#fbfaf5"/><rect x="20" y="49" width="37" height="8" fill="#1b1b1d"/><path d="M52,88 C56,80 64,76 73,77 V88 Z" fill="#4c8a46"/><circle cx="17" cy="81" r="6.5" fill="#6b4526"/><circle cx="18" cy="80.3" r="4.6" fill="#fffdf6"/>`,
    print: () => words(38.5, [["KIRKLAND", 55.3, 6.4, 32, "#fff"], ["Coconut Oil", 66.5, 9, 46, "#e8701a"], ["Huile de coco", 74.5, 7, 44, "#e8701a"], ["2.48 L", 84, 4.8, 0, "#444"]]),
    lidSvg: id => cap(id, 9, 3, 66, 18, "#ee6d1a", 30),
  },
  // Kirkland olive oil: 2 L green bottle, pinched in the middle.
  "Olive Oil Bottle": {
    body: "M26,20 L42,20 L42,28 C44,38 63,44 65,60 L65,78 C65,84 61,86 61,92 C61,100 66,112 66,124 L66,162 Q66,171 57,171 L11,171 Q2,171 2,162 L2,124 C2,112 7,100 7,92 C7,86 3,84 3,78 L3,60 C5,44 24,38 26,28 Z",
    top: 32, bottom: 170, tint: "green", shine: "8,62 L11,62 L11,77 L8,77 Z",
    extras: `<path d="M10,92 H58 L61,146 H7 Z" fill="#17362a"/><path d="M12.5,95 H55.5 L58,143 H10 Z" fill="#e2cf9a"/><rect x="18" y="97.5" width="32" height="8" fill="#1b1b1d"/><path d="M22,124 C30,120 38,114 46,109" stroke="#55602c" stroke-width="1" fill="none"/><g fill="#6d7a35"><ellipse cx="28" cy="118" rx="4" ry="1.5" transform="rotate(-50 28 118)"/><ellipse cx="35" cy="113" rx="4" ry="1.5" transform="rotate(-55 35 113)"/><ellipse cx="33" cy="122" rx="4" ry="1.5" transform="rotate(10 33 122)"/><ellipse cx="42" cy="116" rx="4" ry="1.5" transform="rotate(8 42 116)"/></g><circle cx="38" cy="120" r="2" fill="#2e2a1c"/>`,
    print: () => words(34, [["KIRKLAND", 103.7, 6.2, 28, "#fff"], ["OLIVE OIL", 133, 7.4, 38, "#17362a"], ["HUILE D'OLIVE · 2 L", 140, 4.4, 38, "#17362a"]]),
    lidSvg: id => cap(id, 23.5, 3, 21, 17.5, "#2f8f45", 10),
  },
  // Kirkland canola spray: white can, black band and cap.
  "Cooking Spray Can": {
    body: "M4,44 C5,36 8,33 11,32 L27,32 C30,33 33,36 34,44 L36.5,48 L36.5,133 Q36.5,137 32.5,137 L5.5,137 Q1.5,137 1.5,133 L1.5,48 Z",
    top: 50, bottom: 130, window: [30.5, 50, 3.6, 80],
    skin: () => `<path d="M11,32 L27,32 C31,34 36.5,40 36.5,49 L36.5,133 Q36.5,137 32.5,137 L5.5,137 Q1.5,137 1.5,133 L1.5,49 C1.5,40 7,34 11,32 Z" fill="#eceef0"/><rect x="1.5" y="49" width="35" height="52" fill="#1d1d1f"/><circle cx="16" cy="107" r="10" fill="#7d9a3c" stroke="#eceef0" stroke-width="1.5"/><path d="M8,106 Q16,98 24,106 M9,111 Q16,103 23,111" stroke="#d86a2b" stroke-width="2" fill="none"/>
      ${words(16, [["KIRKLAND", 58, 5.8, 25, "#fff"], ["CANOLA OIL", 70, 5, 25, "#f0e3c0"], ["COOKING", 78, 6.4, 25, "#fff"], ["SPRAY", 86, 6.8, 22, "#fff"], ["482 g", 126, 4.8, 0, "#333"]])}`,
    lidSvg: id => `<path d="M5,33 L5,12 Q5,3 15,3 L23,3 Q33,3 33,12 L33,33 Z" fill="#19191b"/><path d="M5,33 L5,12 Q5,3 15,3 L23,3 Q33,3 33,12 L33,33 Z" fill="url(#${id}s)" stroke="#000" stroke-width=".5"/><rect x="9" y="9" width="3" height="20" rx="1.5" fill="#fff" opacity=".28"/>`,
  },
  // Kikkoman jug: red cap, see-through plastic with a handle.
  "Soy Sauce Jug": {
    body: "M12,20 L34,20 L36,26 L66,34 Q72,36 72,42 L73,78 Q82,82 82,92 L82,143 Q82,151 74,151 L10,151 Q2,151 2,143 L4,60 C4,46 10,38 11,28 Z M46,42 C43,54 46,72 54,76 L62,76 Q64,76 64,73 L63,48 Q63,45 60,44.5 Z",
    top: 34, bottom: 150, rule: "evenodd", shine: "9,62 L12,62 L11,88 L8.5,88 Z", tint: "milk",
    extras: `<path d="M12,80 Q13,70 22,70 L37,70 Q42,70 44,76 L50,88 Q52,91 56,91 L70,91 Q75,91 75,96 L75,142 L8,142 Z" fill="#14161f"/><path d="M19,72 L26,72 L31,88 L24,88 Z" fill="#c9202c"/><ellipse cx="41" cy="119" rx="28" ry="18" fill="#f3e2a2" stroke="#3a8fb0" stroke-width="2"/>`,
    print: () => words(41, [["KIKKOMAN", 116, 7.4, 38, "#14161f"], ["Soy Sauce", 125.5, 8.4, 40, "#14161f"], ["1.89 L", 132.5, 4.8, 0, "#14161f"]]),
    lidSvg: id => cap(id, 10, 3, 26, 17, "#cf1f2c", 12),
  },
  // Suraj rice flour: yellow ends, a see-through middle.
  "Rice Flour Bag": {
    body: "M6,8 L68,8 L69,16 C73,34 74,80 72,103 Q72,111 64,111 L10,111 Q2,111 2,103 C0,80 1,34 5,16 Z",
    top: 42, bottom: 88, window: [2.5, 42, 69, 46],
    skin: () => `<path d="M6,8 L68,8 L69,16 C73,34 74,80 72,103 Q72,111 64,111 L10,111 Q2,111 2,103 C0,80 1,34 5,16 Z" fill="#f4bd1a"/><path d="M5,13 H69 L70.5,25 H3.5 Z" fill="#c8261f"/>${words(37, [["SURAJ", 22, 8.4, 30, "#f8d23c"], ["RICE FLOUR", 33, 6.6, 40, "#2b2468"], ["FARINE DE RIZ", 39.5, 5.4, 40, "#2b2468"], ["RICE FLOUR · 800 g", 101, 6, 48, "#2b2468"]])}`,
    lidSvg: () => `<path d="M6,8 L68,8 L68.5,3 L5.5,3 Z" fill="#f8d257" stroke="#a87f0c" stroke-width=".5"/><path class="pack-fold" d="M6,5.5 H68"/>`,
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
    lidSvg: id => `<rect x="3.4" y="20" width="43.2" height="14" rx="2" fill="#f0d02c" stroke="#a88a10" stroke-width=".5"/>
      <g class="pack-ribs">${Array.from({ length: 20 }, (_, i) => `<path d="M${(5.6 + i * 2.04).toFixed(1)},22.6 V32.6"/>`).join("")}</g>
      <rect x="3.4" y="20" width="43.2" height="14" rx="2" fill="url(#${id}s)"/>`,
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
      <path class="pack-fold" d="M6,24 H56 M7,17.5 H55 M12,28 C10,34 11,38 9,46 M8,84 C11,88 10,92 13,96"/><rect class="pack-panel" x="11" y="44" width="33" height="32" rx="3"/>`,
    lidSvg: () => `<path class="pack-crimp" d="M7,14 L8.5,11 L10.7,14 L13,11 L15.2,14 L17.4,11 L19.6,14 L21.8,11 L24,14 L26.2,11 L28.4,14 L30.6,11 L32.8,14 L35,11 L37.2,14 L39.4,11 L41.6,14 L43.8,11 L46,14 L48.2,11 L50.4,14 L52.7,11 L55,14 Z"/>`,
  },
  "Box": {
    body: "M2,14 L10,6 L60,6 L60,103 L52,111 L2,111 Z", top: 24, bottom: 105, window: [44.5, 24, 4.6, 81], shine: "0,0",
    skin: () => `<path class="pack-c" d="M2,14 L10,6 L60,6 L60,103 L52,111 L2,111 Z"/><path class="pack-dark" d="M52,14 L60,6 L60,103 L52,111 Z"/><path class="pack-light" d="M2,14 L10,6 L60,6 L52,14 Z"/>
      <path class="pack-fold" d="M2,14 H52 V111 M22,14 L30,6"/><rect class="pack-panel" x="7" y="38" width="33" height="38" rx="2"/>`,
    lidSvg: () => "",
  },
  "Can": {
    body: rr(2, 36, 42, 63, 2.5), top: 43, bottom: 92, window: [37.4, 43, 4, 49], headroom: 32,
    skin: id => `<path d="${rr(2, 36, 42, 63, 2.5)}" fill="url(#${id}l)"/><rect class="pack-c" x="2.6" y="41" width="40.8" height="53"/><rect class="pack-panel" x="7" y="53" width="26" height="26" rx="13"/>`,
    lidSvg: id => `<rect class="jar-lid" x="1" y="34" width="44" height="3.6" rx="1.6" fill="url(#${id}l)"/><rect class="jar-lid" x="1" y="96.4" width="44" height="3.2" rx="1.6" fill="url(#${id}l)"/>`,
  },
  "Bottle": {
    body: "M15,16 L27,16 L27,27 C27,36 40,38 40,50 L40,116 Q40,123 33,123 L9,123 Q2,123 2,116 L2,50 C2,38 15,36 15,27 Z",
    top: 56, bottom: 116, window: [33.2, 56, 4, 60], shine: "0,0",
    skin: () => `<path class="pack-white" d="M15,16 L27,16 L27,27 C27,36 40,38 40,50 L40,116 Q40,123 33,123 L9,123 Q2,123 2,116 L2,50 C2,38 15,36 15,27 Z"/>
      <rect class="pack-c" x="2" y="53" width="38" height="58"/><rect class="pack-panel" x="6" y="66" width="23.5" height="30" rx="2"/>`,
    lidSvg: id => `<rect class="pack-c" x="13" y="4" width="16" height="13" rx="1.6"/><rect x="13" y="4" width="16" height="13" rx="1.6" fill="url(#${id}s)"/>`,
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
  const asPhoto = photo && img, wrap = (J.pack || J.hide) && !J.see && !asPhoto;      // draw the outside, with a level strip
  const peek = wrap && packs == null, [wx, wy, ww, wh] = S.window || [];
  const packColor = J.pack && img ? jarColorCached(img) : null;
  const rule = S.rule ? ` fill-rule="${S.rule}"` : "";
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
      <clipPath id="${id}c"><path${S.rule ? ` clip-rule="${S.rule}"` : ""} d="${wrap ? `M${wx},${wy} h${ww} v${wh} h${-ww} Z` : S.body}"/></clipPath>
      ${`<linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-opacity=".28"/><stop offset=".25" stop-opacity="0"/><stop offset=".7" stop-opacity=".03"/><stop offset="1" stop-opacity=".34"/></linearGradient>`}
      <linearGradient id="${id}u" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4f7fb5"/><stop offset=".45" stop-color="#2f5690"/><stop offset="1" stop-color="#14213f"/></linearGradient>
      <linearGradient id="${id}l" x1="0" x2="1"><stop offset="0" stop-color="#eef1f4"/><stop offset=".45" stop-color="#b9c0c8"/><stop offset=".75" stop-color="#8d96a0"/><stop offset="1" stop-color="#d7dbe0"/></linearGradient>
      <linearGradient id="${id}w" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eceef0"/><stop offset="1" stop-color="#cfd3d8"/></linearGradient>
      <linearGradient id="${id}t" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4cc3bb"/><stop offset=".6" stop-color="#25a29b"/><stop offset="1" stop-color="#17797a"/></linearGradient>
      <linearGradient id="${id}b" x1="0" x2="1"><stop offset="0" stop-color="#c9bfb1"/><stop offset=".35" stop-color="#f3efe8"/><stop offset=".7" stop-color="#e2dbd0"/><stop offset="1" stop-color="#bcb2a4"/></linearGradient>
      <linearGradient id="${id}r" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c8344a"/><stop offset=".6" stop-color="#a8223a"/><stop offset="1" stop-color="#7f1528"/></linearGradient>
      <linearGradient id="${id}n" x1="0" x2="1"><stop offset="0" stop-color="#1f5a41"/><stop offset=".35" stop-color="#4f9a78"/><stop offset=".7" stop-color="#2d7355"/><stop offset="1" stop-color="#174632"/></linearGradient>
      <pattern id="${id}g" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx=".8" cy=".8" r=".35"/><circle cx="2.3" cy="2.1" r=".3"/></pattern>
      ${level > 0 && look.bits && !(photo && img) ? bitsPattern(`${id}m`, look, k) : ""}
    </defs>
    ${wrap ? `${S.skin(id)}<path d="${S.body}" fill="url(#${id}s)"/>` : `<path class="jar-glass"${rule} d="${S.body}"/>`}
    ${peek ? `<rect class="pack-window" x="${wx}" y="${wy}" width="${ww}" height="${wh}"/>` : ""}
    ${wrap && !peek ? "" : asPhoto ? `<g clip-path="url(#${id}c)">${photoFill(img, J.w, S, fillY, level)}</g>` : level > 0 ? `<g clip-path="url(#${id}c)">
      <rect class="jar-c" x="0" y="${fillY}" width="${J.w}" height="${H - fillY}"/>
      ${look.solid ? `<rect class="jar-gaps" x="0" y="${fillY}" width="${J.w}" height="${H - fillY}"/>` : ""}
      ${look.wet || look.firm ? "" : `<rect class="jar-grain" x="0" y="${fillY}" width="${J.w}" height="${H - fillY}" fill="url(#${id}${look.bits ? "m" : "g"})"/>`}
      ${look.solid ? looseRow(look, k, J.w, fillY) : look.firm ? scooped(J.w, fillY) : `<rect class="jar-surface" x="0" y="${fillY}" width="${J.w}" height="1.2"/>`}</g>`
      : `<g class="jar-left" clip-path="url(#${id}c)">${leftovers(look, few, J.w, S.bottom)}</g>`}
    ${peek ? `<rect class="pack-frame" x="${wx}" y="${wy}" width="${ww}" height="${wh}"/>` : ""}
    ${S.tint ? `<path class="jar-tint"${rule} d="${S.body}"/>` : ""}
    ${(S.threads || []).map(y => `<line class="jar-thread" x1="${L.x + 1.5}" y1="${y}" x2="${L.x + L.w - 1.5}" y2="${y}"/>`).join("")}
    ${wrap || J.pack && !S.shine && S.shineX == null ? "" : `<path class="jar-shine" d="M${shineFor(kind)}"/>`}
    <path class="jar-edge" d="${S.body}"/>
    ${S.extras || ""}${S.print ? S.print() : ""}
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
  "":     { name: "Powder", group: "Powders & liquids", tile: 14, grid: 5, reach: 1.8, draw: () => `<path d="M-1.3,-.3 L-.2,-1.1 L1.2,-.5 L1,.8 L-.6,1.1 Z"/>` },
  flakes: { name: "Flakes & herbs", group: "Herbs & spices", tile: 20, grid: 5, reach: 3.2, draw: () => `<path d="M-2.9,-.5 L-.6,-1.7 L2.8,-.6 L1.9,1 L-1.4,1.5 Z"/>` },
  seeds:  { name: "Seeds", group: "Grains, beans & seeds", tile: 18, grid: 5, reach: 2.4, draw: () => `<ellipse rx="2.2" ry="1.6"/><ellipse class="bit-light" cx="-.6" cy="-.5" rx=".7" ry=".4"/>` },
  cloves: { name: "Cloves", group: "Herbs & spices", tile: 24, grid: 4, reach: 5, draw: () => `<path d="M-.7,4.6 L-1.1,-1.4 L-2.4,-3 L-.9,-2.6 L0,-3 L.9,-2.6 L2.4,-3 L1.1,-1.4 L.7,4.6 Z"/><circle cx="0" cy="-3.4" r="1.4"/>` },
  leaves: { name: "Leaves", group: "Herbs & spices", tile: 30, grid: 3, reach: 8.5, draw: () => `<path d="M-8,0 C-4.5,-3.9 3.5,-3.9 8,0 C3.5,3.9 -4.5,3.9 -8,0 Z"/><path class="bit-line" d="M-8,0 L6.5,0 M-3.5,0 L-1.5,-2 M-3.5,0 L-1.5,2 M.8,0 L2.8,-1.8 M.8,0 L2.8,1.8"/>` },
  stars:  { name: "Star anise", group: "Herbs & spices", tile: 30, grid: 3, reach: 6.6, draw: () => PETAL + `<circle class="bit-dark" r=".9"/>` },
  sticks: { name: "Sticks", group: "Herbs & spices", tile: 30, grid: 4, reach: 13, turn: 16, draw: () => `<rect x="-2.4" y="-12" width="4.8" height="24" rx="1.6"/><path class="bit-line" d="M-.4,-11 L-.4,11 M.9,-11 L.9,11"/>` },
  liquid: { name: "Liquid", group: "Powders & liquids", tile: 14, grid: 5, reach: 3.4, turn: 1, draw: () => `<path d="M0,-3.4 C1,-1.6 2.3,-.4 2.3,1.1 A2.3,2.3 0 0 1 -2.3,1.1 C-2.3,-.4 -1,-1.6 0,-3.4 Z"/><ellipse class="bit-light" cx="-.8" cy="1.1" rx=".5" ry=".9"/>` },
  solid: { name: "Solid oil & butter", group: "Powders & liquids", tile: 14, grid: 5, reach: 4, turn: 1, draw: () => `<path d="M-4,2.6 C-4,.4 -3,-.6 -1.4,-.8 C-1.6,-2.4 .4,-3.2 1.4,-2 C2.8,-2 3,-.8 2.6,-.4 C3.8,0 4,1.4 4,2.6 Z"/>` },
  sugar: { name: "Sugar & salt", group: "Powders & liquids", tile: 9, grid: 6, reach: 1, draw: () => `<path d="M-.7,-.6 L.6,-.7 L.75,.6 L-.6,.7 Z"/><path class="bit-light" d="M-.7,-.6 L.6,-.7 L-.6,.7 Z"/>` },
  crumbs: { name: "Crumbs", group: "Powders & liquids", tile: 18, grid: 5, reach: 2.8, draw: () => `<path d="M-2.5,.2 L-1.5,-1.6 L-.2,-1.1 L1,-2 L2.3,-.7 L1.8,.7 L2.2,1.7 L.3,1.4 L-1,2 Z"/>` },
  rice:   { name: "Rice & grains", group: "Grains, beans & seeds", tile: 18, grid: 6, reach: 2.7, draw: () => `<ellipse rx="2.6" ry=".95"/><path class="bit-light" d="M-1.6,-.25 Q0,-.75 1.6,-.25 Q0,-.35 -1.6,-.25 Z"/>` },
  barley: { name: "Barley", group: "Grains, beans & seeds", tile: 20, grid: 6, reach: 2, draw: () => `<ellipse rx="1.9" ry="1.35"/><path class="bit-line" d="M-1.4,.1 Q0,.5 1.4,.1"/>` },
  quinoa: { name: "Quinoa", group: "Grains, beans & seeds", tile: 15, grid: 7, reach: 1.3, draw: () => `<ellipse rx="1.05" ry="1"/><path class="bit-line" d="M.1,-.6 A.6,.6 0 1 1 -.5,.3"/>` },
  oats:   { name: "Oats", group: "Grains, beans & seeds", tile: 24, grid: 5, reach: 3.3, draw: () => `<path d="M-3,0 C-2.6,-1.9 1.8,-2.3 3.1,-.3 C3,1.7 -1.8,2.3 -3,0 Z"/><path class="bit-line" d="M-2,0 Q0,-.5 2.2,-.1"/>` },
  lentils: { name: "Lentils", group: "Grains, beans & seeds", tile: 18, grid: 6, reach: 1.9, draw: () => `<ellipse rx="1.8" ry="1.5"/><path class="bit-light" d="M-1.1,-.5 A1.3,1 0 0 1 .7,-.9 A1.8,1.4 0 0 0 -1.1,-.5 Z"/>` },
  beans:  { name: "Beans", group: "Grains, beans & seeds", tile: 26, grid: 5, reach: 3.9, draw: () => `<path d="M-3.7,.2 C-3.8,-2.2 -1.4,-2.5 0,-1.3 C1.4,-2.5 3.8,-2.2 3.7,.2 C3.5,2.7 -3.5,2.7 -3.7,.2 Z"/><ellipse class="bit-light" cx="-1.9" cy="-.6" rx="1" ry=".5"/><ellipse class="bit-light" cx="0" cy="-.7" rx=".7" ry=".3"/>` },
  kernels: { name: "Popcorn kernels", group: "Grains, beans & seeds", tile: 20, grid: 5, reach: 2.6, draw: () => `<path d="M0,-2.5 C.9,-2.3 2.3,.1 2,1.4 C1.6,2.6 -1.6,2.6 -2,1.4 C-2.3,.1 -.9,-2.3 0,-2.5 Z"/><path class="bit-light" d="M-.5,-2.2 L.5,-2.2 L.8,-1.2 L-.8,-1.2 Z"/>` },
  rings:  { name: "Cereal rings", group: "Grains, beans & seeds", tile: 30, grid: 4, reach: 4, draw: () => `<path fill-rule="evenodd" d="M-3.8,0 A3.8,3.8 0 1 0 3.8,0 A3.8,3.8 0 1 0 -3.8,0 Z M-1.3,0 A1.3,1.3 0 1 1 1.3,0 A1.3,1.3 0 1 1 -1.3,0 Z"/><path class="bit-light" d="M-2.9,-1 A3,3 0 0 1 0,-3 A3.5,3.5 0 0 0 -2.9,-1 Z"/>` },
  walnuts: { name: "Walnuts", group: "Nuts, fruit & sweets", tile: 34, grid: 4, reach: 5.3, draw: () => `<path d="M0,-4 C1.5,-5.3 4,-4.6 4,-2.7 C5.5,-1.7 5.3,.8 4,1.5 C4.2,3.7 1.7,4.9 0,3.6 C-1.7,4.9 -4.2,3.7 -4,1.5 C-5.3,.8 -5.5,-1.7 -4,-2.7 C-4,-4.6 -1.5,-5.3 0,-4 Z"/><path class="bit-line" d="M0,-4 V3.6 M-3.6,-2.3 Q-2,-2.8 -1.3,-1.3 M3.6,-2.3 Q2,-2.8 1.3,-1.3 M-3.8,1.3 Q-2.2,.4 -1.2,1.8 M3.8,1.3 Q2.2,.4 1.2,1.8"/>` },
  peanuts: { name: "Peanuts", group: "Nuts, fruit & sweets", tile: 26, grid: 5, reach: 3.2, draw: () => `<ellipse rx="3" ry="1.9"/><path class="bit-line" d="M-2.9,0 Q0,.7 2.9,0"/><ellipse class="bit-light" cx="-.9" cy="-.9" rx="1.2" ry=".4"/>` },
  cashews: { name: "Cashews", group: "Nuts, fruit & sweets", tile: 32, grid: 4, reach: 5, draw: () => `<path d="M-4.3,1.7 C-4.9,-2 -2,-3.7 .6,-3.4 C3.7,-3.1 5,-.8 4.5,1.7 C4.2,3.3 2,3.2 2,1.6 C2,.2 1,-.5 0,-.5 C-1.2,-.5 -1.8,.4 -1.8,1.7 C-1.8,3.4 -4,3.5 -4.3,1.7 Z"/><path class="bit-light" d="M-3.3,-.8 Q-1.8,-2.9 1.4,-2.5 Q-1.3,-2.2 -3.3,-.8 Z"/>` },
  slivers: { name: "Slivered nuts", group: "Nuts, fruit & sweets", tile: 24, grid: 5, reach: 4.2, draw: () => `<path d="M-4,-.3 L-2.9,-.9 L3.5,-.8 L4,0 L3.3,.7 L-3.4,.8 Z"/><path class="bit-line" d="M-3,.5 L3.3,.4"/>` },
  raisins: { name: "Dried fruit", group: "Nuts, fruit & sweets", tile: 24, grid: 5, reach: 3.2, draw: () => `<path d="M-3,.3 C-3,-1.7 -1.3,-2.1 0,-1.9 C1.9,-2.3 3.2,-1 3,.5 C2.8,2 1,2.1 -.3,1.9 C-1.7,2.2 -3,1.6 -3,.3 Z"/><path class="bit-line" d="M-2,-.3 Q-.9,.3 -.5,-.9 M-.8,1.1 Q.3,.1 1.3,.9 M.8,-.9 Q1.6,-.2 2.3,-.3"/>` },
  chips:  { name: "Chocolate chips", group: "Nuts, fruit & sweets", tile: 26, grid: 5, reach: 3, draw: () => `<path d="M0,-2.9 C.5,-1.5 2.8,-.4 2.8,1 C2.8,2.5 -2.8,2.5 -2.8,1 C-2.8,-.4 -.5,-1.5 0,-2.9 Z"/><ellipse class="bit-light" cx="-.9" cy=".3" rx=".5" ry=".8"/>` },
  shreds: { name: "Shreds", group: "Nuts, fruit & sweets", tile: 22, grid: 5, reach: 4.4, draw: () => `<path d="M-4.2,.6 Q-1,-1.5 4.2,-.3 L4,.5 Q-.8,-.5 -3.9,1.4 Z"/>` },
  onions: { name: "Crispy onions", group: "Nuts, fruit & sweets", tile: 30, grid: 4, reach: 4.8, draw: () => `<path d="M-4.5,1.8 C-4.5,-2.2 -.9,-4 1.7,-2.7 C4.3,-1.4 4.3,1.7 2.7,2.9 L1.8,1.7 C2.7,.6 2.4,-.9 1,-1.5 C-.8,-2.2 -2.9,-.8 -2.9,1.9 Z"/><path class="bit-line" d="M-3.7,1.6 C-3.5,-1.5 -.8,-3 1.3,-2.1"/>` },
};
const SMOOTH = new Set([FORMS.liquid, FORMS.solid]);       // no pieces, in the first colour only
const FILL = "var(--jar-fill, #c8935a)";      // the first colour, which may still be on its way from the photo

// color: "" or "#a,#b…". ``bits``: pieces to scatter; ``solid``: pieces with gaps between, not powder.
function contentsLook(color, form) {
  const F = FORMS[form] || FORMS[""], colors = [FILL, ...(color || "").split(",").slice(1)];
  if (SMOOTH.has(F)) return { F, colors, wet: F === FORMS.liquid, firm: F === FORMS.solid };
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
// The top of something set: dug into by a spoon, not level.
const scooped = (w, y) => `<path class="bit" style="fill:${FILL};stroke:none" d="M0,${y + 1} V${y - 2.2} C${w * .2},${y - 3.2} ${w * .28},${y + .5} ${w * .45},${y - .6} C${w * .6},${y - 1.6} ${w * .7},${y - 3.6} ${w},${y - 1.6} V${y + 1} Z"/>
  <path class="firm-line" d="M0,${y - 2.2} C${w * .2},${y - 3.2} ${w * .28},${y + .5} ${w * .45},${y - .6} C${w * .6},${y - 1.6} ${w * .7},${y - 3.6} ${w},${y - 1.6} M${w * .15},${y + 7} q${w * .2},3 ${w * .38},-.6 M${w * .55},${y + 15} q${w * .14},2 ${w * .28},-.6"/>`;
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
  const S = JAR_SHAPES[kind], w = JARS[kind].w, [sTop, sBottom] = S.labelY || [S.top, S.bottom], span = sBottom - sTop, LH = 1.0, PAD = 2;
  const front = S.window && S.window[0] > w / 2 && S.window[0] + 1;           // packaging: stay clear of the level strip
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
  const { fs, side, lines, em } = best, cx = (front || w) / 2 + (front ? .5 : 0), cy = (sTop + sBottom) / 2;
  const bw = em * fs + 2 * PAD, bh = lines.length * LH * fs + PAD;
  return `<g class="jar-label" transform="translate(${cx} ${cy}) rotate(${side ? -90 : -1.5})">
    <rect x="${-bw / 2}" y="${-bh / 2}" width="${bw}" height="${bh}" rx="1.5"/>
    ${lines.map((l, i) => `<text x="0" y="${(i - (lines.length - 1) / 2) * LH * fs + fs * .32}" font-size="${fs}">${esc(l)}</text>`).join("")}</g>`;
}

// ── how items look in a kitchen area ────────────────────────────────────────
// Always in their container, filled to the level with the contents' colour or,
// with Photos on, the ingredient's photo. Labels adds the names; Meters swaps
// the shelves for tiles with the name and level. All remembered per device.

// Store packaging with a ``label`` has that name printed on it, so it needs no
// handwritten one unless it has been reused for something else.
const squash = s => s.toLowerCase().replace(/[^a-z]/g, "");
const namePrinted = (ing, kind) => !!(JARS[kind].pack && JARS[kind].label)
  && [ing.name, ing.label_name || ""].some(n => squash(n).includes(squash(JARS[kind].label)));

// {cls, html} for one item. ``shelf``: it stands on a shelf, the only place
// name labels are drawn (tiles have the name underneath). Items without a
// preset container keep their photo.
function stockVisual(ing, st, { shelf = false } = {}) {
  if (!JARS[st.container]) return { cls: "", html: pic(ing) };
  const labels = shelf && UI.jarLabels && !namePrinted(ing, st.container);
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
// Groups on top, and the containers of the open one below: the chosen container's to start with.
function containerPicker(value, inputAttrs, look = {}) {
  const other = !!value && !JARS[value], open = JARS[value]?.group || "";
  const btn = k => `<button type="button" class="cbtn ${k === value ? "sel" : ""}" data-cpick="${k}" title="${k}${JARS[k].size ? ` (${JARS[k].size})` : ""}">
      <span class="cicon">${jarSvg(k, { level: 7, scale: 0.4, ...look })}</span><span>${JARS[k].label || k.replace(" Jar", "")}<small>${JARS[k].note || JARS[k].size}</small></span></button>`;
  const kinds = Object.keys(JARS);
  return `<div class="cpick">
    <div class="cgroups">${Object.entries(JAR_GROUPS).map(([g, [name, icon]]) => `<button type="button" class="cgroup ${g === open ? "on" : ""}" data-cgroup="${g}" aria-expanded="${g === open}">
      <span class="cicon">${jarSvg(icon, { level: 7, scale: 0.4, color: "#c8935a" })}</span><span>${name}</span></button>`).join("")}
      <button type="button" class="cgroup cbtn ${other ? "sel" : ""}" data-cpick=""><span class="cicon cother-ic">✎</span><span>Other</span></button></div>
    ${Object.keys(JAR_GROUPS).map(g => `<div class="citems" data-citems="${g}" ${g === open ? "" : "hidden"}>${kinds.filter(k => JARS[k].group === g).map(btn).join("")}</div>`).join("")}
    <input class="cother" ${inputAttrs} value="${esc(other ? value : "")}" placeholder="Type a container, e.g. Basket" ${other ? "" : "hidden"}>
  </div>`;
}
document.addEventListener("click", e => {
  const g = e.target.closest("[data-cgroup]");
  if (!g) return;
  const box = g.closest(".cpick"), was = g.classList.contains("on");
  $$("[data-cgroup]", box).forEach(b => { const on = b === g && !was; b.classList.toggle("on", on); b.setAttribute("aria-expanded", on); });
  $$("[data-citems]", box).forEach(d => { d.hidden = was || d.dataset.citems !== g.dataset.cgroup; });
});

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

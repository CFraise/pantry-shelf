"use strict";
// ── Scaling recipe lines, and converting between US and metric ──────────────
// amountText("250g plain flour", {scale: 2, units: "us"}) → {text: "4 cups plain
// flour", was: "500 g"}. Weights and cups only convert into each other for things
// whose density is known (flour, sugar, butter…); other weights become ounces and
// pounds, and other cups millilitres. amountParts does the work, and gives Manual
// the choices for each unit's dropdown.

const FRACS = { "½": 1 / 2, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 1 / 4, "¾": 3 / 4, "⅛": 1 / 8, "⅜": 3 / 8, "⅝": 5 / 8, "⅞": 7 / 8, "⅕": .2, "⅖": .4, "⅗": .6, "⅘": .8, "⅙": 1 / 6, "⅚": 5 / 6 };
const FR = "[" + Object.keys(FRACS).join("") + "]";
const NUM = `(?:\\d+\\s+\\d+\\s?[/⁄]\\s?\\d+|\\d+\\s?[/⁄]\\s?\\d+|\\d+\\s?${FR}|\\d{1,3}(?:,\\d{3})+|\\d+(?:[.,]\\d+)?|${FR})`;
// id: [pattern, dimension, system, size in ml / g / cm, label, plural]. Spoons and cups use
// the round kitchen sizes (5, 15 and 240 ml) that measuring sets and recipe books do.
const UNIT = Object.fromEntries(Object.entries({
  tbsp: ["tablespoons?|tbsps?\\.?|tbs\\.?", "vol", "us", 15, "tbsp"], tsp: ["teaspoons?|tsps?\\.?", "vol", "us", 5, "tsp"],
  cup: ["cups?", "vol", "us", 240, "cup", "cups"], half: ["", "vol", "us", 120, "½ cup"], third: ["", "vol", "us", 80, "⅓ cup"], quarter: ["", "vol", "us", 60, "¼ cup"],   // scoops, Manual only
  floz: ["fl\\.?\\s?oz\\.?|fluid ounces?", "vol", "us", 30, "fl oz"],
  pint: ["pints?", "vol", "us", 475, "pint", "pints"], quart: ["quarts?", "vol", "us", 950, "quart", "quarts"], gallon: ["gallons?", "vol", "us", 3800, "gallon", "gallons"],
  oz: ["ounces?|oz\\.?", "wt", "us", 28.35, "oz"], lb: ["pounds?|lbs?\\.?", "wt", "us", 453.6, "lb"],
  stick: ["sticks?(?=\\s+(?:of\\s+)?(?:\\w+\\s+){0,2}(?:butter|margarine))", "wt", "us", 113.4, "stick", "sticks"],
  kg: ["kilograms?|kilos?|kgs?", "wt", "metric", 1000, "kg"], g: ["grams?|grammes?|gr|g", "wt", "metric", 1, "g"],
  ml: ["millilit(?:re|er)s?|mls?", "vol", "metric", 1, "ml"], cl: ["centilit(?:re|er)s?|cl", "vol", "metric", 10, "cl"],
  dl: ["decilit(?:re|er)s?|dl", "vol", "metric", 100, "dl"], l: ["lit(?:re|er)s?|l", "vol", "metric", 1000, "L"],
  cm: ["centimet(?:re|er)s?|cms?", "len", "metric", 1, "cm"], mm: ["millimet(?:re|er)s?|mm", "len", "metric", .1, "mm"],
  inch: ["inch(?:es)?|in\\.|”|\"", "len", "us", 2.54, "inch"],
  other: ["minutes?|mins?|hours?|hrs?|seconds?|secs?|days?|weeks?|%|°|º|degrees?", "other", "", 0, ""],
  c: ["", "temp", "metric", 1, "°C"], f: ["", "temp", "us", 1, "°F"],
}).map(([id, [re, dim, sys, size, label, plural]]) => [id, { id, re, dim, sys, size, label, plural }]));
const WRITTEN = Object.values(UNIT).filter(u => u.re);
const UNIT_RE = WRITTEN.map(u => `(?:${u.re})`).join("|");
const UNIT_TESTS = WRITTEN.map(u => [new RegExp(`^(?:${u.re.replace(/\(\?=.*$/, "")})$`, "i"), u]);
const unitOf = w => (w && UNIT_TESTS.find(([re]) => re.test(w.trim()))?.[1]) || null;
// The unit a cook would reach for, for an amount in ml or g (or cm, or degrees).
const bestUnit = (v, dim, sys) => (dim === "temp" ? (sys === "us" ? "f" : "c") : dim === "len" ? (sys === "us" ? "inch" : "cm")
  : sys === "metric" ? (dim === "wt" ? (v >= 1000 ? "kg" : "g") : v >= 1000 ? "l" : "ml")
    : dim === "wt" ? (v < 440 ? "oz" : "lb") : v < 14.4 ? "tsp" : v < 56 ? "tbsp" : "cup");
const AMOUNT = new RegExp(`(?<![\\w.,/⁄])(${NUM})(?:\\s*(-|–|—|\\bto\\b|\\bor\\b)\\s*(${NUM}))?(?:(\\s*-?\\s*)(${UNIT_RE})(?![a-z]))?(?![\\d])`, "gi");

function parseNum(s) {
  s = s.trim().replace("⁄", "/");
  if (/^\d{1,3}(,\d{3})+$/.test(s)) return +s.replace(/,/g, "");
  let m = s.match(/^(?:(\d+)\s+)?(\d+)\s?\/\s?(\d+)$/);
  if (m) return +(m[1] || 0) + m[2] / m[3];
  m = s.match(new RegExp(`^(\\d+)?\\s?(${FR})$`));
  if (m) return +(m[1] || 0) + FRACS[m[2]];
  return +s.replace(",", ".");
}

// Grams in one US cup. First match wins; null = weigh it, don't measure it in cups.
const CUP_GRAMS = [
  [/tortilla|noodle|chestnut|wrapper|rice paper|bread flour mix|cheese slices|\bolives\b|stock cube|bouillon cube|chocolate bar/, null],
  [/vinegar|\bwine\b|buttermilk|(?:coconut|almond|oat|soy|rice|condensed|evaporated)\s+milk|coconut cream|\bmilk\b(?! choc| powder)/, 240, "liquid"],
  [/peanut butter|almond butter|tahini|nutella/, 256], [/cream cheese|mascarpone/, 230], [/almond flour|ground almonds?|almond meal/, 96],
  [/coconut flour/, 112], [/corn\s?flour|corn\s?starch|potato starch|tapioca/, 120], [/whole\s?(?:wheat|meal) flour|rye flour/, 120],
  [/bread flour|strong (?:white )?flour/, 127], [/\bflour\b/, 125],
  [/brown sugar|muscovado|demerara/, 213], [/icing sugar|powdered sugar|confectioner/, 120], [/\bsugar\b/, 200],
  [/cocoa/, 85], [/\bbutter\b(?!\s*(?:beans?|nut|chicken|lettuce))|margarine|shortening|\blard\b|\bghee\b/, 227],
  [/oats|oatmeal/, 90], [/semolina/, 165], [/polenta|corn\s?meal/, 155], [/couscous/, 175], [/quinoa/, 170], [/\brice\b/, 195],
  [/honey|golden syrup|molasses|treacle|corn syrup|glucose/, 335], [/maple syrup|\bsyrup\b|agave/, 315],
  [/sour cream|cr[eè]me fra[iî]che/, 240], [/yog(?:h)?urt/, 245], [/ricotta|cottage cheese/, 250], [/\bcream\b/, 235, "liquid"], [/mayo/, 220],
  [/\boil\b/, 216, "liquid"], [/\b(?:stock|broth|water|juice|coffee|passata|beer)\b|tomato sauce/, 240, "liquid"],
  [/tomato (?:paste|pur[eé]e)/, 260], [/(?:chopped|crushed|diced) tomatoes|pumpkin/, 245],
  [/parmesan|pecorino/, 100], [/panko/, 50], [/breadcrumbs?/, 110], [/(?:grated|shredded) .*|cheddar|mozzarella|gruy[eè]re/, 113],
  [/chocolate|choc chips/, 170], [/raisins|sultanas|currants/, 150], [/cranberries/, 120], [/desiccated|shredded coconut|coconut flakes/, 85],
  [/almonds|peanuts|hazelnuts|macadamias?/, 140], [/walnuts|pecans/, 110], [/cashews|pistachios/, 130],
  [/lentils|split peas/, 195], [/\bpeas\b|sweetcorn/, 140], [/blueberries|strawberries|blackberries/, 150], [/raspberries/, 125],
  [/kosher salt|flak(?:y|ed?) salt/, 240], [/\bsalt\b/, 288], [/baking powder|bicarb|baking soda|cream of tartar/, 225], [/yeast/, 150],
  [/(?:paprika|cumin|cinnamon|turmeric|ground \w+|chil[li]+ powder|curry powder|garlic powder|onion powder|garam masala|cayenne|nutmeg)/, 115],
];
// Fresh produce and cooked beans: depends how it's cut and packed, so shown as "about".
const ROUGH = [
  [/snow ?peas?|sugar ?snap|snap peas?|mange ?tout|saya-?\s?endo/, 63], [/(?:green|spring) onions?|scallions?/, 100], [/leeks?\b/, 89], [/onions?\b|shallots?/, 160],
  [/sweet potato/, 133], [/potato/, 150], [/carrots?\b/, 125], [/celery/, 101], [/(?:bell|red|green|yellow|orange) peppers?\b|capsicum/, 149],
  [/mushrooms?\b|shiitake|shimeji/, 75], [/spinach|arugula|rocket\b/, 30], [/\bkale\b|chard/, 40], [/broccoli/, 91], [/cauliflower/, 107], [/bok choy|pak choi/, 70], [/cabbage/, 80],
  [/zucchini|courgettes?/, 124], [/cucumber/, 115], [/(?:cherry|grape) tomato/, 149], [/tomato/, 180], [/green beans?|string beans?|okra/, 100], [/edamame/, 155],
  [/bean ?sprouts?/, 100], [/lettuce|salad greens/, 45], [/eggplant|aubergine/, 82], [/asparagus/, 134], [/butternut|squash|pumpkin/, 130], [/beets?\b|beetroot/, 136], [/radish|daikon/, 116],
  [/\bcorn\b/, 145], [/black beans?|kidney beans?|pinto|cannellini|white beans?|chick ?peas?|garbanzo/, 170], [/\bapples?\b|\bpears?\b/, 125], [/bananas?\b/, 150], [/mango|pineapple/, 165],
  [/grapes?\b/, 150], [/cherries/, 140], [/peach|nectarine|plums?\b/, 154], [/parsley/, 60], [/cilantro|coriander leaves|\bmint\b/, 20], [/basil/, 24], [/ginger\b/, 96], [/garlic/, 136],
];
const NOT_FRESH = /powder|vinegar|syrup|flour|starch|meal|milk|cream|cheese|biscuit|cookie|\bjam\b|wine|cider|\bbutter\b|stock|broth|water|chocolate|sugar(?! ?snap)|\bsalt\b|seeds?\b|flakes|sauce|soup|paste|pur[eé]e|juice|\boil\b|dried|\bdry\b|seasoning|chips|crisps|\bcob\b|\bears?\b|chicken|beef|pork|lamb|turkey|sausage|fish|shrimp|ground ginger|bread|noodle|tortilla/;
// {g, liquid, rough}, null for things not measured in cups, undefined if we've no idea.
function cupGrams(text) {
  const s = text.toLowerCase();
  const fresh = !NOT_FRESH.test(s) && ROUGH.find(([re]) => re.test(s));
  if (fresh && !/(?:chopped|crushed|diced) tomatoes/.test(s)) return { g: fresh[1], liquid: false, rough: true };
  for (const [re, g, liquid] of CUP_GRAMS) if (re.test(s)) return g && { g, liquid: !!liquid };
  return undefined;
}
const BUTTER = 227;                // its grams per cup; sold by weight, so even spoonfuls become grams

// ── formatting ──
const NICE = [[0, ""], [1 / 8, "⅛"], [1 / 4, "¼"], [1 / 3, "⅓"], [1 / 2, "½"], [2 / 3, "⅔"], [3 / 4, "¾"], [1, ""]];
function niceNum(x, steps = NICE) {
  if (x >= 20) return String(Math.round(x));
  let w = Math.floor(x + 1e-9), f = x - w, best = steps[0];
  for (const s of steps) if (Math.abs(s[0] - f) < Math.abs(best[0] - f)) best = s;
  if (best[0] === 1) { w++; best = NICE[0]; }
  if (!w && !best[1]) return "⅛";
  return (w || "") + best[1];
}
const QUARTERS = NICE.filter(([v]) => [0, .25, .5, .75, 1].includes(v)), HALVES = NICE.filter(([v]) => [0, .5, 1].includes(v));

function fmtVol(tsp) {             // teaspoons → "1½ cups", "2 tbsp", "¾ tsp", "1 cup + 2 tbsp"
  if (tsp < .09) return "a pinch";
  if (tsp < .19) return "⅛ tsp";
  if (tsp < 2.88) return `${niceNum(tsp, QUARTERS)} tsp`;
  if (tsp < 11.25) return `${niceNum(tsp / 3, HALVES)} tbsp`;
  const c = tsp / 48, cand = [...NICE.filter(([v]) => v !== 1 / 8)];
  const w = Math.floor(c + 1e-9);
  const near = cand.map(([v]) => w + v).reduce((a, b) => (Math.abs(b - c) < Math.abs(a - c) ? b : a));
  const name = v => `${niceNum(v)} ${v > 1 ? "cups" : "cup"}`;
  if (Math.abs(near - c) * 16 <= Math.max(.6, c * 16 * .04)) return name(near);
  if (c < .5) return `${Math.round(tsp / 3)} tbsp`;
  const base = cand.map(([v]) => w + v).filter(v => v <= c).pop(), rem = Math.round((c - base) * 16);
  return rem ? `${name(base)} + ${rem} tbsp` : name(base);
}
function fmtOz(g) {
  const oz = g / 28.35;
  if (oz < 15.5) return `${niceNum(oz, oz < 4 ? QUARTERS : HALVES)} oz`;
  const n = Math.round(oz), lb = Math.floor(n / 16), r = n % 16;
  return r ? (r === 8 ? `${lb}½ lb` : `${lb} lb ${r} oz`) : `${lb} lb`;
}
function fmtMetric(x, kind) {
  const [big, small] = kind === "wt" ? ["kg", "g"] : ["L", "ml"];
  if (x >= 1000) return `${+(x / 1000).toFixed(2)} ${big}`;
  return `${x >= 100 ? Math.round(x / 5) * 5 : x >= 10 ? Math.round(x) : kind === "vol" ? Math.max(.25, Math.round(x * 4) / 4) : +x.toFixed(1)} ${small}`;
}
const fmtInch = cm => `${niceNum(cm / 2.54, cm > 12 ? HALVES : QUARTERS)} inch`;
const fmtCm = cm => `${cm < 10 ? Math.round(cm * 2) / 2 || .5 : Math.round(cm)} cm`;
// "1 cup"–"1½ cups" → "1–1½ cups"
function range(a, b) {
  if (b == null || a === b) return a;
  const ua = a.replace(/^[\d.,\s½⅓⅔¼¾⅛]+/, ""), ub = b.replace(/^[\d.,\s½⅓⅔¼¾⅛]+/, "");
  return ua.replace(/s$/, "") === ub.replace(/s$/, "") && !/\+|lb \d/.test(a + b) ? `${a.slice(0, a.length - ua.length).trim()}–${b}` : `${a} to ${b}`;
}
const toTemp = (v, to) => {
  if (to === "f") { const f = v * 9 / 5 + 32; return v >= 120 ? Math.round(f / 25) * 25 : Math.round(f / 5) * 5; }
  const c = (v - 32) * 5 / 9;
  return c >= 120 ? Math.round(c / 10) * 10 : Math.round(c);
};

const SCOOPS = ["half", "third", "quarter"];
// An amount in exactly the unit asked for (Manual), however awkward: "0.42 cup".
function numIn(x, u) {
  if (u.sys === "metric") {
    if (u.size >= 1000) return String(+x.toFixed(x < .1 ? 3 : 2));
    if (u.dim === "len") return String(Math.round(x * 2) / 2 || .5);
    return String(x >= 100 ? Math.round(x / 5) * 5 : x >= 10 ? Math.round(x) : u.dim === "vol" ? Math.max(.25, Math.round(x * 4) / 4) : +x.toFixed(1));
  }
  // Counting scoops: "7 × ⅓ cup", not 7⅛.
  if (SCOOPS.includes(u.id)) for (const s of [1, 2]) { const n = Math.round(x * s) / s; if (n && Math.abs(n - x) <= x * .05) return niceNum(n); }
  if (x >= 20) return String(Math.round(x));
  const near = NICE.map(([v]) => Math.floor(x) + v).reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
  return near && Math.abs(near - x) <= x * .05 ? niceNum(near) : String(x < .1 ? +x.toPrecision(1) : +x.toFixed(2));
}

const COUNTED = /^(\s+(?:\w+\s+)?)(clove|can|tin|slice|stick|package|packet|bunch|sprig|egg|onion|carrot|lemon|lime|jar|handful|pinch|stalk|fillet|breast|thigh)(?![a-z])/i;
const LEN = `inch(?:es)?|in\\.|”|"|centimet(?:re|er)s?|cms?|millimet(?:re|er)s?|mm`;
const DIMS = new RegExp(`(?<![\\w.,/⁄])(${NUM})\\s*[x×]\\s*(${NUM})(?:\\s*[x×]\\s*(${NUM}))?\\s*-?\\s*(${LEN})(?![a-z])`, "gi");
const TEMP = /(?<![\w.,])(\d{2,3})(?:\s*(?:°|º)?\s*[CF]?\s*(?:-|–|to)\s*(\d{2,3}))?\s*(?:(?:°|º|-?\s*degrees?)\s*([CF])(?:elsius|ahrenheit)?|([CF]))(?![a-z])/g;
const BARE_TEMP = /(?<![\w.,/])(\d{3})(?:°|º|\s*-?\s*degrees?)(?!\s*[CF]\b)/g;    // "a 350-degree oven"

// Every amount in a line, in order: {at, end, a, b, unit, …}. Pan sizes ("9x13 inch")
// and temperatures are found first so they aren't read as plain numbers.
function findAmounts(line) {
  const out = [], free = m => !out.some(t => m.index < t.end && m.index + m[0].length > t.at);
  const add = (m, o) => { if (free(m)) out.push({ at: m.index, end: m.index + m[0].length, raw: m[0], b: null, ...o }); };
  for (const m of line.matchAll(DIMS)) {
    const v = [m[1], m[2], m[3]].filter(Boolean).map(parseNum);
    if (v[0] >= 5) add(m, { a: v[0], dims: v, unit: unitOf(m[4]) });       // but "2 x 20cm tins" is two tins
  }
  for (const m of line.matchAll(TEMP)) add(m, { a: +m[1], b: m[2] ? +m[2] : null, unit: UNIT[(m[3] || m[4]).toLowerCase()] });
  for (const m of line.matchAll(BARE_TEMP)) if (+m[1] >= 275) add(m, { a: +m[1], unit: UNIT.f });
  for (const m of line.matchAll(AMOUNT)) {
    let a = parseNum(m[1]), b = m[3] ? parseNum(m[3]) : null;
    if (b != null && b < 1 && a >= 1 && Number.isInteger(a) && m[2] === "-") { a += b; b = null; }   // "2-3/4 cups"
    add(m, { a, b, unit: unitOf(m[5]), word: m[5] || "", gap: m[4] || " ", hyphen: /-/.test(m[4] || "") });
  }
  return out.sort((x, y) => x.at - y.at);
}

// "1 cup + 2 tbsp" and "1 lb 2 oz" are one amount each when converting.
function joinCompounds(line, toks) {
  const out = [];
  for (const t of toks) {
    const p = out[out.length - 1], pu = p?.unit, u = t.unit;
    if (pu && u && p.b == null && t.b == null && pu.dim === u.dim && pu.sys === "us" && u.sys === "us" && pu.size > u.size
      && (u.dim === "vol" || u.dim === "wt") && /^\s*(?:\+|plus|and|&)?\s*$/i.test(line.slice(p.end, t.at))) {
      p.a = (p.a * pu.size + t.a * u.size) / pu.size;
      p.end = t.end; p.raw = line.slice(p.at, p.end); p.joined = true;
    } else out.push({ ...t });
  }
  return out;
}

const prevBare = (line, at) => /[\d½¼¾⅓⅔⅛]\s+$/.test(line.slice(0, at));
const measured = u => u && ["vol", "wt", "len", "temp"].includes(u.dim);
const byWeight = u => u.dim === "vol" || u.dim === "wt";

// Break a line into plain strings and, for Manual, {num, unit, options, key} parts.
//   scale   multiply amounts (never the size of one tin, a pan or a temperature)
//   units   "" as written | "us" | "metric"
//   picks   {key: unit} chosen by hand; key = the line's text + where the amount is
//   manual  return a part with its options for each amount that has a unit
//   step    a direction rather than an ingredient
function amountParts(line, { scale = 1, units = "", picks = {}, manual = false, step = false } = {}) {
  let toks = findAmounts(line);
  if (units) toks = joinCompounds(line, toks);
  const parts = [], was = [];
  let pos = 0;
  const text = s => { if (s) typeof parts[parts.length - 1] === "string" ? parts[parts.length - 1] += s : parts.push(s); };

  toks.forEach((t, i) => {
    const prev = toks[i - 1], before = line.slice(prev ? prev.end : 0, t.at), u = t.unit;
    const wt = u && byWeight(u);
    // "2 x 400g tins", "1 (14 oz) can", "a 14-ounce can": the size of one, not the amount.
    t.sold = wt && /^\s*(?:tin|can|jar|carton|bottle|packet|package|bag|block)s?\b/i.test(line.slice(t.end));
    t.pack = wt && (t.hyphen || (prev && !prev.unit && /^\s*[x×]?\s*\(?\s*(?:about|approx\.?|~)?\s*$/i.test(before)));
    const counts = u ? wt && !t.pack : i === 0 || /(?:\+|\/|plus|about|approx\.?|~)\s*$/i.test(before);
    t.k = !step && counts ? scale : 1;
    // Both systems given, "1 cup (240 ml)" or "350°F/180°C": the author's own figure beats ours.
    const n = toks[i + 1], v = n?.unit;
    if (units && measured(u) && measured(v) && u.sys !== v.sys && (u.dim === v.dim || (wt && byWeight(v))) && !t.twin) {
      const gap = line.slice(t.end, n.at), open = /[([]/.test(gap);
      if (/^\s*(?:[([/=,]|or)\s*(?:about|approx\.?|~|or)?\s*$/i.test(gap)) {
        t.twin = n; n.twin = t;
        t.fold = !open || /^\s*[)\]]/.test(line.slice(n.end)) ? (open ? n.end + line.slice(n.end).match(/^\s*[)\]]/)[0].length : n.end) : 0;
      }
    }
  });
  // "180°C/160°C fan (350°F)" already says it both ways.
  const lone = toks.filter(t => t.unit?.dim === "temp" && !t.twin);
  const bothTemps = new Set(lone.map(t => t.unit.sys)).size > 1;

  // An amount in the unit it was written in.
  const natural = t => {
    const u = t.unit, a = t.a * t.k, b = t.b == null ? null : t.b * t.k, both = f => range(f(a), b == null ? null : f(b));
    if (t.k === 1) return t.raw;
    if (u?.sys === "metric" && byWeight(u)) return both(x => fmtMetric(x * u.size, u.dim));
    if (u && ["tsp", "tbsp", "cup"].includes(u.id)) return both(x => fmtVol(x * u.size / 5));
    if (t.joined) return both(x => (u.dim === "wt" ? fmtOz(x * u.size) : fmtVol(x * u.size / 5)));
    let w = t.word;
    if (/^(?:pint|quart|gallon|pound|ounce|stick)s?$/i.test(w) && !t.hyphen) w = w.replace(/s$/i, "") + ((b ?? a) > 1 ? "s" : "");
    return range(niceNum(a), b == null ? null : niceNum(b)) + (w ? `${t.gap || " "}${w}` : "");
  };

  for (let i = 0; i < toks.length; i++) {
    let t = toks[i], end = t.end, folded = null;
    const at = t.at;
    if (t.fold) {                                  // keep whichever of the two is wanted
      const n = toks[++i];
      end = t.fold;
      [t, folded] = t.unit.sys === units ? [t, n] : [n, t];
    }
    text(line.slice(pos, at));
    pos = end;
    const u = t.unit, key = `${line}@${at}`;
    const a = t.a * t.k, b = t.b == null ? null : t.b * t.k, both = f => range(f(a), b == null ? null : f(b));
    let dens = null, options = [];
    if (measured(u)) {
      const after = line.slice(end, toks[i + 1]?.at).split(step ? /[,;.()]|\b(?:and|into|in|with|to|over|onto|on|for|until|plus)\b/ : /[,;(]/)[0];
      if (byWeight(u) && !t.pack && !t.sold) {
        dens = cupGrams(after.trim() || (step ? "" : line));
        // "150g saya-endo (snow peas)": the brackets may say it in words we know
        if (dens === undefined) dens = cupGrams(line.slice(end, toks[i + 1]?.at).match(/^[^,;.(]*\(([^)\d]+)\)/)?.[1] || "");
      }
      options = u.dim === "temp" ? ["c", "f"] : u.dim === "len" ? ["cm", "inch"]
        : u.dim === "vol" ? ["tsp", "tbsp", "cup", ...SCOOPS, "floz", "ml", "l", ...(dens ? ["g", "kg", "oz", "lb"] : [])]
          : ["g", "kg", "oz", "lb", ...(dens ? ["tsp", "tbsp", "cup", ...SCOOPS, "ml"] : [])];
      if (!options.includes(u.id)) options.unshift(u.id);
    }
    // The amount in another dimension's base unit (ml ↔ g), through the density if need be.
    const inBase = (x, dim) => { const v = x * u.size; return dim === u.dim ? v : dim === "wt" ? v / 240 * dens.g : v / dens.g * 240; };
    const pick = options.includes(picks[key]) ? UNIT[picks[key]] : null;
    const other = units && measured(u) && u.sys !== units && !(t.twin && !folded) && !(u.dim === "temp" && !t.twin && bothTemps);

    // Which kind of unit the US / Metric buttons would use here.
    let dim = u?.dim;
    if (other && byWeight(u) && !t.pack && !t.sold && dens) {
      if (units === "us") dim = dens.rough && a * u.size >= 450 ? "wt" : "vol";      // a pound of potatoes is just that
      else if (u.dim === "vol" && !dens.liquid && (a * u.size >= 60 || dens.g === BUTTER)) dim = "wt";   // spoonfuls stay ml
    }
    const inUnit = (x, to) => (u.dim === "temp" ? String(to === u ? x : toTemp(x, to.id)) : numIn(inBase(x, to.dim) / to.size, to));
    const numFor = to => (t.dims ? t.dims.map(x => inUnit(x, to)).join("×") : range(inUnit(a, to), b == null ? null : inUnit(b, to)));

    // Estimates say so, unless the line already does.
    const about = d => (dens?.rough && d !== u.dim && !/(?:about|approx\.?|roughly|around|~)\s*$/i.test(line.slice(0, at)) ? "about " : "");
    let s = null;
    if (measured(u) && (manual || pick)) {
      let to = pick || u;
      if (!pick && other) to = UNIT[bestUnit(inBase(a, dim), dim, units)];
      const num = to === u && t.k === 1 && !t.joined && !t.dims ? range(numIn2(t.a, u), t.b == null ? null : numIn2(t.b, u)) : numFor(to);
      const many = !/^(?:0?\.\d+|[01]|[½⅓⅔¼¾⅛])$/.test(num);
      if (pick && pick !== u) was.push(natural(t));
      else if (to !== u) was.push(natural(t));
      else if (folded) was.push(natural(folded));
      if (manual) text(about(to.dim));
      if (manual) parts.push({ num: SCOOPS.includes(to.id) ? `${num} ×` : num, unit: to.id, options, key, many });
      else s = `${about(to.dim)}${num}${to.dim === "temp" ? "" : SCOOPS.includes(to.id) ? " × " : " "}${unitName(to, many)}`;
    } else if (other) {
      if (u.dim === "temp") s = `${numFor(units === "us" ? UNIT.f : UNIT.c)}${units === "us" ? "°F" : "°C"}`;
      else if (u.dim === "len") {
        const f = x => (units === "us" ? fmtInch : fmtCm)(x * u.size);
        s = t.dims ? t.dims.map((x, j) => (j < t.dims.length - 1 ? f(x).replace(/ \w+$/, "") : f(x))).join("×") : both(f);
      } else if (units === "us") {
        s = dim === "wt" ? both(x => fmtOz(inBase(x, dim)))
          : t.pack || t.sold ? both(x => `${niceNum(inBase(x, dim) / 30, HALVES)} fl oz`) : both(x => fmtVol(inBase(x, dim) / 5));
        if (t.hyphen) s = s.replace(/ (oz|fl oz|lb)$/, "-$1");
      } else {
        s = both(x => fmtMetric(inBase(x, dim), dim));
        if (t.hyphen && prevBare(line, at)) s = `(${s})`;          // "1 14-ounce can" → "1 (395 g) can"
      }
      if (byWeight(u)) s = about(dim) + s;
      was.push(natural(t));
    } else {
      if (t.k !== 1 || folded) s = natural(t);
      if (folded) was.push(natural(folded));
    }

    if (manual && measured(u)) { if (/[a-z]/i.test(line[pos] || "")) text(" "); continue; }
    // "an 8 inch tin" is "a 20 cm tin"
    if (s && measured(u) && typeof parts[parts.length - 1] === "string")
      parts[parts.length - 1] = parts[parts.length - 1].replace(/\b(a)n? $/i, (_, x) => (/^(?:8|11(?!\d)|18(?!\d))/.test(s) ? `${x}n ` : `${x} `));
    text(s ?? line.slice(at, end));
    // "1 can" doubled is "2 cans"
    if (!u && t.k !== 1 && (b ?? a) > 1 && t.a <= 1) {
      const c = line.slice(pos).match(COUNTED);
      if (c) { text(c[1] + c[2] + (/ch$/i.test(c[2]) ? "es" : "s")); pos += c[0].length; }
    }
    // "250g flour" has no space to keep once it's "2 cups"
    if (s && /[a-z]/i.test(line[pos] || "")) text(" ");
  }
  text(line.slice(pos));
  return { parts, was: step ? "" : was.map(w => w.trim()).join(", ") };
}
// As the author wrote it: 227 stays 227, 1.5 is 1½ in cups.
const numIn2 = (x, u) => (u.sys === "metric" || u.dim === "temp" ? String(+x.toFixed(2)) : numIn(x, u));
const unitName = (u, many) => (u.plural && many ? u.plural : u.label);

function amountText(line, opts = {}) {
  const r = amountParts(line, { ...opts, manual: false });
  return { text: r.parts.join(""), was: r.was };
}

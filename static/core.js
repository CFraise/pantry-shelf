"use strict";
// ── Pantry Shelf: shared state, helpers, router, modals, home & search ──────

let S = null;                     // snapshot from /api/snapshot
const IX = { ing: new Map(), loc: new Map(), list: new Map(), recipe: new Map() };
const UI = {                       // view state that survives re-renders
  editKitchen: false, editArea: false, editPantry: false,
  lowSpace: "all", lowLoc: null, recipeCol: 0, recipeSort: "name", recipeRev: false, recipeQ: "",
  allHidden: new Set(), allSort: "category", allDesc: false, allArchived: false,
  shelfSort: (() => { try { return localStorage.getItem("shelfSort") || "az"; } catch (_) { return "az"; } })(),
  jarPhotos: (() => { try { return localStorage.getItem("jarPhotos") === "1"; } catch (_) { return false; } })(),
  jarMeters: (() => { try { return localStorage.getItem("jarMeters") === "1"; } catch (_) { return false; } })(),
  jarLabels: (() => { try { return localStorage.getItem("jarLabels") === "1"; } catch (_) { return false; } })(),
};

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LMAX = 10;

async function api(method, url, body) {
  const opt = { method, headers: {} };
  if (body instanceof FormData) opt.body = body;
  else if (body !== undefined) { opt.body = JSON.stringify(body); opt.headers["Content-Type"] = "application/json"; }
  const r = await fetch(url, opt);
  let data = null;
  try { data = await r.json(); } catch (_) { /* empty body */ }
  // Looking is open to everyone; the first change on a device asks for a login, then carries on.
  if (r.status === 401 && data?.login) {
    if (await logIn()) return api(method, url, body);
    throw new Error("Log in to make changes");
  }
  if (!r.ok || (data && data.error)) throw new Error((data && data.error) || `${r.status} ${r.statusText}`);
  return data;
}

let _login = null;                 // one prompt at a time, however many saves are waiting
function logIn() {
  return _login ||= new Promise(res => {
    const m = openModal(`<h2>🔒 Log in to make changes</h2>
      <p class="muted" style="font-size:.9rem">Use your Koillection username and password, the same as movie-shelf. This device stays logged in.</p>
      <form class="login"><label class="field">Username<input name="username" autocomplete="username" autocapitalize="none" autocorrect="off"></label>
        <label class="field">Password<input name="password" type="password" autocomplete="current-password"></label>
        <p class="login-err" role="alert"></p>
        <div class="actions"><button type="button" class="btn" data-cancel>Cancel</button><button class="btn primary">Log in</button></div></form>`,
      { onClose: () => res(false) });
    const f = $("form", m.el), btn = $(".btn.primary", f);
    $("[data-cancel]", m.el).onclick = () => closeModal(m);
    setTimeout(() => f.elements.username.focus(), 50);
    f.onsubmit = async e => {
      e.preventDefault();
      btn.disabled = true; btn.textContent = "Checking…"; $(".login-err", f).textContent = "";
      try {
        const u = await api("POST", "/api/login", { username: f.elements.username.value, password: f.elements.password.value });
        if (S) S.user = u.user;
        m.onClose = null; closeModal(m); res(true);
      } catch (err) {
        $(".login-err", f).textContent = err.message;
        btn.disabled = false; btn.textContent = "Log in";
      }
    };
  }).finally(() => { _login = null; });
}

// Run an action, toast any error, then reload the snapshot.
async function act(fn, { reload = true, ok } = {}) {
  try {
    const out = await fn();
    if (reload) await refresh();
    if (ok) toast(ok);
    return out;
  } catch (e) {
    toast(e.message, { err: true });
    throw e;
  }
}

// ── snapshot & indices ──────────────────────────────────────────────────────
let lastSnap = "";
// ``onlyIfChanged``: the background poll skips the redraw when nothing changed.
async function refresh(rerender = true, { onlyIfChanged = false } = {}) {
  const r = await fetch("/api/snapshot");
  if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
  const text = await r.text();
  if (onlyIfChanged && text === lastSnap) return;
  lastSnap = text;
  S = JSON.parse(text);
  IX.ing = new Map(S.ingredients.map(i => [i.id, i]));
  IX.loc = new Map(S.locations.map(l => [l.id, l]));
  IX.list = new Map(S.lists.map(l => [l.id, l]));
  IX.recipe = new Map(S.recipes.map(r => [r.id, r]));
  if (rerender) {
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
    for (const m of modalStack) if (m.rerender) m.rerender();
  }
}

const children = (pid, kind) => S.locations.filter(l => l.parent_id === pid && (!kind || l.kind === kind));
const topLocs = (space, kind) => S.locations.filter(l => l.space === space && !l.parent_id && l.kind === kind);

function locPath(id, { space = true } = {}) {
  const parts = [];
  let l = IX.loc.get(id), guard = 0;
  if (!l) return "Not placed yet";
  const sp = l.space;
  while (l && guard++ < 10) { parts.unshift(l.name); l = IX.loc.get(l.parent_id); }
  if (space) parts.unshift(sp === "kitchen" ? "Kitchen" : "Pantry");
  return parts.join(" › ");
}

// All location ids inside (and including) ``id``.
function subtree(id) {
  const out = [id];
  for (const c of S.locations.filter(l => l.parent_id === id)) out.push(...subtree(c.id));
  return out;
}

// [{ing, stock}] placed in exactly ``locId`` (or anywhere under it with deep=true); archived hidden.
function stockAt(locId, { deep = false, archived = false } = {}) {
  const ids = new Set(deep ? subtree(locId) : [locId]);
  const out = [];
  for (const ing of S.ingredients) {
    if (ing.archived && !archived) continue;
    for (const st of ing.stock) if (ids.has(st.location_id)) out.push({ ing, st });
  }
  return sortStock(out);
}

function unplaced(space) {
  const out = [];
  for (const ing of S.ingredients) {
    if (ing.archived) continue;
    for (const st of ing.stock) if (st.space === space && !IX.loc.has(st.location_id)) out.push({ ing, st });
  }
  return sortStock(out);
}

// ── shelf sort (applies to every shelf, bin and area view) ──────────────────
// "Used" = how many times it's been refilled (see store._note_refill). A–Z breaks ties.
const SHELF_SORTS = {
  az: "A–Z", za: "Z–A", used: "Most used", unused: "Least used", full: "Most full", empty: "Least full", color: "Color",
};
const SALT = /^(sea |table |kosher )*salt$/i;
const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
function sortStock(list, how = UI.shelfSort) {
  const key = {
    used: x => -(x.ing.refills || 0), unused: x => x.ing.refills || 0,
    full: x => -x.st.level, empty: x => x.st.level,
    color: x => colorRank(x.ing),
  }[how];
  if (how === "color") { list.forEach(key); awaitColors(list.filter(x => !x.ing.color).map(x => x.ing.image)); }
  list.sort((a, b) => (how === "za" ? byName(b.ing, a.ing)
    : (key ? key(a) - key(b) : 0) || byName(a.ing, b.ing)));
  // Salt and pepper always stand together, whatever the order.
  const at = re => list.findIndex(x => re.test(x.ing.name.trim()));
  const pep = at(/^(ground |black )*pepper(corns)?$/i);
  if (pep >= 0 && at(SALT) >= 0) { const [p] = list.splice(pep, 1); list.splice(at(SALT) + 1, 0, p); }
  return list;
}
function shelfSortControl() {
  return `<label class="sort-pick" title="Sort items on the shelves">⇅ <select data-act-change="shelf-sort">
    ${Object.entries(SHELF_SORTS).map(([k, v]) => `<option value="${k}" ${k === UI.shelfSort ? "selected" : ""}>${v}</option>`).join("")}
  </select></label>`;
}

// ── categories ──────────────────────────────────────────────────────────────
const CATEGORIES = ["Spice", "Herb", "Seasoning blend", "Baking", "Sweetener", "Oil & vinegar",
  "Condiment & sauce", "Grain, rice & pasta", "Beans & legumes", "Canned goods", "Nuts & seeds",
  "Snacks", "Drinks", "Dairy", "Produce", "Frozen"];

// Map an outside category (TheMealDB "Spice", Open Food Facts "Ground cinnamon")
// or a name onto the list above; "" when nothing fits.
const CAT_RULES = [
  [/frozen/, "Frozen"],
  [/seasoning|blend|\brub\b|masala|curry powder|herbes|za'?atar|old bay|five spice|spice mix/, "Seasoning blend"],
  [/\bherbs?\b|basil|oregano|thyme|parsley|rosemary|\bsage\b|\bdill\b|\bmint\b|cilantro|bay lea|tarragon|chives/, "Herb"],
  [/spice|pepper|paprika|cumin|cinnamon|nutmeg|\bclove|turmeric|ginger|chil[ie]|cayenne|cardamom|coriander|\bsalt\b|allspice|\bmace\b|saffron|fenugreek|sumac|anise|fennel seed|mustard seed|garlic powder|onion powder/, "Spice"],
  [/sugar|honey|syrup|sweetener|molasses|agave|stevia/, "Sweetener"],
  [/baking|flour|yeast|cocoa|vanilla|cornstarch|starch|chocolate chip|sprinkles/, "Baking"],
  [/\boils?\b|vinegar/, "Oil & vinegar"],
  [/sauce|condiment|ketchup|mustard|mayo|dressing|salsa|paste|relish|\bsoy\b|hot sauce|chutney/, "Condiment & sauce"],
  [/grain|\brice\b|pasta|noodle|cereal|\boats?\b|quinoa|couscous|bread|spaghetti|macaroni/, "Grain, rice & pasta"],
  [/\bbeans?\b|lentil|legume|chickpea|pulse/, "Beans & legumes"],
  [/canned|tinned|soup|broth|\bstock\b/, "Canned goods"],
  [/\bnuts?\b|seeds?\b|almond|peanut|cashew|walnut|pecan|pistachio|hazelnut/, "Nuts & seeds"],
  [/snack|chips|cracker|cookie|candy|chocolate|biscuit|popcorn|pretzel/, "Snacks"],
  [/drink|beverage|coffee|\btea\b|juice|soda|water/, "Drinks"],
  [/dairy|milk|cheese|butter|yog(h)?urt|cream|\beggs?\b/, "Dairy"],
  [/produce|fruit|vegetable|\bveg\b|fresh/, "Produce"],
];
// Well-known names that outside categories get wrong ("Grain" for flour, "Pulse" for poppy seeds).
const NAME_RULES = [
  [/lemon pepper|(garlic|celery|onion|seasoned|seasoning) salt/, "Seasoning blend"],
  [/\b(poppy|sesame|chia|flax|hemp|sunflower|pumpkin)\b.*\bseeds?\b|^(chia|flax|linseed)$/, "Nuts & seeds"],
  [/\bflour\b|\bcacao\b|\bcocoa\b|baking (powder|soda)|corn ?starch|corn ?meal/, "Baking"],
  [/\boil\b|cooking spray/, "Oil & vinegar"],
  [/^(cheerios|oat(s|meal)|popcorn kernels|(pearl )?barley|panko.*)$/, "Grain, rice & pasta"],
  [/^(raisins|craisins|dried (cranberries|apricots|fruit))$/, "Snacks"],
];
function guessCategory(r) {
  const n = String(r.name || "").toLowerCase().trim();
  for (const [re, c] of NAME_RULES) if (re.test(n)) return c;
  return normCategory(r.category) || normCategory(r.description) || normCategory(r.name);
}
function normCategory(raw) {
  const s = String(raw || "").toLowerCase().trim();
  if (!s) return "";
  const exact = CATEGORIES.find(c => c.toLowerCase() === s || c.toLowerCase() + "s" === s);
  if (exact) return exact;
  for (const [re, c] of CAT_RULES) if (re.test(s)) return c;
  return "";
}

// A dropdown of CATEGORIES plus "Other…". The real value lives in the
// input[name=category] beside it, so forms keep reading that field.
function categoryField(value) {
  const custom = !!value && !CATEGORIES.includes(value);
  return `<label class="field">Category<span class="cat-field">
    <select class="catsel">
      <option value="" ${!value ? "selected" : ""}>None</option>
      ${CATEGORIES.map(c => `<option ${c === value ? "selected" : ""}>${esc(c)}</option>`).join("")}
      <option value="__other" ${custom ? "selected" : ""}>Other…</option>
    </select>
    <input name="category" value="${esc(value)}" placeholder="Type a category" ${custom ? "" : "hidden"}></span></label>`;
}
document.addEventListener("change", e => {
  const sel = e.target.closest(".catsel");
  if (sel) {
    const inp = sel.parentNode.querySelector("[name=category]");
    const other = sel.value === "__other";
    inp.hidden = !other;
    inp.value = other ? "" : sel.value;
    if (other) inp.focus();
    return;
  }
  if (e.target.matches("[data-act-change=shelf-sort]")) {
    UI.shelfSort = e.target.value;
    try { localStorage.setItem("shelfSort", UI.shelfSort); } catch (_) { /* private mode */ }
    render();
  }
});

// ── levels ──────────────────────────────────────────────────────────────────
const lvlClass = l => l <= 1 ? "crit" : l <= 2 ? "low" : "";
const lvlFlag = l => l === 0 ? "EMPTY" : l <= 1 ? "10%" : l <= 2 ? "LOW" : "";
const lvlBar = l => `<div class="lvl ${lvlClass(l)}"><i style="width:${l * 10}%"></i></div>`;
const pctTag = l => `<span class="pct-tag ${lvlClass(l)}">${l === 0 ? "Empty" : l * 10 + "%"}</span>`;
// A spot holding unopened packets shows how many instead of how full.
function packText(st) {
  const J = JARS[st.container], w = J?.pack ? st.container.split(" ").pop().toLowerCase() : "packet";
  return st.packs ? `${st.packs} ${w}${st.packs === 1 ? "" : w === "box" ? "es" : "s"}` : "None left";
}
const stText = st => st.packs == null ? `${st.level * 10}%` : packText(st);
const stTag = st => st.packs == null ? pctTag(st.level) : `<span class="pct-tag ${lvlClass(st.level)}">${packText(st)}</span>`;
const lowestSpot = ing => ing.stock.reduce((a, b) => (!a || b.level < a.level ? b : a), null);
// Best level across an ingredient's spots (what "do we have it" means for recipes).
const bestLevel = ing => ing.stock.length ? Math.max(...ing.stock.map(s => s.level)) : null;

// ── pictures ────────────────────────────────────────────────────────────────
const CAT_EMOJI = [
  [/spice|herb|season|pepper|salt/i, "🧂"], [/oil|vinegar|sauce|condiment|dressing/i, "🫙"],
  [/flour|baking|sugar|grain|rice|pasta|cereal|bread/i, "🌾"], [/fruit|apple|berry/i, "🍎"],
  [/veg|onion|garlic|potato|tomato/i, "🥕"], [/dairy|milk|cheese|butter|yog/i, "🧀"],
  [/meat|chicken|beef|pork|fish|seafood/i, "🍖"], [/drink|beverage|coffee|tea|juice/i, "☕"],
  [/snack|chip|cookie|chocolate|candy/i, "🍪"], [/can|tin|soup|bean/i, "🥫"], [/nut|seed/i, "🥜"],
];
function emojiFor(ing) {
  const s = `${ing.category || ""} ${ing.name || ""}`;
  for (const [re, e] of CAT_EMOJI) if (re.test(s)) return e;
  return "🥫";
}
const imgSrc = name => name ? `/img/${encodeURIComponent(name)}` : "";
function pic(ing) {
  return ing.image ? `<img src="${imgSrc(ing.image)}" alt="" loading="lazy">` : `<div class="ph">${emojiFor(ing)}</div>`;
}

// On a spot that tops up another one, like the big jug behind the bottle.
const REFILL_TAG = `<span class="refill-tag">Refill</span>`;

// An ingredient tile. ``st`` = the stock row whose level to show (else the lowest).
// ``vis`` = {cls, html} replaces the plain photo (see stockVisual in jars.js).
function tile(ing, st, extra = "", vis = null) {
  st ||= lowestSpot(ing);
  const lvl = st ? st.level : null;
  const cls = lvl == null ? "" : `${lvlClass(lvl)}${lvl === 0 ? " out" : ""}`;
  const flag = lvl == null ? "" : lvlFlag(lvl);
  return `<button class="tile ${cls} ${ing.archived ? "archived" : ""}" data-act="ing" data-id="${ing.id}" ${extra}>
    <div class="pic ${vis ? vis.cls : ""}">${vis ? vis.html : pic(ing)}${flag ? `<span class="flag">${flag}</span>` : ""}${st?.refill ? REFILL_TAG : ""}</div>
    ${lvl == null ? "" : st.packs == null ? lvlBar(lvl) : `<span class="pack-n">${packText(st)}</span>`}
    <span class="name">${esc(ing.name)}</span></button>`;
}

const fmtDate = iso => iso ? new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "";
// ── best before / expiry dates ──
const DATES_SOON = 61;             // days ahead that count as coming up: about 2 months
const DATE_KINDS = { best: "Best before", expires: "Expires" };
// Whole days until the date on a spot; negative = past. Noon avoids time zones and clock changes.
const daysLeft = st => Math.round((new Date(st.best_by + "T12:00") - new Date().setHours(12, 0, 0, 0)) / 864e5);
// Yellow for best before, red for expires, and a soft version until the day has passed.
const dateClass = st => `${st.date_kind === "expires" ? "d-exp" : "d-bb"}${daysLeft(st) < 0 ? "" : " soon"}`;
function dateText(st) {
  const n = daysLeft(st), far = Math.abs(n), exp = st.date_kind === "expires";
  const span = far < 61 ? plural(far, "day") : far < 730 ? plural(Math.round(far / 30.4), "month") : plural(Math.round(far / 365), "year");
  if (n < 0) return exp ? `Expired ${span} ago` : `${span} past best before`;
  return `${DATE_KINDS[st.date_kind]} ${n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${span}`}`;
}
// Spots with something in them whose date has passed or is coming up, soonest first.
function datedStock() {
  const out = [];
  for (const ing of S.ingredients) {
    if (ing.archived) continue;
    for (const st of ing.stock) if (st.best_by && st.level > 0 && daysLeft(st) <= DATES_SOON) out.push({ ing, st });
  }
  return out.sort((a, b) => a.st.best_by.localeCompare(b.st.best_by) || byName(a.ing, b.ing));
}
// The button on the home, kitchen and pantry pages: counts what's past, or what's coming up when nothing is.
function datesButton() {
  const all = datedStock(), past = all.filter(x => daysLeft(x.st) < 0), list = past.length ? past : all;
  const cls = !list.length ? "zero" : `${list.some(x => x.st.date_kind === "expires") ? "d-exp" : "d-bb"}${past.length ? "" : " soon"}`;
  return `<button class="btn" data-go="#/dates" title="${past.length} past, ${all.length - past.length} coming up">📅 Dates <span class="count ${cls}">${list.length}</span></button>`;
}

const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

// ── toasts ──────────────────────────────────────────────────────────────────
function toast(msg, { err = false, actions = [], ms = 3500 } = {}) {
  const t = document.createElement("div");
  t.className = "toast" + (err ? " err" : "");
  t.innerHTML = `<span class="msg">${esc(msg)}</span>`;
  const close = () => t.remove();
  swipeAway(t, close);
  for (const a of actions) {
    const b = document.createElement("button");
    b.className = "btn small " + (a.cls || "");
    b.textContent = a.label;
    b.onclick = () => { close(); a.run && a.run(); };
    t.appendChild(b);
  }
  const x = document.createElement("button");
  x.className = "toast-x"; x.textContent = "✕"; x.setAttribute("aria-label", "Dismiss");
  x.onclick = close;
  t.appendChild(x);
  $("#toasts").appendChild(t);
  setTimeout(close, actions.length ? Math.max(ms, 9000) : ms);
}

// Drag sideways or down to dismiss; let go early and it springs back.
function swipeAway(t, close) {
  let from = null, dx = 0, dy = 0, moved = false;
  t.addEventListener("pointerdown", e => { if (e.isPrimary && !e.button) { from = [e.clientX, e.clientY]; dx = dy = 0; moved = false; } });
  t.addEventListener("pointermove", e => {
    if (!from) return;
    dx = e.clientX - from[0]; dy = Math.max(0, e.clientY - from[1]);
    if (!moved && Math.hypot(dx, dy) < 8) return;
    if (!moved) { moved = true; t.setPointerCapture(e.pointerId); t.style.transition = "none"; }
    if (Math.abs(dx) > dy) dy = 0; else dx = 0;
    t.style.transform = `translate(${dx}px, ${dy}px)`;
    t.style.opacity = Math.max(.2, 1 - (Math.abs(dx) + dy * 2) / 260);
  });
  const end = e => {
    if (!from) return;
    from = null;
    if (moved && e.type === "pointerup" && (Math.abs(dx) > 70 || dy > 35)) return close();
    t.style.transition = "transform .15s, opacity .15s"; t.style.transform = t.style.opacity = "";
  };
  t.addEventListener("pointerup", end);
  t.addEventListener("pointercancel", end);
  t.addEventListener("click", e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
}

// ── modals ──────────────────────────────────────────────────────────────────
const modalStack = [];
function openModal(html, { wide = false, onClose } = {}) {
  const back = document.createElement("div");
  back.className = "modal-back";
  back.innerHTML = `<div class="modal ${wide ? "wide" : ""}"><button class="x" data-close>✕</button><div class="mbody"></div></div>`;
  const m = { back, el: $(".mbody", back), onClose, rerender: null };
  m.el.innerHTML = html;
  back.addEventListener("mousedown", e => { if (e.target === back) closeModal(m); });
  $("[data-close]", back).onclick = () => closeModal(m);
  $("#modals").appendChild(back);
  modalStack.push(m);
  document.body.style.overflow = "hidden";
  return m;
}
function closeModal(m = modalStack[modalStack.length - 1]) {
  if (!m) return;
  const i = modalStack.indexOf(m);
  if (i >= 0) modalStack.splice(i, 1);
  m.back.remove();
  if (!modalStack.length) document.body.style.overflow = "";
  if (m.onClose) m.onClose();
}
document.addEventListener("keydown", e => { if (e.key === "Escape" && modalStack.length) closeModal(); });

function confirmBox(msg, { yes = "OK", no = "Cancel", danger = false } = {}) {
  return new Promise(res => {
    const m = openModal(`<h2>${esc(msg)}</h2><div class="actions">
      <button class="btn" data-no>${esc(no)}</button>
      <button class="btn ${danger ? "red" : "primary"}" data-yes>${esc(yes)}</button></div>`,
      { onClose: () => res(false) });
    $("[data-yes]", m.el).onclick = () => { m.onClose = null; closeModal(m); res(true); };
    $("[data-no]", m.el).onclick = () => closeModal(m);
  });
}

function promptBox(title, fields, { submit = "Save" } = {}) {
  // fields: [{name, label, value, placeholder, type}]
  return new Promise(res => {
    const m = openModal(`<h2>${esc(title)}</h2><form class="grid1" style="display:flex;flex-direction:column;gap:10px">
      ${fields.map(f => f.type === "checkbox"
        ? `<label class="place-toggle"><input type="checkbox" name="${f.name}" ${f.value ? "checked" : ""}> ${esc(f.label)}</label>`
        : f.type === "store" ? storeField(f.value, f.hidden)
        : f.type === "kind" ? kindField(f.value)
        : `<label class="field">${esc(f.label)}<input name="${f.name}" value="${esc(f.value || "")}" placeholder="${esc(f.placeholder || "")}"></label>`).join("")}
      <div class="actions"><button type="button" class="btn" data-no>Cancel</button><button class="btn primary">${esc(submit)}</button></div></form>`,
      { onClose: () => res(null) });
    const form = $("form", m.el);
    setTimeout(() => { const i = $("input:not([type=checkbox], [type=hidden])", form); if (i) i.focus(); }, 50);
    $("[data-no]", m.el).onclick = () => closeModal(m);
    form.onsubmit = e => {
      e.preventDefault();
      const out = {};
      for (const f of fields) {
        const el = form.elements[f.name];
        out[f.name] = f.type === "checkbox" ? el.checked : el.value.trim();
      }
      m.onClose = null; closeModal(m); res(out);
    };
  });
}

// Image picker used by location / recipe editors: upload, URL, or keep.
async function uploadImage(file) {
  const fd = new FormData();
  fd.append("file", file);
  return (await api("POST", "/api/images/upload", fd)).image;
}
const fetchImage = async url => (await api("POST", "/api/images/fetch", { url })).image;

// ── router ──────────────────────────────────────────────────────────────────
const ROUTES = [];
const route = (re, fn) => ROUTES.push([re, fn]);
const go = h => { location.hash = h; };

// True only for the render right after navigating, so entrance animations
// (the zoom into an area or bin) don't replay when data refreshes.
let navigated = true;
function render() {
  const nav = navigated;
  navigated = false;
  document.body.classList.toggle("no-enter", !nav);
  const h = location.hash.replace(/^#/, "") || "/";
  const [path, qs] = h.split("?");
  const params = new URLSearchParams(qs || "");
  for (const [re, fn] of ROUTES) {
    const m = path.match(re);
    if (m) {
      $("#app").innerHTML = fn(params, ...m.slice(1)) || "";
      document.body.dataset.route = path.split("/")[1] || "home";
      $("#banner").classList.toggle("hidden", path !== "/" || !bannerReady);
      if (window.afterRender) { const f = window.afterRender; window.afterRender = null; f(); }
      wireSearch();
      return;
    }
  }
  go("/");
}
window.addEventListener("hashchange", () => { navigated = true; render(); window.scrollTo(0, 0); });

// Delegated clicks: data-go="#/x" navigates, data-act="name" runs ACT[name](el, event).
const ACT = {};
document.addEventListener("click", e => {
  if (e.target.closest(".unit-pick")) return;      // a dropdown inside a tappable step
  const g = e.target.closest("[data-go]");
  if (g) { e.preventDefault(); go(g.dataset.go); return; }
  const a = e.target.closest("[data-act]");
  if (a && ACT[a.dataset.act]) { e.preventDefault(); e.stopPropagation(); ACT[a.dataset.act](a, e); }
});

document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches("[role=button][data-act]")) { e.preventDefault(); e.target.click(); }
});

const backBtn = (to, label = "‹ Back") => `<button class="back" data-go="${to}">${esc(label)}</button>`;

// ── banner ──────────────────────────────────────────────────────────────────
let bannerReady = false;
function buildBanner() {
  const some = list => list.sort(() => Math.random() - .5).slice(0, 24);
  const pick = [
    ...some(S.ingredients.filter(i => i.image && !i.archived)).map(i => [`data-act="ing" data-id="${i.id}"`, i.name, i.image]),
    ...some(S.recipes.filter(r => r.image)).map(r => [`data-go="#/recipes/${r.id}" class="recipe"`, r.title, r.image]),
  ].sort(() => Math.random() - .5);
  if (pick.length < 4) return;
  const track = $("#banner-track");
  track.innerHTML = [...pick, ...pick].map(([to, name, image]) =>
    `<button ${to} title="${esc(name)}"><img src="${imgSrc(image)}" alt="" ${to.includes("recipe\"") ? `style="object-fit:cover"` : ""}></button>`).join("");
  track.style.animationDuration = Math.round(pick.length * 96 / 35) + "s";
  bannerReady = true;
}

// ── home ────────────────────────────────────────────────────────────────────
// ``loc``: only inside that area, shelf or bin.
function lowStock(space = "all", loc = null) {
  const ids = loc && new Set(subtree(loc));
  const out = [];
  for (const ing of S.ingredients) {
    if (ing.archived) continue;
    for (const st of ing.stock) {
      if (st.level <= 2 && (space === "all" || st.space === space) && (!ids || ids.has(st.location_id))) out.push({ ing, st });
    }
  }
  return out;
}
const openLists = () => S.lists.filter(l => !l.done_at && !l.saved);
const activeLists = () => openLists().filter(l => l.kind === "grocery");     // the ones to shop from

route(/^\/$/, () => {
  const live = S.ingredients.filter(i => !i.archived);
  const inK = live.filter(i => i.stock.some(s => s.space === "kitchen")).length;
  const inP = live.filter(i => i.stock.some(s => s.space === "pantry")).length;
  const toBuy = activeLists().reduce((n, l) => n + l.items.filter(i => !i.checked).length, 0);
  const low = lowStock();
  const crit = low.filter(x => x.st.level <= 1).length;
  const k = S.koillection;
  return `
  <header class="page"><h1>🥫 Pantry Shelf</h1><p>What's in the cupboard?</p></header>
  ${searchBox()}
  <div class="big-grid">
    <button class="big-btn kitchen" data-go="#/kitchen">${sceneSvg("kitchen")}
      <span class="cap"><span class="label">Kitchen</span><br><span class="sub">${plural(topLocs("kitchen", "area").length, "area")} · ${plural(inK, "item")}</span></span>
      ${lowStock("kitchen").length ? `<span class="badge" data-go="#/low?space=kitchen" title="See what's running low">⚠ ${lowStock("kitchen").length}</span>` : ""}</button>
    <button class="big-btn pantry" data-go="#/pantry">${sceneSvg("pantry")}
      <span class="cap"><span class="label">Pantry</span><br><span class="sub">${plural(topLocs("pantry", "shelf").length, "shelf").replace("shelfs", "shelves")} · ${plural(inP, "item")}</span></span>
      ${lowStock("pantry").length ? `<span class="badge" data-go="#/low?space=pantry" title="See what's running low">⚠ ${lowStock("pantry").length}</span>` : ""}</button>
    <button class="big-btn grocery" data-go="#/grocery">${sceneSvg("grocery")}
      <span class="cap"><span class="label">Grocery List</span><br><span class="sub">${plural(activeLists().length, "list")} · ${toBuy} to buy${openLists().length > activeLists().length ? ` · ${openLists().length - activeLists().length} packing/chores` : ""}</span></span></button>
    <button class="big-btn recipes" data-go="#/recipes">${sceneSvg("recipes")}
      <span class="cap"><span class="label">Recipes</span><br><span class="sub">${plural(S.recipes.length, "recipe")}</span></span></button>
    <button class="big-btn plan" data-go="#/plan">${sceneSvg("plan")}
      <span class="cap"><span class="label">Meal Plan</span><br><span class="sub">${S.plan.tonight.length ? `Tonight: ${esc(S.plan.tonight.join(", "))}` : S.plan.week ? `${plural(S.plan.week, "meal")} this week` : "Nothing planned yet"}</span></span></button>
    <button class="big-btn dinner" data-go="#/dinner">${sceneSvg("dinner")}
      <span class="cap"><span class="label">What's for Dinner?</span><br><span class="sub">Help me decide</span></span></button>
  </div>
  <div class="quick-row">
    <button class="btn primary" data-act="scan">📷 Scan barcode</button>
    <button class="btn primary" data-act="add-ing">+ Add ingredient</button>
    <button class="btn red" data-go="#/low">⚠️ Running low <span class="count ${low.length ? "" : "zero"}">${low.length}</span></button>
    ${datesButton()}
    <button class="btn amber" data-go="#/putaway">📦 Put away <span class="count ${S.putaway.length ? "" : "zero"}">${S.putaway.length}</span></button>
    <button class="btn" data-go="#/all">📋 Everything</button>
    <button class="btn" data-go="#/duplicates">🔁 Duplicates</button>
    <button class="btn" data-go="#/notes">📝 Claude notes${openNotes() ? ` <span class="count">${openNotes()}</span>` : ""}</button>
  </div>
  ${crit ? `<p class="muted" style="text-align:center;font-size:.85rem">${plural(crit, "thing")} empty or nearly empty.</p>` : ""}
  ${!S.ingredients.length ? `<div class="card empty-note">Start by creating your <a href="#/kitchen">kitchen areas</a> and
    <a href="#/pantry">pantry shelves</a>, then add ingredients.</div>` : ""}
  <footer class="status">${S.ingredients.length} ingredients ·
    Koillection mirror: ${k.enabled ? (k.error ? `<span style="color:var(--red)" title="${esc(k.error)}">error</span>`
      : `on (“${esc(k.collection)}”)${k.pending ? `, ${k.pending} pending` : ""}`) : "off"}
    · Last backup: ${S.last_backup ? fmtDate(S.last_backup) : "not yet"}
    <div class="who">${S.user ? `👤 ${esc(S.user)} · <button data-act="backup-now">Back up now</button> · ${k.enabled ? `<button data-act="koi-resync">Re-send to Koillection</button> · ` : ""}<button data-act="log-out">Log out</button>`
      : `<button data-act="log-in">🔒 Log in to make changes</button>`}</div></footer>`;
});
ACT["log-in"] = async () => { if (await logIn()) { await refresh(); toast(`Logged in as ${S.user}`); } };
ACT["log-out"] = () => act(() => api("POST", "/api/logout"), { ok: "Logged out on this device" });
ACT["backup-now"] = () => act(() => api("POST", "/api/backups"), { ok: "Backup saved" });
ACT["koi-resync"] = () => act(() => api("POST", "/api/koillection/resync"), { ok: "Sending everything to Koillection" });

// ── search ──────────────────────────────────────────────────────────────────
// The same search box on home and every kitchen/pantry page. ``space`` lists
// ingredients kept in that space first.
function searchBox({ space = "" } = {}) {
  return `<div class="searchbox"><input id="search" type="search" placeholder="Find an ingredient or recipe…" autocomplete="off" data-space="${space}">
    <div class="search-results" id="search-results"></div></div>`;
}

function searchMatches(q, space = "") {
  q = q.trim().toLowerCase();
  if (!q) return { ings: [], recipes: [] };
  const words = q.split(/\s+/);
  const hit = s => words.every(w => s.toLowerCase().includes(w));
  const ings = S.ingredients.filter(i => hit(`${i.name} ${i.brand} ${i.category}`))
    .sort((a, b) => (a.archived - b.archived)
      || (space ? b.stock.some(s => s.space === space) - a.stock.some(s => s.space === space) : 0)
      || (b.name.toLowerCase().startsWith(q) - a.name.toLowerCase().startsWith(q)));
  const recipes = S.recipes.filter(r => hit(r.title));
  return { ings, recipes };
}

function ingRow(ing, extraActs = "") {
  const spots = ing.stock.length ? ing.stock.map(s => `${esc(locPath(s.location_id))} ${stTag(s)}`).join("<br>")
    : "Not placed anywhere";
  const minL = ing.stock.length ? Math.min(...ing.stock.map(s => s.level)) : 10;
  return `<div class="row clickable ${lvlClass(minL)}" data-act="ing" data-id="${ing.id}">
    <div class="thumb">${ing.image ? `<img src="${imgSrc(ing.image)}" alt="">` : emojiFor(ing)}</div>
    <div class="main"><b>${esc(ing.name)}${ing.archived ? ' <span class="src">archived</span>' : ""}</b><small>${spots}</small></div>
    ${extraActs ? `<div class="acts">${extraActs}</div>` : ""}</div>`;
}

function wireSearch() {
  const input = $("#search"), out = $("#search-results");
  if (!input) return;
  input.oninput = () => {
    const { ings, recipes } = searchMatches(input.value, input.dataset.space);
    if (!input.value.trim()) { out.innerHTML = ""; return; }
    out.innerHTML = (ings.length ? `<div class="sr-head">Ingredients</div><div class="rows" style="padding:0 8px 8px">${ings.slice(0, 12).map(i => ingRow(i)).join("")}</div>` : "")
      + (recipes.length ? `<div class="sr-head">Recipes</div><div class="rows" style="padding:0 8px 8px">${recipes.slice(0, 6).map(r =>
        `<div class="row clickable" data-go="#/recipes/${r.id}"><div class="thumb">${r.image ? `<img src="${imgSrc(r.image)}" style="object-fit:cover">` : "📖"}</div>
         <div class="main"><b>${esc(r.title)}</b><small>${"★".repeat(r.rating)}</small></div></div>`).join("")}</div>` : "")
      + (!ings.length && !recipes.length ? `<div class="empty-note">Nothing called “${esc(input.value)}”.
         <br><button class="btn primary small" data-act="add-ing" data-name="${esc(input.value)}" style="margin-top:8px">+ Add “${esc(input.value)}”</button></div>` : "");
  };
  input.onkeydown = e => { if (e.key === "Escape") { input.value = ""; out.innerHTML = ""; } };
}

// ── boot ────────────────────────────────────────────────────────────────────
async function boot() {
  try {
    await refresh(false);
  } catch (e) {
    $("#app").innerHTML = `<div class="empty-note">Couldn't load Pantry Shelf: ${esc(e.message)}</div>`;
    return;
  }
  buildBanner();
  render();
  // Pick up changes made on another device (e.g. someone ticking the list at the store).
  setInterval(() => {
    const typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (!modalStack.length && !typing && document.visibilityState === "visible") refresh(true, { onlyIfChanged: true }).catch(() => {});
  }, 60000);
}

"use strict";
// ── Cooking mode, and the "I made this" log ─────────────────────────────────

// Where you are in a recipe (crossed-off steps, used ingredients, the scale),
// kept on this device so a refresh or a locked phone doesn't lose it. It's
// forgotten 12 hours after the last tap, ready for next time.
const COOK_TTL = 12 * 3600e3;
function cookState(id) {
  try {
    const s = JSON.parse(localStorage.getItem(`cook:${id}`));
    if (s && Date.now() - s.at < COOK_TTL) return s;
  } catch (_) { /* none saved */ }
  return { steps: [], ings: [], scale: 1 };
}
function saveCook(id, s) {
  s.at = Date.now();
  try { localStorage.setItem(`cook:${id}`, JSON.stringify(s)); } catch (_) { /* private mode */ }
}
const flip = (list, x) => (list.includes(x) ? list.filter(y => y !== x) : [...list, x]);

// "" as written, "us" or "metric", remembered on this device. Manual adds the dropdowns,
// for one recipe at a time; its picks only count while it's on.
UI.units = (() => { try { return localStorage.getItem("units") ?? (localStorage.getItem("usUnits") === "1" ? "us" : ""); } catch (_) { return ""; } })();

const amountOpts = (id, step) => { const s = cookState(id); return { scale: step ? 1 : s.scale, units: UI.units, picks: (s.manual && s.units) || {}, manual: !!s.manual, step }; };
// A line with its amounts scaled and converted, the original kept beside it.
function amountHtml(text, id, step = false) {
  const r = amountParts(text, amountOpts(id, step));
  return r.parts.map(p => (typeof p === "string" ? esc(p) : `${esc(p.num)} <select class="unit-pick" data-id="${id}" data-k="${esc(p.key)}" aria-label="Unit">${p.options.map(o =>
    `<option value="${o}" ${o === p.unit ? "selected" : ""}>${unitName(UNIT[o], p.many)}</option>`).join("")}</select>`)).join("")
    + (r.was ? ` <span class="was">(${esc(r.was)})</span>` : "");
}
document.addEventListener("change", e => {
  if (!e.target.matches(".unit-pick")) return;
  const { id, k } = e.target.dataset, s = cookState(+id);
  s.units = { ...s.units, [k]: e.target.value };
  saveCook(+id, s); render();
  $$(".unit-pick").find(x => x.dataset.k === k)?.focus({ preventScroll: true });
});

const SCALES = [[.5, "½×"], [1, "1×"], [1.5, "1½×"], [2, "2×"], [3, "3×"]];
function scaleControls(id, servings) {
  const { scale, units, manual } = cookState(id), custom = !SCALES.some(([v]) => v === scale);
  const serves = scale !== 1 && servings ? amountText(String(servings), { scale }).text : "";
  return `<div class="scale-bar"><span class="clabel">Scale</span>
    ${SCALES.map(([v, l]) => `<button class="chip ${v === scale ? "on" : ""}" data-act="scale" data-id="${id}" data-v="${v}">${l}</button>`).join("")}
    <button class="chip ${custom ? "on" : "ghost"}" data-act="scale-custom" data-id="${id}">${custom ? `${+scale.toFixed(2)}×` : "Other"}</button>
    ${serves ? `<span class="muted" style="font-size:.8rem">Serves ${esc(serves)}</span>` : ""}</div>
  <div class="scale-bar"><span class="clabel">Units</span>
    ${[["us", "🥄 US cups", "Show everything in cups, spoons, ounces and °F"], ["metric", "⚖️ Metric", "Show everything in grams, millilitres and °C"]].map(([k, l, t]) =>
      `<button class="chip ${UI.units === k ? "on" : ""}" data-act="units" data-id="${id}" data-v="${k}" aria-pressed="${UI.units === k}" title="${t}">${l}</button>`).join("")}
    <button class="chip ${manual ? "on" : ""}" data-act="units-manual" data-id="${id}" aria-pressed="${!!manual}" title="Pick the unit for each amount yourself">🔧 Manual</button>
    ${manual && units && Object.keys(units).length ? `<button class="chip ghost" data-act="units-reset" data-id="${id}" title="Forget the units you picked by hand">↺ Undo picks</button>` : ""}</div>`;
}
const setScale = (id, v) => { const s = cookState(id); s.scale = v; saveCook(id, s); render(); };
ACT.scale = el => setScale(+el.dataset.id, +el.dataset.v);
ACT["scale-custom"] = async el => {
  const v = await promptBox("Scale the recipe", [{ name: "x", label: "Multiply everything by", placeholder: "e.g. 4, 0.75 or 1/3" }], { submit: "Scale" });
  if (!v) return;
  const n = /^[\d\s.,/⁄½⅓⅔¼¾⅛]+$/.test(v.x) ? parseNum(v.x) : NaN;
  if (!(n > 0 && n <= 50)) { toast("Enter a number like 4, 0.75 or 1/3", { err: true }); return; }
  setScale(+el.dataset.id, n);
};
function clearPicks(id) { const s = cookState(id); if (s.units) { delete s.units; saveCook(id, s); } }
ACT.units = el => {                // tap the lit one again for "as written"
  UI.units = UI.units === el.dataset.v ? "" : el.dataset.v;
  try { localStorage.setItem("units", UI.units); } catch (_) { /* private mode */ }
  clearPicks(+el.dataset.id);      // "everything" means the hand-picked ones too
  render();
};
ACT["units-manual"] = el => {        // off puts every unit back
  const id = +el.dataset.id, s = cookState(id);
  s.manual = !s.manual; delete s.units;
  saveCook(id, s); render();
};
ACT["units-reset"] = el => { clearPicks(+el.dataset.id); render(); };

// ── keeping the screen on ──
// Browsers only offer this over https (or localhost).
const wake = { lock: null, wanted: false };
async function keepAwake() {
  wake.wanted = true;
  if (!("wakeLock" in navigator) || wake.lock || document.visibilityState !== "visible") return showAwake();
  try {
    const l = await navigator.wakeLock.request("screen");
    if (!wake.wanted) { l.release(); return; }
    wake.lock = l;
    l.addEventListener("release", () => { if (wake.lock === l) wake.lock = null; showAwake(); });
  } catch (_) { /* low battery mode, or not allowed */ }
  showAwake();
}
function letSleep() {
  wake.wanted = false;
  if (wake.lock) { const l = wake.lock; wake.lock = null; l.release().catch(() => {}); }
}
function showAwake() {
  const el = $("#awake");
  if (!el) return;
  el.textContent = wake.lock ? "☀️ Screen stays on" : window.isSecureContext ? "🌙 Screen may sleep" : "🌙 Screen may sleep (needs the https address)";
  el.classList.toggle("on", !!wake.lock);
}
document.addEventListener("visibilitychange", () => { if (wake.wanted && document.visibilityState === "visible") keepAwake(); });
window.addEventListener("hashchange", () => { if (!/^#\/recipes\/\d+\/cook$/.test(location.hash)) letSleep(); });

route(/^\/recipes\/(\d+)\/cook$/, (p, idStr) => {
  const id = +idStr, r = recipeFor(id);
  if (r === null) return `<div class="empty-note">That recipe is gone. ${backBtn("#/recipes")}</div>`;
  if (!r) return `<div class="spinner"></div>`;
  const s = cookState(id), next = r.directions.findIndex((t, i) => !isHead(t) && !s.steps.includes(i));
  const steps = r.directions.map((_, i) => i).filter(i => !isHead(r.directions[i]));
  const done = steps.filter(i => s.steps.includes(i)).length, n = steps.length;
  window.afterRender = keepAwake;
  return `<div class="cook">
  <div class="toolbar">${backBtn(`#/recipes/${id}`, "‹ Recipe")}<span class="spacer"></span><span class="awake" id="awake"></span>
    <button class="btn small" data-act="cook-reset" data-id="${id}" ${s.steps.length || s.ings.length ? "" : "disabled"}>↺ Start over</button></div>
  <h1>${esc(r.title)}</h1>
  ${scaleControls(id, r.servings)}
  ${n ? `<div class="progress"><i style="width:${done / n * 100}%;background:var(--green)"></i></div>` : ""}
  <div class="cook-cols">
    <section><h2>Ingredients</h2>${r.ingredients.map((t, i) => isHead(t) ? `<h3 class="sec-head">${esc(t.slice(2))}</h3>` : `<div role="button" tabindex="0" class="cook-ing ${s.ings.includes(i) ? "done" : ""}" data-act="cook-ing" data-id="${id}" data-i="${i}">
      <span class="tick">✓</span><span>${amountHtml(t, id)}</span></div>`).join("") || `<p class="muted">No ingredients listed.</p>`}</section>
    <section><h2>Steps</h2>${s.scale !== 1 ? `<p class="muted" style="font-size:.85rem;margin-bottom:8px">Amounts written inside the steps aren't scaled. Go by the ingredients list.</p>` : ""}
      ${r.directions.map((t, i) => isHead(t) ? `<h3 class="sec-head">${esc(t.slice(2))}</h3>` : `<div role="button" tabindex="0" class="cook-step ${s.steps.includes(i) ? "done" : ""} ${i === next ? "next" : ""}" data-act="cook-step" data-id="${id}" data-i="${i}">
      <span class="num">${s.steps.includes(i) ? "✓" : steps.indexOf(i) + 1}</span><span>${amountHtml(t, id, true)}</span></div>`).join("") || `<p class="muted">No steps listed.</p>`}
      ${r.notes ? `<div class="card" style="white-space:pre-wrap;line-height:1.5"><b>Notes</b>\n${esc(r.notes)}</div>` : ""}
      <button class="btn ${n && done === n ? "primary" : ""} made-btn" data-act="made" data-id="${id}">🍽️ I made this</button></section>
  </div></div>`;
});
ACT["cook-ing"] = el => { const id = +el.dataset.id, s = cookState(id); s.ings = flip(s.ings, +el.dataset.i); saveCook(id, s); render(); };
ACT["cook-step"] = el => {
  const id = +el.dataset.id, i = +el.dataset.i, s = cookState(id), was = s.steps.includes(i);
  s.steps = flip(s.steps, i); saveCook(id, s); render();
  if (!was) $(".cook-step.next")?.scrollIntoView({ block: "center", behavior: "smooth" });
};
ACT["cook-reset"] = el => { const id = +el.dataset.id, s = cookState(id); s.steps = []; s.ings = []; saveCook(id, s); render(); window.scrollTo(0, 0); };

// ── I made this ─────────────────────────────────────────────────────────────
const isoDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayDate = iso => new Date(`${iso}T12:00:00`);
const fmtDay = iso => dayDate(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
const halfStars = n => (n ? `<span class="stars" title="${n} out of 5">${"★".repeat(Math.floor(n))}${n % 1 ? "½" : ""}</span>` : `<span class="muted">–</span>`);

ACT.made = el => madeModal({ recipe_id: +el.dataset.id });

// Log a new one ({recipe_id, made_on}) or edit an existing one (with an id).
function madeModal(k) {
  const isNew = !k.id, title = IX.recipe.get(k.recipe_id)?.title || k.title || "this";
  let rating = k.rating || 0;
  const m = openModal(`<h2>${isNew ? "I made" : "Edit:"} ${esc(title)}</h2>
    <label class="field">When<input type="date" name="made_on" value="${k.made_on || isoDay()}" max="${isoDay(new Date(Date.now() + 864e5))}"></label>
    <div><div class="field clabel">Rating <span style="text-transform:none;letter-spacing:0">· tap the same star again for a half, once more to clear</span></div><div class="rate-in"></div></div>
    <label class="field">How did it go?<textarea name="notes" rows="4" placeholder="e.g. Needed 10 more minutes. Half the chili next time.">${esc(k.notes || "")}</textarea></label>
    <div class="actions">${isNew ? "" : `<button class="btn red" data-del>Delete</button><span class="spacer" style="flex:1"></span>`}
      <button class="btn" data-cancel>Cancel</button><button class="btn primary" data-save>${isNew ? "Log it" : "Save"}</button></div>`);
  const draw = () => {
    $(".rate-in", m.el).innerHTML = [1, 2, 3, 4, 5].map(i =>
      `<button type="button" data-star="${i}" class="${rating >= i ? "full" : rating === i - .5 ? "half" : ""}" aria-label="${i} stars">★</button>`).join("")
      + `<span class="muted">${rating ? `${rating} / 5` : "Not rated"}</span>`;
  };
  draw();
  m.el.addEventListener("click", async e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.star) { const i = +b.dataset.star; rating = rating === i ? i - .5 : rating === i - .5 ? 0 : i; draw(); }
    if ("cancel" in b.dataset) closeModal(m);
    if ("del" in b.dataset && await confirmBox("Delete this entry?", { yes: "Delete", danger: true })) {
      await act(async () => { await api("DELETE", `/api/cooks/${k.id}`); await cooksChanged(k.recipe_id); });
      closeModal(m);
    }
    if ("save" in b.dataset) {
      const body = { recipe_id: k.recipe_id, made_on: $("[name=made_on]", m.el).value, rating: rating || null, notes: $("[name=notes]", m.el).value };
      if (!body.made_on) { toast("Pick a date", { err: true }); return; }
      b.disabled = true;
      try {
        await act(async () => {
          await api(isNew ? "POST" : "PATCH", isNew ? "/api/cooks" : `/api/cooks/${k.id}`, body);
          await cooksChanged(k.recipe_id);
        }, { ok: isNew ? "Logged. Nice work!" : "Saved" });
        closeModal(m);
      } catch (_) { b.disabled = false; }
    }
  });
}

let COOKS = null;                  // the whole log, newest first
async function loadCooks() { COOKS = await api("GET", "/api/cooks"); }
async function cooksChanged(rid) {
  await loadCooks();
  if (RCACHE.has(rid)) await loadRecipe(rid);
  if (typeof PLAN !== "undefined") await Promise.all([...PLAN.keys()].map(loadWeek));
}
function needCooks() {
  if (!COOKS) loadCooks().then(() => render()).catch(e => toast(e.message, { err: true }));
  return COOKS;
}

// "Made 3 times · last on …" under a recipe's title; jumps down to the log.
const madeLine = r => (r.made ? `<button class="made-line" data-act="made-jump">🍽️ Made ${plural(r.made, "time")} · last on ${fmtDay(r.last_made)} ›</button>`
  : `<span class="muted" style="font-size:.9rem">🍽️ Not made yet</span>`);
ACT["made-jump"] = () => $("#made-log")?.scrollIntoView({ behavior: "smooth", block: "start" });

// The log on a recipe's own page.
function madeSection(id) {
  const list = needCooks()?.filter(k => k.recipe_id === id);
  return `<div class="section-title"><h2>Made it</h2><span class="sub">${list?.length ? `${plural(list.length, "time")}, last on ${fmtDay(list[0].made_on)}` : ""}</span></div>
    ${!list ? `<div class="spinner small"></div>` : list.length ? `<div class="rows">${list.map(k => `<button class="row clickable" data-act="cook-edit" data-id="${k.id}" style="text-align:left">
      <div class="main"><b>${fmtDay(k.made_on)} ${halfStars(k.rating)}</b>${k.notes ? `<small style="white-space:pre-wrap">${esc(k.notes)}</small>` : ""}</div><span class="muted">✎</span></button>`).join("")}</div>`
      : `<p class="muted" style="font-size:.9rem">Not yet. Tap <b>I made this</b> after you cook it to keep a rating and notes.</p>`}`;
}
ACT["cook-edit"] = el => { const k = COOKS.find(k => k.id === +el.dataset.id); if (k) madeModal(k); };

route(/^\/cooked$/, () => {
  const list = needCooks();
  return `<div class="toolbar">${backBtn("#/recipes", "‹ Recipes")}<span class="spacer"></span>
    <button class="btn primary" data-act="made-pick">I made something +</button></div>
  <header class="page"><h1>🍽️ Cooking History</h1><p>Everything you've made, newest first</p></header>
  ${!list ? `<div class="spinner"></div>` : !list.length ? `<div class="empty-note">Nothing logged yet.</div>` : `<p class="muted" style="text-align:right;font-size:.85rem">${list.length} logged</p>
  <div class="cooked">${list.map(k => `<div class="cooked-row"><button class="thumb" data-go="#/recipes/${k.recipe_id}" title="Open recipe">${k.image ? `<img src="${imgSrc(k.image)}" alt="" style="object-fit:cover">` : "🍽️"}</button>
    <button class="what" data-act="cook-edit" data-id="${k.id}"><b>${esc(k.title)}</b><span class="when">${fmtDay(k.made_on)}</span>${halfStars(k.rating)}<span class="how">${esc(k.notes)}</span></button></div>`).join("")}</div>`}`;
});
ACT["made-pick"] = async () => {
  const r = await pickRecipe("What did you make?", { placeholder: false });
  if (r) madeModal({ recipe_id: r.recipe_id });
};

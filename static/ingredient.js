"use strict";
// ── Ingredient detail, add-ingredient wizard, image picker, add-to-grocery ──


function meter(st) {
  const segs = [];
  for (let i = 1; i <= LMAX; i++) {
    segs.push(`<button class="${i <= st.level ? "on" : ""}" data-lvl="${i}" data-sid="${st.id ?? ""}" title="${i * 10}%"></button>`);
  }
  return `<div class="meter ${lvlClass(st.level)}"><button class="zero" data-lvl="0" data-sid="${st.id ?? ""}" title="Empty">0</button>
    ${segs.join("")}<span class="pct">${st.level === 0 ? "Empty" : st.level * 10 + "%"}</span></div>`;
}

// − 2 tubs +, for a spot that counts unopened packets.
const packStepper = st => `<div class="packs ${lvlClass(st.packs ? LMAX : 0)}"><button type="button" class="btn" data-step="-1" data-psid="${st.id ?? ""}" aria-label="One fewer" ${st.packs ? "" : "disabled"}>−</button>
  <b>${packText(st)}</b><button type="button" class="btn" data-step="1" data-psid="${st.id ?? ""}" aria-label="One more">+</button></div>`;

// Optional date on a spot, and which kind it is. ``attrs(key)`` ties each input to its spot.
const dateField = (st, attrs) => `<div class="date-field"><select ${attrs("date_kind")} aria-label="Kind of date">${Object.entries(DATE_KINDS).map(([k, l]) =>
    `<option value="${k}" ${st.date_kind === k ? "selected" : ""}>${l}</option>`).join("")}</select>
  <input type="date" min="2000-01-01" max="2100-12-31" ${attrs("best_by")} value="${esc(st.best_by)}" aria-label="Date (optional)">
  ${st.best_by && st.level > 0 ? `<span class="date-tag ${daysLeft(st) <= DATES_SOON ? dateClass(st) : ""}">${dateText(st)}</span>` : ""}</div>`;
// A typed date changes at every digit of the year ("0002", "0020"…), so wait for a whole one.
const dateReady = inp => inp.type !== "date" || (!inp.validity.badInput && (!inp.value || inp.value >= "2000"));

// ── detail modal ────────────────────────────────────────────────────────────
ACT.ing = el => showIngredient(+el.dataset.id);

function showIngredient(id) {
  // Re-use an open detail modal for the same ingredient.
  const existing = modalStack.find(m => m.ingId === id);
  if (existing) return;
  const m = openModal("", { wide: true });
  m.ingId = id;
  let hist = null;
  const loadHist = async () => {
    try { hist = await api("GET", `/api/ingredients/${id}/history`); } catch (_) { hist = { purchases: [], recipes: [] }; }
    const box = $("#ing-hist", m.el);
    if (box) box.innerHTML = histHtml(hist);
  };
  m.rerender = () => { draw(); loadHist(); };

  function stockRow(st) {
    const isP = st.space === "pantry";
    const ing = IX.ing.get(id);
    const counted = st.packs != null;
    const jar = jarSvg(st.container, { level: st.level, sid: counted ? null : st.id, img: ing.image, color: ing.color, form: ing.form, packs: st.packs,
      title: counted ? `${st.container}, ${packText(st)}` : `${st.container}, ${st.level * 10}% full. Tap to set the level.` });
    const label = jar ? st.container_qty : [st.container, st.container_qty].filter(Boolean).join(" · ");
    return `<div class="stock-row ${lvlClass(st.level)}">
      ${jar || label ? `<div class="stock-jar ${jar ? "" : "text"}">${jar}${label ? `<div class="jar-size">${esc(label)}</div>` : ""}</div>` : ""}
      <div class="stock-main">
        <div class="where">📍 <select data-f="location_id" data-sid="${st.id}">${locOptions(st.space, st.location_id)}</select></div>
        ${counted ? packStepper(st) : meter(st)}
        <div class="stock-btns">
          ${counted ? "" : `<button class="btn small green" data-full="${st.id}">Full</button>
          <button class="btn small red" data-empty="${st.id}">Empty</button>`}
          <button class="btn small" data-track="${st.id}" title="${counted ? "Show how full one container is" : "Count unopened packets instead of how full it is"}">${counted ? "📏 Use a level" : "🔢 Count packets"}</button>
          ${!counted && (st.refill || ing.stock.length > 1) ? `<button class="btn small ${st.refill ? "on" : ""}" data-refillspot="${st.id}" aria-pressed="${!!st.refill}" title="This one tops up the other spot, so it isn't a duplicate">♻️ Refill${st.refill ? " for the other spot" : ""}</button>` : ""}
          <span class="spacer"></span>
          <button class="btn small" data-delstock="${st.id}" title="Remove this spot">✕ Remove spot</button>
        </div>
        ${isP ? `<div class="grid2">
          <label class="field">Refill qty<input data-f="refill_qty" data-sid="${st.id}" value="${esc(st.refill_qty)}" placeholder="2 bags"></label>
          <label class="field">Price to replace<input data-f="price" data-sid="${st.id}" value="${st.price ?? ""}" placeholder="$" inputmode="decimal"></label>
        </div>` : ""}
        ${dateField(st, k => `data-f="${k}" data-sid="${st.id}"`)}
      </div></div>`;
  }

  function draw() {
    const ing = IX.ing.get(id);
    if (!ing) { closeModal(m); return; }
    const block = (space, label, emoji) => {
      const rows = ing.stock.filter(s => s.space === space), both = rows.filter(s => !s.refill);
      return `<div class="space-block"><h3>${emoji} ${label}
          <span class="spacer" style="flex:1"></span>
          <button class="btn small" data-addstock="${space}">+ ${rows.length ? "Another spot" : `Keep in ${label.toLowerCase()}`}</button></h3>
        ${rows.length ? rows.map(stockRow).join("") : `<span class="muted" style="font-size:.85rem">Not kept in the ${label.toLowerCase()}.</span>`}
        ${both.length > 1 && new Set(both.map(s => s.packs == null)).size === 1 ? `<span class="muted" style="font-size:.8rem">🔁 In ${both.length} spots, could be consolidated (see Duplicates).</span>` : ""}</div>`;
    };
    const onList = activeLists().filter(l => l.items.some(i => i.ingredient_id === id && !i.checked));
    const inPutaway = S.putaway.some(p => p.ingredient_id === id);
    m.el.innerHTML = `
      <div class="ing-top"><div class="pic">${pic(ing)}</div>
        <div style="flex:1;min-width:0"><h2>${esc(ing.name)}</h2>
          <div class="meta">${[ing.brand, ing.category].filter(Boolean).map(esc).join(" · ")}${ing.archived ? ' · <span class="src">archived</span>' : ""}</div>
          ${ing.description ? `<div class="desc">${esc(ing.description)}</div>` : ""}
          ${ing.notes ? `<div class="desc">📝 ${esc(ing.notes)}</div>` : ""}
          ${onList.length ? `<div class="desc" style="color:#8bbcf0">🛒 On ${onList.map(l => `<a href="#/grocery/${l.id}" data-close-go>${esc(l.name)}</a>`).join(", ")}</div>` : ""}
          ${inPutaway ? `<div class="desc" style="color:#ffc65c">📦 Waiting to be put away</div>` : ""}
        </div></div>
      <div class="toolbar">
        <button class="btn blue" data-grocery>🛒 Add to grocery list</button></div>
      ${block("kitchen", "Kitchen", "🍳")}
      ${block("pantry", "Pantry", "🥫")}
      <div id="ing-hist">${hist ? histHtml(hist) : `<div class="spinner small"></div>`}</div>
      <div class="toolbar" style="margin-top:16px;padding-top:12px;border-top:1px solid var(--border)">
        <button class="btn small" data-edit>✏️ Edit details</button>
        <button class="btn small" data-archive>${ing.archived ? "♻️ Restore" : "🗃️ Archive"}</button>
        <span class="spacer"></span>
        <button class="btn red small" data-delete>🗑️ Delete</button></div>`;
  }

  function histHtml(h) {
    const rows = h.purchases.map(p => `<div class="log-row"><span class="d">${fmtDate(p.bought_at)}</span>
      <span>${esc(p.qty || "")}${p.price != null ? ` · $${p.price.toFixed(2)}` : ""}${p.store ? ` · ${esc(p.store)}` : ""}</span>
      <span class="gap">${p.days_since_prev != null ? `${p.days_since_prev} days after previous` : "first logged"}</span>
      <button class="icon-btn" data-delpurchase="${p.id}" title="Delete">✕</button></div>`).join("");
    return `<div class="space-block"><h3>🧾 Purchase history<span style="flex:1"></span>
        <button class="btn small" data-logbuy>+ Log a purchase</button></h3>
      <div class="stat-row">
        <span>Last bought: <b>${h.days_since_last == null ? "never logged" : h.days_since_last === 0 ? "today" : `${h.days_since_last} days ago`}</b></span>
        <span>Usually every: <b>${h.avg_days_between == null ? "–" : `${h.avg_days_between} days`}</b></span>
        <span>Times bought: <b>${h.purchases.length}</b></span>
        <span title="Counted when a spot's level goes up by 30% or more">Times refilled: <b>${IX.ing.get(id)?.refills || 0}</b></span></div>
      <div class="log">${rows || `<span class="muted">Ticking it off a grocery list logs a purchase here.</span>`}</div></div>
      <div class="space-block"><h3>📖 Used in recipes</h3>
      ${h.recipes.length ? `<div class="chips">${h.recipes.map(r => `<a class="chip" href="#/recipes/${r.id}" data-close-go>${esc(r.title)}${r.rating ? ` ${"★".repeat(r.rating)}` : ""}</a>`).join("")}</div>`
        : `<span class="muted" style="font-size:.85rem">Not in any saved recipe yet.</span>`}</div>`;
  }

  // Show a level change straight away, then save; the refresh afterwards
  // brings back the server's version (or undoes it if the save failed).
  const patchStock = (sid, body) => {
    const st = body.level !== undefined && IX.ing.get(id)?.stock.find(s => s.id === +sid);
    if (st) { st.level = body.level; if (body.packs != null) st.packs = body.packs; draw(); }
    return act(() => api("PATCH", `/api/stock/${sid}`, body)).catch(e => { if (st) refresh(); throw e; });
  };

  m.el.addEventListener("click", async e => {
    const jarEl = e.target.closest("svg.jar[data-sid]");
    if (jarEl) return patchStock(jarEl.dataset.sid, { level: jarLevelAt(jarEl, e.clientY) });
    const t = e.target.closest("button, a");
    if (!t) return;
    const d = t.dataset;
    if ("closeGo" in d) { closeModal(m); return; }       // let the link navigate
    if (d.lvl !== undefined && d.sid) return patchStock(d.sid, { level: +d.lvl });
    if (d.full) return patchStock(d.full, { level: LMAX });
    if (d.empty) {
      await patchStock(d.empty, { level: 0 });
      const ing = IX.ing.get(id);
      if (!onAnyList(id)) toast(`${ing.name} is empty.`, { actions: [{ label: "🛒 Add to list", cls: "blue", run: () => addToGrocery([{ ingredient_id: id, source: ing.stock.find(s => s.id === +d.empty)?.space }]) }] });
      return;
    }
    if (d.track) {
      const st = IX.ing.get(id).stock.find(s => s.id === +d.track);
      return patchStock(d.track, { packs: st.packs == null ? (st.level ? 1 : 0) : null });
    }
    if (d.refillspot) return patchStock(d.refillspot, { refill: !IX.ing.get(id).stock.find(s => s.id === +d.refillspot).refill });
    if (d.step) {
      const ing = IX.ing.get(id), st = ing.stock.find(s => s.id === +d.psid), n = Math.max(0, st.packs + +d.step);
      await patchStock(d.psid, { packs: n, level: n ? LMAX : 0 });
      if (+d.step > 0) return;
      // Opening one usually means topping up the container in use.
      const jar = ing.stock.find(s => s.packs == null && s.level < LMAX), actions = [];
      if (jar) actions.push({ label: `Fill the ${(jar.container || "container").toLowerCase()}`, cls: "green", run: () => act(() => api("PATCH", `/api/stock/${jar.id}`, { level: LMAX })) });
      if (!n && !onAnyList(id)) actions.push({ label: "🛒 Add to list", cls: "blue", run: () => addToGrocery([{ ingredient_id: id, source: st.space }]) });
      if (actions.length) toast(n ? `${packText({ ...st, packs: n })} of ${ing.name} left.` : `That was the last ${ing.name} packet.`, { actions });
      return;
    }
    if (d.delstock) {
      if (await confirmBox("Remove this spot? (The ingredient stays, just not here.)", { yes: "Remove", danger: true }))
        act(() => api("DELETE", `/api/stock/${d.delstock}`));
      return;
    }
    if (d.addstock) {
      if (m.adding) return;                               // a second tap while the first is saving
      m.adding = true; t.disabled = true; t.textContent = "Adding…";
      const had = new Set(IX.ing.get(id).stock.map(s => s.id));
      try {
        const now = await act(() => api("POST", `/api/ingredients/${id}/stock`, { space: d.addstock, level: LMAX }));
        const added = now.stock.find(s => !had.has(s.id));
        toast(`Added a spot in the ${d.addstock}`, { actions: added ? [{ label: "Undo", run: () => act(() => api("DELETE", `/api/stock/${added.id}`)) }] : [] });
      } catch (_) { draw(); } finally { m.adding = false; }
      return;
    }
    if ("grocery" in d) {
      const ing = IX.ing.get(id);
      const space = ing.stock.find(s => s.space === "pantry") ? "pantry" : ing.stock.length ? "kitchen" : "manual";
      return addToGrocery([{ ingredient_id: id, source: space }]);
    }
    if ("archive" in d) {
      const ing = IX.ing.get(id);
      return act(() => api("PATCH", `/api/ingredients/${id}`, { archived: !ing.archived }),
        { ok: ing.archived ? "Restored" : "Archived. Find it under Pantry › Archived." });
    }
    if ("edit" in d) return editIngredient(id);
    if ("delete" in d) {
      const ing = IX.ing.get(id);
      if (await confirmBox(`Delete “${ing.name}” for good, with its purchase history? (Archive instead to just hide it.)`, { yes: "Delete", danger: true })) {
        await act(() => api("DELETE", `/api/ingredients/${id}`));
        closeModal(m);
      }
      return;
    }
    if ("logbuy" in d) {
      const v = await promptBox("Log a purchase", [
        { name: "bought_at", label: "Date", value: new Date().toISOString().slice(0, 10) },
        { name: "qty", label: "Quantity", placeholder: "e.g. 2 bags" },
        { name: "price", label: "Price", placeholder: "$" },
        { name: "store", label: "Store", placeholder: "Costco" }]);
      if (v) { hist = await act(() => api("POST", `/api/ingredients/${id}/purchases`, v), { reload: false }); $("#ing-hist", m.el).innerHTML = histHtml(hist); }
      return;
    }
    if (d.delpurchase) {
      await act(() => api("DELETE", `/api/purchases/${d.delpurchase}`), { reload: false });
      loadHist();
    }
  });
  m.el.addEventListener("change", e => {
    const t = e.target;
    if (t.dataset.f && t.dataset.sid && dateReady(t)) patchStock(t.dataset.sid, { [t.dataset.f]: t.value });
  });

  draw();
  loadHist();
}

const onAnyList = iid => activeLists().some(l => l.items.some(i => i.ingredient_id === iid && !i.checked));

// ── image picker (choices from lookups + upload + URL) ──────────────────────
// choices: [{src, remote}] where remote=true means a URL still to download.
// onChange runs whenever a different picture may be selected.
function imagePicker(el, { choices = [], selected = null, onChange = () => {} }) {
  let sel = selected, busy = null;
  const all = [...choices];
  const draw = () => {
    el.innerHTML = `<div class="pic-choices">
      <button class="pic-choice ${sel == null ? "sel" : ""}" data-pick="-1" title="No picture"><div class="ph" style="display:flex;align-items:center;justify-content:center;height:100%;color:#999">none</div></button>
      ${all.map((c, i) => `<button class="pic-choice ${sel === i ? "sel" : ""}" data-pick="${i}"><img src="${esc(c.remote ? c.src : imgSrc(c.src))}" alt="" loading="lazy" onerror="this.parentNode.style.display='none'"></button>`).join("")}
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
        <label class="btn small">📷 Upload / take photo<input type="file" accept="image/*" hidden data-file></label>
        <input data-url placeholder="…or paste an image URL" style="flex:1;min-width:160px"><button class="btn small" data-urlgo>Use</button></div>`;
    onChange();
  };
  // Download it straight away: many sites block their pictures from showing on
  // other pages, and this way a bad link says so instead of vanishing.
  async function useUrl() {
    const box = $("[data-url]", el), btn = $("[data-urlgo]", el), u = box.value.trim();
    if (!u || busy) return;
    btn.disabled = box.disabled = true; btn.textContent = "Getting it…";
    busy = fetchImage(u);
    try {
      all.push({ src: await busy, remote: false }); sel = all.length - 1; draw();
    } catch (err) {
      toast(err.message, { err: true, ms: 7000 });
      const b = $("[data-urlgo]", el), i = $("[data-url]", el);
      b.disabled = i.disabled = false; b.textContent = "Use"; i.value = u;
    } finally { busy = null; }
  }

  el.addEventListener("click", e => {
    const b = e.target.closest("[data-pick]");
    if (b) { e.preventDefault(); sel = +b.dataset.pick < 0 ? null : +b.dataset.pick; draw(); }
    if (e.target.closest("[data-urlgo]")) {
      e.preventDefault();
      useUrl();
    }
  });
  el.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.matches("[data-url]")) { e.preventDefault(); useUrl(); }
  });
  el.addEventListener("change", async e => {
    if (!e.target.matches("[data-file]") || !e.target.files[0]) return;
    try {
      const name = await uploadImage(e.target.files[0]);
      all.push({ src: name, remote: false }); sel = all.length - 1; draw();
    } catch (err) { toast(err.message, { err: true }); }
  });
  draw();
  return {
    // Resolve to a stored image name (downloads a remote pick).
    async value() {
      if (busy) { await busy; await null; }             // Save pressed mid-download
      if (sel == null) return null;
      const c = all[sel];
      if (!c.remote) return c.src;
      c.getting ||= fetchImage(c.src).then(name => { c.src = name; c.remote = false; return name; }).finally(() => { c.getting = null; });
      return c.getting;
    },
    current: () => sel == null ? null : all[sel],
    setChoices(list, s) { all.splice(0, all.length, ...list); sel = s; draw(); },
  };
}

// ── colour chooser ──────────────────────────────────────────────────────────
const FOOD_COLORS = ["#f7f3ea", "#ece0c4", "#e3c98f", "#d9a860", "#c8935a", "#a5673a", "#7a4526", "#4a2a1a", "#26201d",
  "#f4d03f", "#e8a317", "#e07b22", "#d2492a", "#a8231f", "#6e1a2a", "#c65b7c", "#7d4a8a",
  "#b9c46a", "#7f9a3c", "#4f7a3a", "#2f5230", "#5d6b4a", "#8fb8c9", "#8c8c88"];
const MAX_COLORS = 4;
const colorDot = (color, fallback) => {       // one colour, or slices of a mix
  const cs = (color || hexOf(fallback || "#c8935a")).split(",");      // a photo's colour is "rgb(r,g,b)"
  return cs.length === 1 ? cs[0] : `conic-gradient(${cs.map((c, i) => `${c} ${i * 100 / cs.length}% ${(i + 1) * 100 / cs.length}%`).join(", ")})`;
};
// Resolves to {color, form} or null (cancelled). color is "#rrggbb", several
// joined by commas for a mix, or "" (detect it from the photo).
// ``auto``: the colour detected from the photo, or null if there's none to read,
// or a promise of either while it's still being read.
function colorBox({ name, color, form, auto, container }) {
  return new Promise(res => {
    let cs = color ? color.split(",") : [], at = 0;        // none = automatic; ``at`` = the one being changed
    let reading = auto instanceof Promise ? auto : null;
    if (reading) auto = null;
    const shown = () => cs[at] || hexOf(auto || (reading ? "#8c8c88" : "#c8935a"));      // grey until it's known
    const kind = JARS[container] ? container : "Large Mason Jar";
    const m = openModal(`<h2>Look of ${esc(name)}</h2>
      <div class="color-box"><div class="color-prev"></div>
        <div class="color-side"><button class="btn" data-auto>✨ Auto-detect from photo</button>
          <label class="btn color-custom">🎨 Any color<input type="color"></label></div></div>
      <div><div class="clabel">Colors in the mix</div><div class="color-slots"></div></div>
      <div class="swatches">${FOOD_COLORS.map(c => `<button class="swatch" data-c="${c}" style="background:${c}" title="${c}" aria-label="${c}"></button>`).join("")}</div>
      <div><div class="clabel">Looks like</div><div class="form-picks">${[...new Set(Object.values(FORMS).map(F => F.group))].map(g => `<span class="form-group">${g}</span>` + Object.entries(FORMS).filter(([, F]) => F.group === g).map(([f, F]) =>
        `<button class="btn small" data-form="${f}"><svg viewBox="-9 -9 18 18" width="22" height="22" aria-hidden="true"></svg>${F.name}</button>`).join("")).join("")}</div></div>
      <div class="actions"><button class="btn" data-no>Cancel</button><button class="btn primary" data-yes>Use this look</button></div>`,
      { onClose: () => res(null) });
    const input = $("input[type=color]", m.el);
    const show = () => {
      const all = cs.length ? cs : [shown()];
      $(".color-prev", m.el).innerHTML = jarSvg(kind, { level: 8, color: all.join(), form });
      $(".color-slots", m.el).innerHTML = all.map((c, i) => `<span class="slot ${i === at ? "sel" : ""}"><button data-slot="${i}" style="background:${c}" aria-label="Color ${i + 1}" aria-pressed="${i === at}"></button>
        ${all.length > 1 ? `<button class="slot-x" data-slotx="${i}" aria-label="Remove color ${i + 1}">✕</button>` : ""}</span>`).join("")
        + (all.length < MAX_COLORS ? `<button class="btn small" data-slotadd ${reading && !cs.length ? "disabled" : ""}>+ Add a color</button>` : "");
      $$("[data-form]", m.el).forEach(b => {
        const F = FORMS[b.dataset.form], s = F.reach > 9 ? .65 : F.reach > 5 ? 1.05 : F.reach > 3 ? 1.5 : 2.2;
        b.classList.toggle("on", b.dataset.form === form);
        $("svg", b).innerHTML = b.dataset.form ? piece(F, all[0], 0, 0, F.turn ? 20 : 0, s)
          : [[-4, 2, 2.6], [1, 3, 3.6], [5, 2.5, 2], [-1, -1, 2.2], [3, -2, 1.2]].map(([x, y, r], i) => `<circle class="bit" style="fill:${all[i % all.length]}" cx="${x}" cy="${y}" r="${r}"/>`).join("");
      });
      if (input.value !== hexOf(shown())) input.value = hexOf(shown());
      const ab = $("[data-auto]", m.el);
      ab.classList.toggle("on", !cs.length);
      ab.textContent = reading && !cs.length ? "✨ Reading the photo…" : "✨ Auto-detect from photo";
      $$(".swatch", m.el).forEach(s => s.classList.toggle("sel", s.dataset.c === cs[at]));
    };
    const pick = c => { cs[at] = c; show(); };
    $$(".swatch", m.el).forEach(s => { s.onclick = () => pick(s.dataset.c); });
    $("[data-auto]", m.el).onclick = () => { cs = []; at = 0; show(); };
    input.oninput = () => pick(input.value);
    m.el.addEventListener("click", e => {
      const d = e.target.closest("button")?.dataset;
      if (!d) return;
      if (d.form !== undefined) form = d.form;
      else if (d.slot) at = +d.slot;
      else if (d.slotx) { cs.splice(+d.slotx, 1); at = Math.max(0, Math.min(at - (+d.slotx < at), cs.length - 1)); }
      else if ("slotadd" in d) {                       // starts as something that stands out from the last one
        if (!cs.length) cs = [shown()];
        cs.push(FOOD_COLORS.find(c => !cs.includes(c) && c === (cs.length === 1 ? "#4f7a3a" : cs.length === 2 ? "#d2492a" : "#ece0c4")) || FOOD_COLORS.find(c => !cs.includes(c)));
        at = cs.length - 1;
      } else return;
      show();
    });
    $("[data-no]", m.el).onclick = () => closeModal(m);
    $("[data-yes]", m.el).onclick = () => { m.onClose = null; closeModal(m); res({ color: cs.join(), form }); };
    show();
    reading?.then(c => { auto = c; reading = null; show(); });
  });
}

// ── barcodes ────────────────────────────────────────────────────────────────
// Opens the phone's camera app: a live view inside the page needs https.
const scanButton = (cls = "") => `<label class="btn ${cls}">📷 Scan barcode<input type="file" accept="image/*" capture="environment" hidden data-scan></label>`;
// The code in the photo just taken, or "" after saying why not.
async function scanBarcode(input) {
  const file = input.files[0];
  input.value = "";                              // so the same photo can be tried again
  if (!file) return "";
  const btn = input.closest("label"), was = btn.firstChild.textContent;
  btn.firstChild.textContent = "Reading…"; btn.classList.add("busy");
  try {
    const fd = new FormData();
    fd.append("file", await shrinkPhoto(file), "barcode.jpg");
    const { code } = await api("POST", "/api/barcode/read", fd);
    if (!code) toast("Couldn't find a barcode in that photo. Get close, hold it flat and in focus, or type the number.", { err: true, ms: 7000 });
    return code;
  } catch (e) { toast(e.message, { err: true }); return ""; }
  finally { btn.firstChild.textContent = was; btn.classList.remove("busy"); }
}
const hasCode = (ing, code) => (ing.barcodes || "").split(",").includes(code)
  || (ing.source === "off" && (ing.source_ref || "").padStart(code.length, "0") === code);
// Things you have whose whole name is in the product's: "Paprika" for "Smoked paprika 454 g".
function likeProduct(name) {
  const words = s => s.toLowerCase().replace(/\(.*?\)/g, "").match(/[a-zà-ÿ]+/g)?.map(w => w.replace(/s$/, "")) || [];
  const has = new Set(words(name));
  return S.ingredients.filter(i => { const w = words(i.name); return w.length && w.every(x => has.has(x)); })
    .sort((a, b) => words(b.name).length - words(a.name).length).slice(0, 4);
}

// ── edit details ────────────────────────────────────────────────────────────
function editIngredient(id) {
  const ing = IX.ing.get(id);
  const m = openModal(`<h2>Edit ${esc(ing.name)}</h2>
    <div class="grid2"><label class="field">Name<input name="name" value="${esc(ing.name)}"></label>
      <label class="field">Brand<input name="brand" value="${esc(ing.brand)}"></label></div>
    <label class="field">Label name<input name="label_name" value="${esc(ing.label_name || "")}" placeholder="Short name for the container label (blank = full name)" maxlength="40"></label>
    ${categoryField(ing.category)}
    <label class="field">Description<textarea name="description" rows="3">${esc(ing.description)}</textarea></label>
    <div style="margin-top:-4px"><button class="btn small" data-wiki>📖 Fill from Wikipedia</button></div>
    <div><label class="field">Barcodes<input name="barcodes" value="${esc((ing.barcodes || "").replace(/,/g, ", "))}" placeholder="Scan or type the number" inputmode="numeric"></label>
      <div class="scan-row" style="margin-top:6px">${scanButton("small")}</div></div>
    <label class="field">Notes<textarea name="notes" rows="2" placeholder="e.g. Buy the big Costco bag">${esc(ing.notes)}</textarea></label>
    ${ing.stock.length ? `<div class="edit-spots"><div class="clabel">Where it lives</div>${ing.stock.map(st => `
      <div class="edit-spot" data-spot="${st.id}">
        <div class="spot-head"><label class="field">${st.space === "kitchen" ? "🍳 Kitchen" : "🥫 Pantry"} location<select data-ec-loc>${locOptions(st.space, st.location_id)}</select></label>
          <button class="btn small" data-ec-del>✕ Remove spot</button></div>
        ${containerPicker(st.container, "data-ec", { img: ing.image, color: ing.color, form: ing.form })}
        <label class="field spot-size">Container size<input data-ec-qty value="${esc(st.container_qty)}" placeholder="500 g"></label>
      </div>`).join("")}</div>` : ""}
    <div><div class="field" style="margin-bottom:6px">Picture <button class="btn small" data-findpics style="margin-left:8px">🔍 Find pictures</button></div><div id="pp"></div></div>
    <div><div class="clabel">Look in containers</div><div class="color-row"><button class="btn" data-color><span class="dot"></span><span data-color-name></span></button>
      <button class="btn small" data-color-auto>✨ Auto-detect</button></div></div>
    <div class="actions"><button class="btn" data-cancel>Cancel</button><button class="btn primary" data-save>Save</button></div>`, { wide: true });
  let color = ing.color || "", form = ing.form || "", auto = null, reading = null, picker = null;
  const showColor = () => {
    $("[data-color] .dot", m.el).style.background = colorDot(color, auto);
    $("[data-color-name]", m.el).textContent = `${FORMS[form].name} · ${color ? "your color" : "automatic color"} · change`;
    $("[data-color-auto]", m.el).hidden = !color;
    repaintPickers(m.el, { color: color || (auto ? hexOf(auto) : ""), form });
  };
  // The automatic colour follows whichever picture is selected. One from the web
  // has to be downloaded to read it (``download``), which saving would do anyway.
  const readAuto = (download = false) => {
    const c = picker?.current();
    auto = reading = null;
    if (c && (!c.remote || download)) {
      const mine = reading = (async () => {
        let got = null;
        await null;                             // ``mine`` has to be set first
        try {
          const src = c.remote ? await picker.value() : c.src;
          got = jarColorCached(src) || await _jarColors.get(src);
        } catch (_) { /* saving will say what's wrong */ }
        if (reading === mine) { auto = got; reading = null; showColor(); }
        return got;
      })();
    }
    showColor();
  };
  picker = imagePicker($("#pp", m.el), { choices: ing.image ? [{ src: ing.image, remote: false }] : [], selected: ing.image ? 0 : null, onChange: () => readAuto() });
  readAuto();
  $("[data-color]", m.el).onclick = async () => {
    if (!auto && !reading) readAuto(true);
    const c = await colorBox({ name: ing.name, color, form, auto: reading || auto, container: ing.stock.find(s => JARS[s.container])?.container });
    if (c) { ({ color, form } = c); showColor(); }
  };
  $("[data-color-auto]", m.el).onclick = () => { color = ""; showColor(); };
  // Removing a spot takes effect on Save, like everything else here.
  m.el.addEventListener("click", e => {
    const b = e.target.closest("[data-ec-del]");
    if (!b) return;
    const gone = b.closest("[data-spot]").classList.toggle("gone");
    b.textContent = gone ? "↩ Keep this spot" : "✕ Remove spot";
  });
  m.el.addEventListener("change", async e => {
    if (!e.target.matches("[data-scan]")) return;
    const code = await scanBarcode(e.target), box = $("[name=barcodes]", m.el);
    if (code && !box.value.includes(code)) box.value = [box.value.trim(), code].filter(Boolean).join(", ");
  });
  $("[data-findpics]", m.el).onclick = async e => {
    e.target.disabled = true;
    try {
      const r = await api("GET", `/api/lookup?q=${encodeURIComponent($("[name=name]", m.el).value)}`);
      const list = [...(ing.image ? [{ src: ing.image, remote: false }] : []),
        ...[...r.generic, ...r.products].filter(x => x.image).map(x => ({ src: x.image, remote: true }))];
      picker.setChoices(list, ing.image ? 0 : null);
    } catch (err) { toast(err.message, { err: true }); }
    e.target.disabled = false;
  };
  $("[data-wiki]", m.el).onclick = async e => {
    const btn = e.target, q = $("[name=name]", m.el).value.trim();
    if (!q) return;
    btn.disabled = true;
    try {
      const w = await api("GET", `/api/describe?q=${encodeURIComponent(q)}`);
      if (w.description) { $("[name=description]", m.el).value = w.description; toast(`From Wikipedia: ${w.title}`); }
      else toast(`No Wikipedia article found for “${q}”`, { err: true });
    } catch (err) { toast(err.message, { err: true }); }
    btn.disabled = false;
  };
  // Container buttons: picking a jar selects it and fills in its size.
  m.el.addEventListener("click", e => {
    const b = e.target.closest("[data-cpick]");
    if (!b) return;
    const spot = b.closest("[data-spot]"), qty = $("[data-ec-qty]", spot);
    cpickClick(b, qty.value, (kind, size) => {
      spot.querySelectorAll(".cbtn").forEach(x => x.classList.toggle("sel", x === b));
      $(".cother", spot).hidden = true;
      qty.value = size;
    });
  });
  const spotChanges = () => [...m.el.querySelectorAll("[data-spot]")].map(spot => {
    const sel = $(".cbtn.sel", spot), st = ing.stock.find(s => s.id === +spot.dataset.spot);
    const container = !sel ? "" : sel.dataset.cpick || $(".cother", spot).value.trim();
    const container_qty = $("[data-ec-qty]", spot).value.trim();
    if (!st) return null;
    if (spot.classList.contains("gone")) return [st.id, null];
    const location_id = +$("[data-ec-loc]", spot).value || null, b = {};
    if (container !== st.container) b.container = container;
    if (container_qty !== st.container_qty) b.container_qty = container_qty;
    if (location_id !== (st.location_id || null)) b.location_id = location_id;
    return Object.keys(b).length ? [st.id, b] : null;
  }).filter(Boolean);
  $("[data-cancel]", m.el).onclick = () => closeModal(m);
  $("[data-save]", m.el).onclick = async () => {
    const body = { color, form };
    for (const k of ["name", "label_name", "brand", "category", "description", "notes", "barcodes"]) body[k] = $(`[name=${k}]`, m.el).value;
    try { body.image = await picker.value(); } catch (e) { toast(e.message, { err: true }); return; }
    const spots = spotChanges();
    await act(async () => {
      await api("PATCH", `/api/ingredients/${id}`, body);
      for (const [sid, b] of spots) await (b ? api("PATCH", `/api/stock/${sid}`, b) : api("DELETE", `/api/stock/${sid}`));
    });
    closeModal(m);
  };
}

// ── add-ingredient wizard ───────────────────────────────────────────────────
ACT["add-ing"] = el => addIngredient({ name: el.dataset.name || "", space: el.dataset.space, loc: el.dataset.loc ? +el.dataset.loc : null });

// ``scan`` {code, product, note, done}: opened by the scanner, which already
// looked the code up. ``done(ingredient or null)`` runs when this closes.
function addIngredient({ name = "", space = null, loc = null, scan = null } = {}) {
  const st = {
    claude: new Set(),                           // what to ask Claude to do, see REQUESTS in claude_notes.py
    step: 1, q: name, results: { generic: [], products: [] }, pick: null,
    code: "", codeNote: "",                      // a scanned or typed barcode, and what came of it
    color: "", form: "", img: null, auto: null, reading: null,      // look in containers; auto = the photo's colour
    d: { name, brand: "", category: "", description: "", source: "manual", source_ref: "" },
    places: {
      kitchen: { on: space === "kitchen" || !space, location_id: space === "kitchen" ? loc : null, level: LMAX, packs: null, container: "", container_qty: "", best_by: "", date_kind: "best" },
      pantry: { on: space === "pantry", location_id: space === "pantry" ? loc : null, level: LMAX, packs: null, container: "", container_qty: "", refill_qty: "", price: "", best_by: "", date_kind: "best" },
    },
  };
  if (!space) st.places.kitchen.on = true;
  let saved = null;
  const m = openModal("", { wide: true, onClose: scan && (() => scan.done(saved)) });
  let picker = null, timer = null, seq = 0;

  const stepsBar = () => `<div class="steps">${["1 Find it", "2 Details & picture", "3 Where it lives"].map((s, i) =>
    `<span class="${st.step === i + 1 ? "on" : ""}">${s}</span>${i < 2 ? "<span>›</span>" : ""}`).join("")}</div>`;

  function resultCard(r, i, kind) {
    return `<button class="result ${st.pick && st.pick.kind === kind && st.pick.i === i ? "sel" : ""}" data-pick="${kind}:${i}">
      <div class="pic">${r.thumb || r.image ? `<img src="${esc(r.thumb || r.image)}" alt="" loading="lazy">` : ""}</div>
      <span class="src-tag">${kind === "generic" ? "Ingredient" : "Product"}</span>
      <b>${esc(r.name)}</b>${r.brand ? `<small>${esc(r.brand)}</small>` : ""}${r.quantity ? `<small>${esc(r.quantity)}</small>` : ""}</button>`;
  }

  // What's known about the barcode: things you already have come first.
  function scanHtml() {
    if (!st.code) return "";
    const have = S.ingredients.filter(i => hasCode(i, st.code));
    const like = have.length || !st.results.products.length || !st.codeHit ? [] : likeProduct(st.codeHit.name);
    const rows = (list, text) => list.map(i => ingRow(i, `<button class="btn small green" data-act="none" data-refill="${i.id}">${text}</button>`)).join("");
    return `<div class="scan-box"><div class="scan-row"><span class="muted" style="flex:1">Barcode ${esc(st.code)}</span><button class="btn small" data-uncode>✕ Forget it</button></div>
      ${st.codeNote ? `<span>${esc(st.codeNote)}</span>` : ""}
      ${have.length ? `<b>You already have this</b><div class="rows">${rows(have, "+ 1 more")}</div>` : ""}
      ${like.length ? `<b>Is it a refill for one of these?</b><div class="rows">${rows(like, "+ Add as refill")}</div><span class="muted" style="font-size:.85rem">Or pick it below to add it as something new.</span>` : ""}</div>`;
  }

  async function lookUpCode(code) {
    const my = ++seq;
    st.loading = true; st.pick = null; st.codeNote = ""; st.codeHit = null; st.results = { generic: [], products: [] };
    step1(false);
    try {
      const r = await api("GET", `/api/barcode/${encodeURIComponent(code)}`);
      if (my !== seq) return;
      st.code = r.code; st.codeHit = r.product; st.searched = false;
      if (r.product) { st.results.products = [r.product]; st.q = r.product.name; }
      else { st.q = ""; st.codeNote = "It isn't in Open Food Facts. Type the name, and the barcode is saved with it for next time."; }
    } catch (e) {
      if (my !== seq) return;
      const typed = code.replace(/\D/g, "");
      if (/complete/.test(e.message)) { st.code = ""; toast(e.message, { err: true }); }
      else { st.code = typed.length === 12 ? "0" + typed : typed; st.q = ""; st.codeNote = e.message; }
    }
    st.loading = false;
    if (st.step === 1) step1(false);
  }

  // One more packet of something you have, kept in the pantry unless it's counted elsewhere.
  async function refill(iid) {
    const ing = IX.ing.get(iid), hit = st.codeHit || {}, at = ing.stock.find(s => s.packs != null);
    await act(async () => {
      if (at) await api("PATCH", `/api/stock/${at.id}`, { packs: at.packs + 1 });
      else await api("POST", `/api/ingredients/${iid}/stock`, { space: space || "pantry", location_id: space ? loc : null, packs: 1, container: hit.container || "", container_qty: hit.quantity || "" });
      if (!hasCode(ing, st.code)) await api("PATCH", `/api/ingredients/${iid}`, { barcodes: [ing.barcodes, st.code].filter(Boolean).join() });
    });
    saved = ing;
    closeModal(m);
    if (!scan) toast(`Added a packet of ${ing.name}`, { actions: [{ label: "Open", run: () => showIngredient(iid) }, { label: "📷 Another", run: () => addIngredient({ space, loc }) }] });
  }

  const isCode = q => /^[\d\s-]{8,}$/.test(q.trim());
  function step1(focus = true) {
    const q = st.q.trim().toLowerCase();
    const mine = q && !st.code ? S.ingredients.filter(i => i.name.toLowerCase().includes(q)).slice(0, 6) : [];
    m.el.innerHTML = `<h2>Add an ingredient</h2>${stepsBar()}
      <div class="scan-row"><input id="wq" type="search" placeholder="Type a name or a barcode number…" value="${esc(st.q)}" autocomplete="off" style="flex:1;min-width:190px">${scanButton()}</div>
      ${scanHtml()}
      ${mine.length ? `<div><div class="sr-head" style="padding-left:0">Already have</div><div class="rows">${mine.map(i => ingRow(i)).join("")}</div></div>` : ""}
      <div id="wres">${resultsHtml()}</div>
      <div class="actions"><button class="btn" data-cancel>Cancel</button>
        <button class="btn primary" data-plain ${st.q.trim() && !isCode(st.q) ? "" : "disabled"}>${st.pick ? "Next ›" : `Just use “${esc(st.q.trim() || "…")}” ›`}</button></div>`;
    const inp = $("#wq", m.el);
    if (focus) {                                 // after a scan it would only bring up the keyboard
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
    inp.oninput = () => {
      st.q = inp.value; st.pick = null;
      clearTimeout(timer);
      timer = setTimeout(() => {
        const digits = st.q.replace(/\D/g, "").length;
        if (!isCode(st.q)) { search(); step1(); }
        else if (digits >= 12) lookUpCode(st.q);
        else step1();                              // still typing it; Enter looks up a short one
      }, 450);
    };
    inp.onkeydown = e => {
      if (e.key === "Enter" && isCode(st.q)) { e.preventDefault(); clearTimeout(timer); lookUpCode(st.q); }
    };
  }

  function resultsHtml() {
    if (st.loading) return `<div class="spinner"></div>`;
    const { generic, products } = st.results;
    if (isCode(st.q)) return `<p class="muted" style="font-size:.85rem">Type all the digits under the bars. For a short 8-digit one, press Enter.</p>`;
    if (!st.q.trim()) return st.code ? "" : `<p class="muted" style="font-size:.85rem">Searches TheMealDB's ingredient list (generic items with a photo) and Open Food Facts (packaged products and brands). Descriptions come from Wikipedia.</p>`;
    return `${generic.length ? `<div class="sr-head" style="padding-left:0">Ingredients</div><div class="results">${generic.map((r, i) => resultCard(r, i, "generic")).join("")}</div>` : ""}
      ${products.length ? `<div class="sr-head" style="padding-left:0;margin-top:8px">Products</div><div class="results">${products.map((r, i) => resultCard(r, i, "products")).join("")}</div>` : ""}
      ${!generic.length && !products.length && st.searched ? `<p class="muted">No matches online, which is fine. Use the name as typed.</p>` : ""}`;
  }

  async function search() {
    const q = st.q.trim();
    if (q.length < 2) { st.results = { generic: [], products: [] }; return; }
    const my = ++seq;
    st.loading = true; $("#wres", m.el) && ($("#wres", m.el).innerHTML = resultsHtml());
    try {
      const r = await api("GET", `/api/lookup?q=${encodeURIComponent(q)}`);
      if (my !== seq) return;
      // Open Food Facts marks some brands with a language code ("xx:Kroger")
      for (const x of [...r.generic, ...r.products]) x.brand = (x.brand || "").replace(/(^|, )[a-z]{2}:/g, "$1");
      st.results = r; st.searched = true;
    } catch (e) { toast(e.message, { err: true }); }
    st.loading = false;
    if (st.step === 1 && my === seq) step1();
  }

  function choose(kind, i) {
    const r = st.results[kind][i];
    st.pick = { kind, i };
    st.picker = st.pickerEl = null;
    st.color = st.form = "";
    st.d = { name: r.name, brand: r.brand || "", category: guessCategory(r),
             description: r.description || "",
             source: r.source, source_ref: r.source_ref, barcodes: st.code };
    // The packet's size is only a starting point: a preset container has its own.
    for (const p of Object.values(st.places))
      if (!p.sized && (!JARS[p.container] || JARS[p.container].pack)) { if (r.container) p.container = r.container; p.container_qty = r.quantity || ""; p.packet = true; }
    st.step = 2; step2(); wikiFill(r);
  }

  // Swap in Wikipedia's opening paragraph (TheMealDB and Open Food Facts often
  // have none), unless the description was edited while the lookup ran.
  function wikiFill(r) {
    const q = ((r && r.source === "off" ? (r.description || r.category) : "") || st.d.name).trim();
    if (q.length < 2) return;
    st.wikiQ = q;
    const before = st.d.description.trim();
    const ta = () => $("textarea[name=description]", m.el);
    if (ta()) ta().placeholder = "Looking up Wikipedia…";
    const ask = x => api("GET", `/api/describe?q=${encodeURIComponent(x)}`).catch(() => ({}));
    // a product's category can be a plural Wikipedia doesn't know; its name may do better
    ask(q).then(w => w.description || q === st.d.name ? w : ask(st.d.name)).then(w => {
      if (st.wikiQ !== q) return;
      const t = ta();
      if (t) t.placeholder = "optional";
      if (!w.description || (t ? t.value.trim() : st.d.description.trim()) !== before) return;
      st.d.description = w.description;
      if (t) t.value = w.description;
    });
  }

  function step2() {
    m.el.innerHTML = `<h2>Add an ingredient</h2>${stepsBar()}
      <div class="grid2"><label class="field">Name<input name="name" value="${esc(st.d.name)}"></label>
        <label class="field">Brand<input name="brand" value="${esc(st.d.brand)}" placeholder="optional"></label></div>
      ${categoryField(st.d.category)}
      <label class="field">Description<textarea name="description" rows="2" placeholder="optional">${esc(st.d.description)}</textarea></label>
      <div><div class="field" style="margin-bottom:6px">Picture</div><div id="wpic"></div></div>
      <div class="actions"><button class="btn" data-back>‹ Back</button><button class="btn primary" data-next>Next ›</button></div>`;
    // Picked result's photo first, then every other photo from the search.
    const all = [...st.results.generic.map((r, i) => ["generic", i, r]), ...st.results.products.map((r, i) => ["products", i, r])]
      .filter(([, , r]) => r.image);
    let selected = null;
    const choices = all.map(([k, i, r], n) => { if (st.pick && st.pick.kind === k && st.pick.i === i) selected = n; return { src: r.image, remote: true }; });
    if (selected != null) choices.unshift(...choices.splice(selected, 1));
    picker = st.picker || imagePicker($("#wpic", m.el), { choices, selected: selected != null ? 0 : null });
    if (st.picker) { $("#wpic", m.el).replaceWith(st.pickerEl); }
    st.picker = picker; st.pickerEl = st.pickerEl || $("#wpic", m.el);
  }

  function saveStep2() {
    for (const k of ["name", "brand", "category", "description"]) st.d[k] = $(`[name=${k}]`, m.el).value.trim();
    if (!st.d.name) { toast("Name is required", { err: true }); return false; }
    return true;
  }

  function placeBlock(space) {
    const p = st.places[space], isP = space === "pantry";
    return `<div class="place-block ${p.on ? "" : "off"}" data-space="${space}">
      <label class="place-toggle"><input type="checkbox" data-on ${p.on ? "checked" : ""}> ${isP ? "🥫 In the pantry" : "🍳 In the kitchen"}</label>
      <label class="field">Where<select data-k="location_id">${locOptions(space, p.location_id)}</select></label>
      <div><div class="track"><button class="btn small ${p.packs == null ? "on" : ""}" data-track="level">📏 How full</button><button class="btn small ${p.packs == null ? "" : "on"}" data-track="packs">🔢 How many unopened</button></div>
        ${p.packs == null ? meter({ level: p.level }) : packStepper(p)}</div>
      <div><div class="clabel">Container</div>${containerPicker(p.container, `data-k="container"`, { img: st.img, color: st.color, form: st.form })}</div>
      <div><div class="clabel">Look in containers</div><div class="color-row"><button class="btn" data-color><span class="dot"></span><span data-color-name></span></button>
        <button class="btn small" data-color-auto>✨ Auto-detect</button></div></div>
      <div class="grid2">
        <label class="field">Container size<input data-k="container_qty" value="${esc(p.container_qty)}" placeholder="500 g"></label>
        ${isP ? `<label class="field">Refill qty<input data-k="refill_qty" value="${esc(p.refill_qty)}" placeholder="1 bag"></label>
        <label class="field">Price to replace<input data-k="price" value="${esc(p.price)}" placeholder="$" inputmode="decimal"></label>` : ""}
      </div>
      ${dateField(p, k => `data-k="${k}"`)}</div>`;
  }

  function step3() {
    m.el.innerHTML = `<h2>Where does ${esc(st.d.name)} live?</h2>${stepsBar()}
      ${placeBlock("kitchen")}${placeBlock("pantry")}
      <p class="muted" style="font-size:.8rem">Pick one, both, or neither (you can place it later).</p>
      <div class="ask-claude">${[["review", "Claude review description", "Checks what was imported and its category"], ["container", "Claude create container image", "Draws one for it, working from the picture"]].map(([k, l, t]) =>
        `<label class="place-toggle"><input type="checkbox" data-claude="${k}" ${st.claude.has(k) ? "checked" : ""}><span>${l}<small>${t}</small></span></label>`).join("")}</div>
      <div class="actions"><button class="btn" data-back>‹ Back</button><button class="btn primary" data-save>✓ Add ${esc(st.d.name)}</button></div>`;
    showLook();
  }

  // The look belongs to the ingredient, so both places show and change the same one.
  function showLook() {
    $$("[data-color] .dot", m.el).forEach(d => { d.style.background = colorDot(st.color, st.auto); });
    $$("[data-color-name]", m.el).forEach(n => { n.textContent = `${FORMS[st.form].name} · ${st.color ? "your color" : "automatic color"} · change`; });
    $$("[data-color-auto]", m.el).forEach(b => { b.hidden = !st.color; });
    repaintPickers(m.el, { img: st.img, color: st.color, form: st.form });
  }

  // Draw the containers in the chosen picture's colour. A picture from the web
  // has to be downloaded to read it, which saving would do anyway.
  function readPicture() {
    const c = picker?.current();
    st.img = c && !c.remote ? c.src : null;
    st.auto = st.reading = null;
    if (!c || (c.remote && !S.user)) return;
    const mine = st.reading = (async () => {
      let got = null, img = null;
      await null;                               // ``mine`` has to be set first
      try {
        img = c.remote ? await picker.value() : c.src;
        got = jarColorCached(img) || await _jarColors.get(img);
      } catch (_) { /* saving will say what's wrong */ }
      if (st.reading === mine) {
        st.reading = null; st.img = img; st.auto = got;
        if (st.step === 3) showLook();
      }
      return got;
    })();
  }

  async function save(btn) {
    btn.disabled = true; btn.innerHTML = `<span class="spinner small"></span> Saving…`;
    try {
      const image = picker ? await picker.value() : null;
      const stock = ["kitchen", "pantry"].filter(s => st.places[s].on).map(s => ({ space: s, ...st.places[s] }));
      const ing = await api("POST", "/api/ingredients", { ...st.d, color: st.color, form: st.form, image, stock, claude: [...st.claude] });
      await refresh();
      saved = ing;
      closeModal(m);
      if (!scan) toast(`Added ${ing.name}`, { actions: [{ label: "Open", run: () => showIngredient(ing.id) }, { label: "+ Another", run: () => addIngredient({ space, loc }) }] });
    } catch (e) {
      toast(e.message, { err: true });
      btn.disabled = false; btn.textContent = "✓ Try again";
    }
  }

  m.el.addEventListener("click", e => {
    const t = e.target.closest("button");
    if (!t) return;
    const d = t.dataset;
    if ("cancel" in d) return closeModal(m);
    if ("uncode" in d) { st.code = st.codeNote = ""; st.codeHit = null; return step1(false); }
    if (d.refill) { t.disabled = true; return refill(+d.refill).catch(() => { t.disabled = false; }); }
    if (d.track || d.step) {
      const p = st.places[t.closest("[data-space]").dataset.space];
      p.packs = d.track ? (d.track === "level" ? null : p.packs ?? 1) : Math.max(0, p.packs + +d.step);
      return step3();
    }
    if (d.pick) { const [k, i] = d.pick.split(":"); return choose(k, +i); }
    if ("plain" in d) {
      if (st.pick) { st.step = 2; return step2(); }
      st.d = { name: st.q.trim(), brand: "", category: guessCategory({ name: st.q }), description: "", source: "manual", source_ref: "", barcodes: st.code };
      st.picker = st.pickerEl = null;
      st.color = st.form = "";
      st.step = 2; step2(); return wikiFill(null);
    }
    if ("back" in d) {
      if (st.step === 2) { saveStep2(); st.step = 1; step1(); }
      else if (st.step === 3) { st.step = 2; step2(); }
      return;
    }
    if ("next" in d) { if (saveStep2()) { st.step = 3; readPicture(); step3(); } return; }
    if ("save" in d) return save(t);
    if ("colorAuto" in d) { st.color = ""; return showLook(); }
    if ("color" in d) {
      const box = Object.values(st.places).find(p => p.on && JARS[p.container]);
      return colorBox({ name: st.d.name, color: st.color, form: st.form, auto: st.reading || st.auto, container: box?.container })
        .then(c => { if (c) { st.color = c.color; st.form = c.form; showLook(); } });
    }
    if (d.cpick !== undefined) {
      const p = st.places[t.closest("[data-space]").dataset.space];
      return cpickClick(t, p.packet && !JARS[t.dataset.cpick]?.pack ? "" : p.container_qty, (c, q) => { p.container = c; p.container_qty = q; p.packet &&= !!JARS[c]?.pack; step3(); });
    }
    if (d.lvl !== undefined) {
      const sp = t.closest("[data-space]").dataset.space;
      st.places[sp].level = +d.lvl; step3();
    }
  });
  m.el.addEventListener("change", e => {
    if (e.target.matches("[data-scan]")) return scanBarcode(e.target).then(code => { if (code) lookUpCode(code); });
    if (e.target.dataset.claude) { st.claude[e.target.checked ? "add" : "delete"](e.target.dataset.claude); return; }
    const blk = e.target.closest("[data-space]");
    if (!blk) return;
    const p = st.places[blk.dataset.space];
    if (e.target.matches("[data-on]")) { p.on = e.target.checked; blk.classList.toggle("off", !p.on); }
    else if (e.target.dataset.k === "container_qty") { p.container_qty = e.target.value; p.sized = !!e.target.value.trim(); p.packet = false; }
    else if (!dateReady(e.target)) return;
    else if (e.target.dataset.k) p[e.target.dataset.k] = e.target.dataset.k === "location_id" ? (+e.target.value || null) : e.target.value;
  });

  if (scan) {
    st.code = scan.code; st.codeHit = scan.product; st.codeNote = scan.note;
    if (space === "pantry") { st.places.pantry.packs = 1; st.places.pantry.location_id = +localStorage.getItem("scanShelf") || null; }
    if (scan.product) { st.results.products = [scan.product]; st.q = scan.product.name; return choose("products", 0); }
  }
  step1();
  if (name) search();
}

// ── add to a grocery list ───────────────────────────────────────────────────
// items: [{ingredient_id?, text?, qty?, source, recipe_id?}]
function addToGrocery(items, { title } = {}) {
  const lists = activeLists();
  const last = +localStorage.getItem("lastList") || null;
  const m = openModal(`<h2>${esc(title || (items.length === 1 ? `Add ${items[0].text || IX.ing.get(items[0].ingredient_id)?.name || "item"} to…` : `Add ${items.length} items to…`))}</h2>
    <div class="rows">${lists.map(l => `<button class="row clickable" data-list="${l.id}" style="text-align:left;${l.id === last ? "border-color:var(--gold)" : ""}">
        ${storeLogo(l)}<div class="main"><b>${l.pinned ? "📌 " : ""}${esc(l.name)}</b><small>${esc(l.store || "")} ${plural(l.items.filter(i => !i.checked).length, "item")} to buy</small></div></button>`).join("")}
      <button class="row clickable" data-newlist style="text-align:left;border-style:dashed"><div class="main"><b>+ New list</b><small>Named after today's date unless you rename it</small></div></button></div>`);
  m.el.addEventListener("click", async e => {
    const t = e.target.closest("button");
    if (!t) return;
    let lid = t.dataset.list ? +t.dataset.list : null;
    if ("newlist" in t.dataset) {
      const v = await newListPrompt("grocery");
      if (!v) return;
      lid = v.id;
    }
    if (!lid) return;
    closeModal(m);
    localStorage.setItem("lastList", lid);
    let added = 0, dup = 0;
    await act(async () => {
      for (const it of items) {
        const r = await api("POST", `/api/lists/${lid}/items`, it);
        r.already ? dup++ : added++;
      }
    });
    const l = IX.list.get(lid);
    toast(`${added ? `Added ${plural(added, "item")}` : ""}${dup ? `${added ? ", " : ""}${dup} already on it` : ""} · ${l ? l.name : ""}`,
      { actions: [{ label: "Open list", run: () => go(`/grocery/${lid}`) }] });
  });
}

// ``kind``: already decided, so don't ask.
async function newListPrompt(kind) {
  const v = await promptBox(kind ? "New grocery list" : "New list", [
    ...(kind ? [] : [{ name: "kind", type: "kind", value: "grocery" }]),
    { name: "name", label: "Name", placeholder: new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) + " (default)" },
    { name: "store", type: "store" },
    { name: "pinned", label: "📌 Pin it (a list you keep reusing)", type: "checkbox" }], { submit: "Create" });
  if (!v) return null;
  return act(() => api("POST", "/api/lists", v));
}

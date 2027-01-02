"use strict";
// ── Running low, put-away, duplicates, grocery lists ────────────────────────

// ── running low ─────────────────────────────────────────────────────────────
// #/low, #/low?space=kitchen, or #/low?loc=3 for one area or bin (from its ⚠ badge).
route(/^\/low$/, p => {
  const loc = IX.loc.get(+p.get("loc")) || null;
  const sp = loc ? "" : ["kitchen", "pantry"].includes(p.get("space")) ? p.get("space") : "all";
  UI.lowSpace = sp || "all"; UI.lowLoc = loc ? loc.id : null;
  const all = lowStock(UI.lowSpace, UI.lowLoc);
  const groups = [
    ["Empty", "Nothing left", all.filter(x => x.st.level === 0)],
    ["10% or less", "Almost gone", all.filter(x => x.st.level === 1)],
    ["20% or less", "Getting low", all.filter(x => x.st.level === 2)],
  ];
  const row = ({ ing, st }) => `<div class="row clickable ${lvlClass(st.level)}" data-act="ing" data-id="${ing.id}">
      <div class="thumb">${ing.image ? `<img src="${imgSrc(ing.image)}" alt="">` : emojiFor(ing)}</div>
      <div class="main"><b>${esc(ing.name)}</b><small>${esc(locPath(st.location_id))}${st.refill_qty ? ` · refill ${esc(st.refill_qty)}` : ""}</small></div>
      ${stTag(st)}
      <div class="acts">${onAnyList(ing.id) ? `<span class="src">on list</span>`
        : `<button class="btn small blue" data-act="low-add" data-id="${ing.id}" data-space="${st.space}">🛒</button>`}
        <button class="btn small green" data-act="stock-full" data-sid="${st.id}">${st.packs == null ? "Full" : "+ 1"}</button></div></div>`;
  return `<div class="toolbar">${loc ? backBtn(`#/${loc.space}`, loc.space === "kitchen" ? "‹ Kitchen" : "‹ Pantry") : backBtn("#/", "‹ Home")}</div>
  <header class="page"><h1>⚠️ Running Low</h1><p>Everything at 20% or less</p></header>
  <div class="chips" style="justify-content:center">
    ${loc ? `<button class="chip on">📍 ${esc(loc.name)} (${all.length})</button>` : ""}${[["all", "Everywhere"], ["kitchen", "🍳 Kitchen"], ["pantry", "🥫 Pantry"]].map(([k, l]) =>
      `<button class="chip ${sp === k ? "on" : ""}" data-act="low-space" data-k="${k}">${l} (${lowStock(k).length})</button>`).join("")}</div>
  ${all.length ? groups.map(([t, sub, list]) => list.length ? `
    <div class="section-title"><h2>${t}</h2><span class="sub">${sub} · ${list.length}</span></div>
    <div class="toolbar"><span class="spacer"></span>
      <button class="btn small blue" data-act="low-add-all" data-lvl="${list[0].st.level}">🛒 Add all ${list.length} to a list</button></div>
    <div class="rows">${list.map(row).join("")}</div>` : "").join("")
    : `<div class="empty-note">🎉 Nothing is running low${loc ? ` in ${esc(loc.name)}` : sp !== "all" ? ` in the ${sp}` : ""}.</div>`}`;
});

ACT["low-space"] = el => { go(el.dataset.k === "all" ? "/low" : `/low?space=${el.dataset.k}`); };
ACT["low-add"] = el => addToGrocery([{ ingredient_id: +el.dataset.id, source: el.dataset.space }]);
ACT["low-add-all"] = el => {
  const items = lowStock(UI.lowSpace, UI.lowLoc).filter(x => x.st.level === +el.dataset.lvl && !onAnyList(x.ing.id));
  const seen = new Set();
  const uniq = items.filter(x => !seen.has(x.ing.id) && seen.add(x.ing.id));
  if (!uniq.length) { toast("They're all on a list already"); return; }
  addToGrocery(uniq.map(x => ({ ingredient_id: x.ing.id, source: x.st.space })));
};
ACT["stock-full"] = el => act(() => api("PATCH", `/api/stock/${el.dataset.sid}`, { level: LMAX }));

// ── best before and expiry dates ────────────────────────────────────────────
route(/^\/dates$/, () => {
  const all = datedStock(), past = all.filter(x => daysLeft(x.st) < 0);
  const groups = [
    ["Expired", "Past the expiry date", past.filter(x => x.st.date_kind === "expires")],
    ["Past best before", "Often still fine, so check it first", past.filter(x => x.st.date_kind !== "expires")],
    ["Coming up", "In the next 2 months", all.filter(x => daysLeft(x.st) >= 0)],
  ];
  const row = ({ ing, st }) => `<div class="row clickable dated ${dateClass(st)}" data-act="ing" data-id="${ing.id}">
      <div class="thumb">${ing.image ? `<img src="${imgSrc(ing.image)}" alt="">` : emojiFor(ing)}</div>
      <div class="main"><b>${esc(ing.name)}</b><small>${esc(locPath(st.location_id))} · ${stText(st)}</small>
        <small class="when"><span class="date-tag ${dateClass(st)}">${dateText(st)}</span> <span class="on">${fmtDate(st.best_by + "T12:00")}</span></small></div>
      <div class="acts">${onAnyList(ing.id) ? `<span class="src">on list</span>`
        : `<button class="btn small blue" data-act="low-add" data-id="${ing.id}" data-space="${st.space}" aria-label="Add to a grocery list">🛒</button>`}
        <button class="btn small" data-act="date-gone" data-id="${ing.id}" data-sid="${st.id}">Used up</button></div></div>`;
  return `<div class="toolbar">${backBtn("#/", "‹ Home")}</div>
  <header class="page"><h1>📅 Dates</h1><p>Things past their date, or close to it</p></header>
  <div class="date-key"><span class="date-tag d-exp">Expired</span><span class="date-tag d-bb">Past best before</span>
    <span class="date-tag d-exp soon">Expires soon</span><span class="date-tag d-bb soon">Best before soon</span></div>
  ${all.length ? groups.map(([t, sub, list]) => list.length ? `
    <div class="section-title"><h2>${t}</h2><span class="sub">${sub} · ${list.length}</span></div>
    <div class="rows">${list.map(row).join("")}</div>` : "").join("")
    : `<div class="empty-note">Nothing is past its date or due in the next 2 months. To add a date, open an ingredient and fill it in where it's kept.</div>`}`;
});
ACT["date-gone"] = async el => {
  const ing = IX.ing.get(+el.dataset.id), { id, level, packs, space } = ing.stock.find(s => s.id === +el.dataset.sid);
  await act(() => api("PATCH", `/api/stock/${id}`, { level: 0 }));
  const actions = [{ label: "Undo", run: () => act(() => api("PATCH", `/api/stock/${id}`, { level, packs, undo: true }), { ok: "Undone" }).catch(() => {}) }];
  if (!onAnyList(ing.id)) actions.push({ label: "🛒 Add to list", cls: "blue", run: () => addToGrocery([{ ingredient_id: ing.id, source: space }]) });
  toast(`${ing.name} marked empty`, { actions });
};

// ── everything: one text row per ingredient, filter by category, sort ──────
const catKey = ing => ing.category || "";
const catRank = c => { const i = CATEGORIES.indexOf(c); return c === "" ? 1e6 : i < 0 ? 1e5 : i; };
const minLevel = ing => ing.stock.length ? Math.min(...ing.stock.map(s => s.level)) : null;

route(/^\/all$/, () => {
  const pool = S.ingredients.filter(i => UI.allArchived || !i.archived);
  // Every category in use: the standard list's order first, then custom ones, then "No category".
  const counts = new Map();
  for (const i of pool) counts.set(catKey(i), (counts.get(catKey(i)) || 0) + 1);
  const cats = [...new Set([...CATEGORIES, ...counts.keys()])].sort((a, b) => catRank(a) - catRank(b) || a.localeCompare(b));
  const shown = pool.filter(i => !UI.allHidden.has(catKey(i)));
  const dir = UI.allDesc ? -1 : 1;
  shown.sort((a, b) => {
    if (UI.allSort === "fill") {                 // unstocked always last
      const la = minLevel(a), lb = minLevel(b);
      if ((la == null) !== (lb == null)) return la == null ? 1 : -1;
      return (la - lb) * dir || byName(a, b);
    }
    if (UI.allSort === "category") {
      return (catRank(catKey(a)) - catRank(catKey(b)) || catKey(a).localeCompare(catKey(b))) * dir || byName(a, b);
    }
    return byName(a, b) * dir;
  });

  const row = ing => {
    const lvl = minLevel(ing);
    const where = ing.stock.length ? ing.stock.map(s => esc(locPath(s.location_id))).join("<br>") : `<span class="muted">Not stocked</span>`;
    return `<div class="all-row clickable ${lvl == null ? "" : lvlClass(lvl)}" data-act="ing" data-id="${ing.id}">
      <div class="a-name"><b>${esc(ing.name)}</b>${ing.brand ? `<small>${esc(ing.brand)}</small>` : ""}${ing.archived ? ' <span class="src">archived</span>' : ""}</div>
      <div class="a-cat">${esc(ing.category) || `<span class="muted">—</span>`}</div>
      <div class="a-where">${where}</div>
      <div class="a-fill">${lvl == null ? `<span class="muted">—</span>` : stTag(lowestSpot(ing))}</div></div>`;
  };
  let body = "", last = null;
  for (const ing of shown) {
    if (UI.allSort === "category" && catKey(ing) !== last) {
      last = catKey(ing);
      body += `<div class="all-group">${esc(last || "No category")}</div>`;
    }
    body += row(ing);
  }
  const sortBtn = (k, l) => `<button class="chip ${UI.allSort === k ? "on" : ""}" data-act="all-sort" data-k="${k}">${l}</button>`;
  const dirLabel = UI.allSort === "fill" ? (UI.allDesc ? "Fullest first" : "Emptiest first")
    : UI.allDesc ? "Z → A" : "A → Z";
  return `<div class="toolbar">${backBtn("#/", "‹ Home")}</div>
  <header class="page"><h1>📋 Everything</h1><p>${plural(shown.length, "ingredient")}${shown.length !== pool.length ? ` of ${pool.length}` : ""}</p></header>
  <div class="all-filters">
    <div class="all-line cats"><span class="clabel">Show</span>
      <div class="chips">${cats.map(c => `<button class="chip ${UI.allHidden.has(c) ? "" : "on"} ${counts.get(c) ? "" : "zero"}" data-act="all-cat" data-k="${esc(c)}">${esc(c || "No category")} <span class="n">${counts.get(c) || 0}</span></button>`).join("")}
        <button class="chip ghost" data-act="all-cats" data-on="1">All</button><button class="chip ghost" data-act="all-cats" data-on="0">None</button>
        <button class="chip ${UI.allArchived ? "on" : ""}" data-act="all-arch">🗃️ Archived</button></div></div>
    <div class="all-line"><span class="clabel">Sort</span>
      <div class="chips">${sortBtn("category", "Category")}${sortBtn("name", "Name")}${sortBtn("fill", "Fill %")}
        <button class="chip ghost" data-act="all-dir">⇅ ${dirLabel}</button></div></div>
  </div>
  ${shown.length ? `<div class="all-list"><div class="all-row head"><div>Name</div><div>Category</div><div>Where</div><div>Fill</div></div>${body}</div>`
    : `<div class="empty-note">${pool.length ? "Nothing matches these filters." : "No ingredients yet."}</div>`}`;
});

ACT["all-cat"] = el => { const k = el.dataset.k; UI.allHidden.has(k) ? UI.allHidden.delete(k) : UI.allHidden.add(k); render(); };
ACT["all-cats"] = el => {
  UI.allHidden.clear();
  if (el.dataset.on === "0") for (const c of ["", ...CATEGORIES, ...S.ingredients.map(catKey)]) UI.allHidden.add(c);
  render();
};
ACT["all-sort"] = el => { UI.allSort = el.dataset.k; UI.allDesc = false; render(); };
ACT["all-dir"] = () => { UI.allDesc = !UI.allDesc; render(); };
ACT["all-arch"] = () => { UI.allArchived = !UI.allArchived; render(); };

// "2 tubs" is two packets; "450 g" is one.
const boughtCount = qty => +(/^\s*(\d{1,2})(?![\d.,/])\s*(?!(?:g|kg|mg|ml|l|oz|lbs?|cups?)\b|%)/i.exec(qty || "")?.[1]) || 1;

// ── put away ────────────────────────────────────────────────────────────────
route(/^\/putaway$/, () => {
  const rows = S.putaway.map(p => {
    const ing = IX.ing.get(p.ingredient_id);
    if (!ing) return "";
    const spots = ing.stock;
    return `<div class="row" style="align-items:flex-start;flex-wrap:wrap">
      <div class="thumb" data-act="ing" data-id="${ing.id}" style="cursor:pointer">${ing.image ? `<img src="${imgSrc(ing.image)}" alt="">` : emojiFor(ing)}</div>
      <div class="main"><b>${esc(ing.name)}${p.qty ? ` <span class="muted" style="font-weight:400">· ${esc(p.qty)}</span>` : ""}</b>
        ${spots.length ? spots.map(s => `<small>📍 ${esc(locPath(s.location_id))} ${stTag(s)}</small>`).join("")
          : `<small>Doesn't have a home yet</small>`}</div>
      <div class="acts" style="flex-direction:column;align-items:stretch">
        ${spots.length ? spots.map(s => `<button class="btn small green" data-act="put-done" data-pid="${p.id}" data-sid="${s.id}" data-add="${boughtCount(p.qty)}">✓ ${s.packs == null ? "Put away" : `Add ${boughtCount(p.qty)}`}${spots.length > 1 ? ` in ${esc(IX.loc.get(s.location_id)?.name || s.space)}` : ""}</button>`).join("")
          : `<select data-place="${p.id}" style="font-size:.85rem;padding:4px">
              <optgroup label="Kitchen">${locOptions("kitchen", null, { none: "Kitchen (no spot)" }).replace(/value="(\d*)"/g, 'value="kitchen:$1"')}</optgroup>
              <optgroup label="Pantry">${locOptions("pantry", null, { none: "Pantry (no spot)" }).replace(/value="(\d*)"/g, 'value="pantry:$1"')}</optgroup></select>
            <button class="btn small green" data-act="put-place" data-pid="${p.id}">✓ Put it here</button>`}
        <button class="btn small" data-act="put-skip" data-pid="${p.id}">Skip</button></div></div>`;
  }).join("");
  return `<div class="toolbar">${backBtn("#/", "‹ Home")}</div>
  <header class="page"><h1>📦 Put Away</h1><p>Groceries you bought, and where each one lives</p></header>
  ${S.putaway.length ? `<div class="rows">${rows}</div>
    <p class="muted" style="font-size:.8rem;text-align:center">“Put away” marks that spot full again, and “Add” counts the new packets.</p>`
    : `<div class="empty-note">Nothing to put away. When you tick off a grocery item or finish a list, you'll be asked whether to add it here.</div>`}`;
});

ACT["put-done"] = el => act(() => api("POST", `/api/putaway/${el.dataset.pid}/done`, { stock_id: +el.dataset.sid, add: +el.dataset.add }), { ok: "Put away ✓" });
ACT["put-skip"] = el => act(() => api("DELETE", `/api/putaway/${el.dataset.pid}`));
ACT["put-place"] = el => {
  const v = $(`[data-place="${el.dataset.pid}"]`).value;
  const [space, lid] = v.split(":");
  act(() => api("POST", `/api/putaway/${el.dataset.pid}/done`, { new_location: { space, location_id: lid ? +lid : null } }), { ok: "Put away ✓" });
};

// ── duplicates ──────────────────────────────────────────────────────────────
route(/^\/duplicates$/, () => {
  window.afterRender = async () => {
    const box = $("#dupes");
    try {
      const d = await api("GET", "/api/duplicates");
      box.innerHTML = dupesHtml(d);
    } catch (e) { box.innerHTML = `<div class="empty-note">${esc(e.message)}</div>`; }
  };
  return `<div class="toolbar">${backBtn("#/", "‹ Home")}</div>
  <header class="page"><h1>🔁 Duplicates</h1><p>Things kept in more than one spot, or added twice under similar names</p></header>
  <div id="dupes"><div class="spinner"></div></div>`;
});

function dupesHtml(d) {
  const spread = d.spread.map(g => `<div class="card" style="display:flex;flex-direction:column;gap:8px">
      <div style="display:flex;gap:10px;align-items:center"><div class="thumb">${g.ingredient.image ? `<img src="${imgSrc(g.ingredient.image)}">` : "🥫"}</div>
        <b style="flex:1">${esc(g.ingredient.name)}</b><span class="muted">${g.stock.length} spots in the ${g.space}</span></div>
      ${g.stock.map(s => `<div class="row"><div class="main"><b style="font-weight:500">📍 ${esc(locPath(s.location_id))}</b>
          <small>${esc([s.container_qty, s.container].filter(Boolean).join(" "))}</small></div>${stTag(s)}
          <button class="btn small green" data-act="consolidate" data-keep="${s.id}" data-others="${g.stock.filter(o => o.id !== s.id).map(o => o.id).join(",")}">Combine here</button></div>`).join("")}
    </div>`).join("");
  const similar = d.similar.map(g => `<div class="card" style="display:flex;flex-direction:column;gap:8px">
      <span class="muted" style="font-size:.85rem">These look like the same thing:</span>
      ${g.map(i => `<div class="row"><div class="thumb">${i.image ? `<img src="${imgSrc(i.image)}">` : "🥫"}</div>
          <div class="main clickable" data-act="ing" data-id="${i.id}"><b>${esc(i.name)}</b><small>${esc(i.brand || "")}${i.archived ? " · archived" : ""}</small></div>
          <button class="btn small green" data-act="merge" data-keep="${i.id}" data-others="${g.filter(o => o.id !== i.id).map(o => o.id).join(",")}">Keep this one</button></div>`).join("")}
    </div>`).join("");
  return `<div class="section-title"><h2>Same thing, several spots</h2><span class="sub">Combining adds the levels together</span></div>
    ${spread || `<div class="empty-note">Nothing is kept in two spots of the same space.</div>`}
    <div class="section-title" style="margin-top:20px"><h2>Similar names</h2><span class="sub">Merging moves stock, history and list entries onto the one you keep</span></div>
    ${similar || `<div class="empty-note">No look-alike ingredients.</div>`}`;
}

ACT.consolidate = async el => {
  if (!await confirmBox("Combine these spots into this one? The other spots are removed and their levels added here.", { yes: "Combine" })) return;
  await act(async () => { for (const o of el.dataset.others.split(",")) await api("POST", "/api/stock/consolidate", { keep_id: +el.dataset.keep, other_id: +o }); },
    { ok: "Combined" });
};
ACT.merge = async el => {
  const keep = IX.ing.get(+el.dataset.keep);
  if (!await confirmBox(`Merge the others into “${keep.name}”? They'll be deleted after their stock and history move over.`, { yes: "Merge" })) return;
  await act(async () => { for (const o of el.dataset.others.split(",")) await api("POST", "/api/ingredients/merge", { keep_id: keep.id, other_id: +o }); },
    { ok: "Merged" });
};

// ── grocery, packing and chore lists ───────────────────────────────────────────────────────────
// A store's logo is found from the list's store, or failing that its name ("Costco run").
const STORES = [["Costco", "costco.svg", /costco/i], ["Superstore", "superstore.png", /super\s?store|\brcss\b/i],
  ["Home Depot", "home-depot.svg", /home depot/i], ["IKEA", "ikea.svg", /\bikea\b/i], ["Canadian Tire", "canadian-tire.png", /canadian tire/i]];
const GROCERY_LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20,30 L15,9 q7,-5 9,2 L28,30 Z" fill="#e0a458"/><path d="M17,14 l6,-2 M18,20 l6,-2" stroke="#b97a35" stroke-width="2"/>
  <path d="M39,30 q-4,-18 3,-23 q4,6 2,12 q5,-6 10,-5 q0,11 -9,16 Z" fill="#4aa345"/><circle cx="33" cy="24" r="8" fill="#e04a35"/><path d="M33,17 q1,-4 4,-5" stroke="#2f7a35" stroke-width="2" fill="none"/>
  <path d="M11,28 h42 l-3,30 q-.5,3 -3.500,3 h-29 q-3,0 -3.500,-3 Z" fill="#d9a566"/><path d="M11,28 h42 l-.6,6 h-40.800 Z" fill="#bf8748"/>
  <path d="M32,54 q-9,-6 -9,-11 q0,-4 4,-4 q3,0 5,3 q2,-3 5,-3 q4,0 4,4 q0,5 -9,11 Z" fill="#fff" opacity=".85"/></svg>`;
const PACKING_LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M23,17 v-7 q0,-4 4,-4 h10 q4,0 4,4 v7" fill="none" stroke="#d9dbe8" stroke-width="3.500"/>
  <rect x="7" y="16" width="50" height="38" rx="6" fill="#3f8fd0"/><path d="M7,40 h50 v8 q0,6 -6,6 h-38 q-6,0 -6,-6 Z" fill="#3279b5"/><path d="M17,16 h6 v38 h-6 Z M41,16 h6 v38 h-6 Z" fill="#8a5a33"/>
  <rect x="17.500" y="30" width="5" height="6" rx="1" fill="#f5c518"/><rect x="41.500" y="30" width="5" height="6" rx="1" fill="#f5c518"/><circle cx="16" cy="57" r="3" fill="#22223a"/><circle cx="48" cy="57" r="3" fill="#22223a"/>
  <path d="M32,24 l2,4.300 4.700,.5 -3.500,3.200 1,4.700 -4.200,-2.400 -4.200,2.400 1,-4.700 -3.500,-3.200 4.700,-.5 Z" fill="#fff" opacity=".9"/></svg>`;
const CHORES_LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M47,4 L36,32" stroke="#c98d4e" stroke-width="4" stroke-linecap="round"/><path d="M29,30 l14,5.500 -2,6 -15,-6 Z" fill="#e04a35"/>
  <path d="M26,35 l15,6 q0,10 -6,19 q-13,1 -23,-8 q9,-6 14,-17 Z" fill="#f2c14e"/><path d="M28,41 q-3,9 -9,14 M33,43 q-1,8 -6,15 M38,44 q0,8 -4,15" stroke="#c9962b" stroke-width="1.800" fill="none"/>
  <circle cx="51" cy="44" r="6" fill="#bfe3ff" opacity=".9"/><circle cx="57" cy="33" r="3.500" fill="#bfe3ff" opacity=".75"/><circle cx="49" cy="55" r="3" fill="#bfe3ff" opacity=".65"/><path d="M12,8 l2,5 5,2 -5,2 -2,5 -2,-5 -5,-2 5,-2 Z" fill="#fff"/></svg>`;
const LIST_KINDS = {
  grocery: { name: "Groceries", icon: "🛒", logo: GROCERY_LOGO, done: "In the cart", clear: "Everything's in the cart 🎉", finish: "✓ Done shopping" },
  packing: { name: "Packing", icon: "🧳", logo: PACKING_LOGO, done: "Packed", clear: "Everything's packed 🎉", finish: "✓ Done packing" },
  chores: { name: "Chores", icon: "🧹", logo: CHORES_LOGO, done: "Done", clear: "All done 🎉", finish: "✓ All done" },
};
// What kind of list it is, in the same box as the store; only groceries have a store.
const kindField = value => `<div class="store-field"><span class="clabel">Kind of list</span><div class="store-picks">${Object.entries(LIST_KINDS).map(([k, v]) =>
  `<button type="button" class="kind-pick ${k === value ? "on" : ""}" data-kind="${k}" aria-pressed="${k === value}"><span class="store-logo generic k-${k}">${v.logo}</span>${v.name}</button>`).join("")}</div>
  <input type="hidden" name="kind" value="${value}"></div>`;
document.addEventListener("click", e => {
  const b = e.target.closest(".kind-pick");
  if (!b) return;
  const form = b.closest("form");
  form.elements.kind.value = b.dataset.kind;
  $$(".kind-pick", form).forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
  form.elements.store.closest(".store-field").hidden = b.dataset.kind !== "grocery";
});

function storeLogo(l) {
  if (l.kind !== "grocery") return `<span class="store-logo generic k-${l.kind}">${LIST_KINDS[l.kind].logo}</span>`;
  const s = (l.store && STORES.find(([, , re]) => re.test(l.store))) || (!l.store && STORES.find(([, , re]) => re.test(l.name)));
  return s ? `<span class="store-logo"><img src="/static/stores/${s[1]}" alt="${s[0]}"></span>` : `<span class="store-logo generic">${GROCERY_LOGO}</span>`;
}
// The Store box, with a logo to tap for each store we know.
const storeField = (value, hidden) => `<div class="store-field" ${hidden ? "hidden" : ""}><span class="clabel">Store</span><div class="store-picks">${STORES.map(([n, f, re]) =>
  `<button type="button" class="store-pick ${re.test(value || "") ? "on" : ""}" data-store="${n}" title="${n}"><img src="/static/stores/${f}" alt="${n}"></button>`).join("")}</div>
  <input name="store" value="${esc(value || "")}" placeholder="Tap a logo, or type another store" aria-label="Store"></div>`;
document.addEventListener("click", e => {
  const b = e.target.closest(".store-pick");
  if (!b) return;
  const inp = b.closest(".store-field").querySelector("input");
  inp.value = b.classList.contains("on") ? "" : b.dataset.store;
  inp.dispatchEvent(new Event("input", { bubbles: true }));
});
document.addEventListener("input", e => {
  if (e.target.name === "store") e.target.closest(".store-field").querySelectorAll(".store-pick").forEach(b =>
    b.classList.toggle("on", STORES.find(([n]) => n === b.dataset.store)[2].test(e.target.value)));
});

const PREVIEW = 6;
function listPreview(l) {
  // What's left to buy; a finished list shows what was on it.
  const items = l.done_at ? l.items : l.items.filter(i => !i.checked);
  if (!items.length) return `<div class="lp-none">${l.items.length ? LIST_KINDS[l.kind].clear : "Nothing on it yet"}</div>`;
  const n = items.length > PREVIEW ? PREVIEW - 1 : items.length;       // the last row says how many more
  return `<div class="lp">${items.slice(0, n).map(i => {
    const ing = IX.ing.get(i.ingredient_id);
    return `<div class="${i.checked && l.done_at ? "got" : ""}"><span class="lp-pic">${ing?.image ? `<img src="${imgSrc(ing.image)}" alt="" loading="lazy">` : "•"}</span><span class="lp-t">${esc(i.text)}</span>${i.qty ? `<span class="muted">${esc(i.qty)}</span>` : ""}</div>`;
  }).join("")}${items.length > n ? `<div class="muted"><span class="lp-pic"></span>+ ${items.length - n} more</div>` : ""}</div>`;
}

const listStore = l => l.kind === "grocery" && l.store ? esc(l.store) + " · " : "";
function listCard(l) {
  const total = l.items.length, done = l.items.filter(i => i.checked).length;
  return `<button class="list-card ${l.pinned ? "pinned" : ""}" data-go="#/grocery/${l.id}">
    <div class="lc-head">${storeLogo(l)}<div><b>${l.pinned ? "📌 " : ""}${esc(l.name)}</b>
      <small>${listStore(l)}${l.saved ? `saved ${fmtDate(l.created_at)}` : l.done_at ? `finished ${fmtDate(l.done_at)}` : `started ${fmtDate(l.created_at)}`}</small></div></div>
    ${listPreview(l)}
    ${l.saved ? `<small>${plural(total, "item")}</small>` : `<div class="progress"><i style="width:${total ? done / total * 100 : 0}%"></i></div>
    <small>${done}/${total} checked</small>`}</button>`;
}

route(/^\/grocery$/, () => {
  const pinned = openLists().filter(l => l.pinned), active = openLists().filter(l => !l.pinned);
  const saved = S.lists.filter(l => l.saved).sort(byName);
  const finished = S.lists.filter(l => l.done_at);
  return `<div class="toolbar">${backBtn("#/", "‹ Home")}<span class="spacer"></span>
    <button class="btn amber" data-go="#/putaway">📦 Put away (${S.putaway.length})</button>
    <button class="btn primary" data-act="new-list">+ New list</button></div>
  <header class="page"><h1>🛒 Lists</h1><p>Groceries, packing and chores</p></header>
  ${pinned.length ? `<div class="section-title"><h2>📌 Pinned</h2><span class="sub">Lists you keep reusing</span></div>
    <div class="list-cards">${pinned.map(listCard).join("")}</div>` : ""}
  ${Object.entries(LIST_KINDS).map(([k, v]) => {
    const some = active.filter(l => l.kind === k);
    if (!some.length && k !== "grocery") return "";
    return `<div class="section-title"><h2>${v.icon} ${v.name}</h2></div>${some.length ? `<div class="list-cards">${some.map(listCard).join("")}</div>`
      : `<div class="empty-note">No open grocery lists. Start one, or add things from the pantry, Running Low or a recipe.</div>`}`;
  }).join("")}
  ${saved.length ? `<div class="section-title"><h2>💾 Saved</h2><span class="sub">Open one to start a new list from it</span></div>
    <div class="list-cards">${saved.map(listCard).join("")}</div>` : ""}
  <div style="text-align:center;margin-top:20px"><button class="btn" data-go="#/grocery/finished">🧾 Finished lists (${finished.length})</button></div>`;
});

route(/^\/grocery\/finished$/, () => {
  const finished = S.lists.filter(l => l.done_at);
  return `<div class="toolbar">${backBtn("#/grocery", "‹ Lists")}</div>
  <header class="page"><h1>🧾 Finished Lists</h1><p>Open one to look back, or use it again</p></header>
  ${finished.length ? `<div class="list-cards">${finished.map(listCard).join("")}</div>` : `<div class="empty-note">No finished lists yet.</div>`}`;
});

ACT["new-list"] = async () => { const l = await newListPrompt(); if (l) go(`/grocery/${l.id}`); };

route(/^\/grocery\/(\d+)$/, (p, id) => {
  const l = IX.list.get(+id);
  if (!l) return `<div class="empty-note">That list is gone. ${backBtn("#/grocery")}</div>`;
  const open = l.items.filter(i => !i.checked), done = l.items.filter(i => i.checked);
  const fin = !!l.done_at, K = LIST_KINDS[l.kind], shop = l.kind === "grocery";
  window.afterRender = () => wireAddItem(l);
  const lowNotOn = lowStock().filter(x => !onAnyList(x.ing.id));
  const lowCount = new Set(lowNotOn.map(x => x.ing.id)).size;
  return `<div class="toolbar">${backBtn(fin ? "#/grocery/finished" : "#/grocery", "‹ Lists")}<span class="spacer"></span>
    <button class="btn small" data-act="list-edit" data-id="${l.id}">✏️ Edit</button>
    ${!fin && !l.saved ? `<button class="btn small ${l.pinned ? "on" : ""}" data-act="list-pin" data-id="${l.id}">📌 ${l.pinned ? "Pinned" : "Pin"}</button>` : ""}
    <button class="btn small red" data-act="list-del" data-id="${l.id}">🗑️</button></div>
  <header class="page list-head">${storeLogo(l)}<h1>${l.pinned ? "📌 " : ""}${esc(l.name)}</h1>
    <p>${listStore(l)}${l.saved ? "Saved" : "Started"} ${fmtDate(l.created_at)}${fin ? ` · Finished ${fmtDate(l.done_at)}` : ""}</p></header>
  ${!fin ? `<form class="add-item" id="add-item">
      <input id="ai-text" list="ing-names" placeholder="Add an item…" autocomplete="off">
      <input id="ai-qty" class="qty" placeholder="Qty">
      <button class="btn primary">Add</button>
      <datalist id="ing-names">${!shop ? "" : S.ingredients.filter(i => !i.archived).map(i => `<option value="${esc(i.name)}">`).join("")}</datalist></form>
    ${lowCount && shop && !l.saved ? `<div><button class="btn small red" data-act="list-add-low" data-id="${l.id}">⚠️ Add ${plural(lowCount, "low item")} not on a list yet</button></div>` : ""}` : ""}
  <div class="rows">${open.map(i => checkRow(i, l.saved)).join("")}</div>
  ${!open.length && !fin ? `<div class="empty-note">${done.length ? K.clear : "Nothing on it yet."}</div>` : ""}
  ${done.length ? `<div class="section-title"><h2 style="font-size:.95rem">${K.done}</h2><span class="sub">${done.length}</span></div>
    <div class="rows">${done.map(i => checkRow(i)).join("")}</div>` : ""}
  <div class="toolbar" style="justify-content:center;margin-top:10px">
    ${l.saved ? `<button class="btn primary" data-act="list-use" data-id="${l.id}" ${l.items.length ? "" : "disabled"}>+ Start a new list from this</button>`
      : `${fin ? `<button class="btn primary" data-act="list-use" data-id="${l.id}" ${l.items.length ? "" : "disabled"}>+ Use again as a new list</button>
          <button class="btn" data-act="list-reopen" data-id="${l.id}">↩️ Reopen list</button>`
        : `${l.pinned ? "" : `<button class="btn primary" data-act="list-done" data-id="${l.id}">${K.finish}</button>`}
          ${l.pinned || !shop ? `<button class="btn" data-act="list-reset" data-id="${l.id}" ${done.length ? "" : "disabled"}>↺ Uncheck all</button>` : ""}
          ${l.pinned && shop ? `<button class="btn" data-act="list-putaway" data-id="${l.id}" ${done.length ? "" : "disabled"}>📦 Put away checked items</button>` : ""}`}
        <button class="btn" data-act="list-save" data-id="${l.id}" ${l.items.length ? "" : "disabled"} title="Keep an unticked copy to start new lists from">💾 Save to reuse</button>`}</div>`;
});

// ``plain``: on a saved list, where nothing gets ticked.
function checkRow(it, plain = false) {
  const ing = it.ingredient_id ? IX.ing.get(it.ingredient_id) : null;
  const where = ing && ing.stock.length ? ing.stock.map(s => locPath(s.location_id, { space: true })).join(" · ") : "";
  const recipe = it.recipe_id ? IX.recipe.get(it.recipe_id) : null;
  return `<div class="check-row ${it.checked ? "done" : ""}">
    ${plain ? `<span class="muted">•</span>` : `<button class="box" data-act="check" data-id="${it.id}" data-checked="${it.checked}" aria-label="${it.checked ? "Untick" : "Tick"} ${esc(it.text)}">${it.checked ? "✓" : ""}</button>`}
    ${ing ? `<div class="thumb" data-act="ing" data-id="${ing.id}" style="cursor:pointer">${ing.image ? `<img src="${imgSrc(ing.image)}">` : emojiFor(ing)}</div>` : ""}
    <div class="main"><b>${esc(it.text)}</b>${it.qty ? ` <span class="muted">· ${esc(it.qty)}</span>` : ""}
      <small style="display:block">${it.source !== "manual" ? `<span class="src ${esc(it.source)}">${esc(it.source)}</span> ` : ""}${recipe ? `for ${esc(recipe.title)} ` : ""}${esc(where)}</small></div>
    <button class="icon-btn" data-act="item-del" data-id="${it.id}" title="Remove">✕</button></div>`;
}

function wireAddItem(l) {
  const f = $("#add-item");
  if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault();
    const text = $("#ai-text").value.trim(), qty = $("#ai-qty").value.trim();
    if (!text) return;
    const ing = l.kind === "grocery" && S.ingredients.find(i => i.name.toLowerCase() === text.toLowerCase());
    const src = ing ? (ing.stock.some(s => s.space === "pantry") ? "pantry" : ing.stock.length ? "kitchen" : "manual") : "manual";
    await act(() => api("POST", `/api/lists/${l.id}/items`, { text, qty, ingredient_id: ing ? ing.id : null, source: src }));
    $("#ai-text").focus();
  };
}

ACT.check = async el => {
  const r = await act(() => api("PATCH", `/api/items/${el.dataset.id}`, { checked: el.dataset.checked !== "1" }));
  if (r && r.ask_putaway && r.ingredient_id) {
    const ing = IX.ing.get(r.ingredient_id);
    toast(`Got ${ing ? ing.name : r.text}. Add it to the put-away list?`, {
      actions: [{ label: "📦 Yes", cls: "amber", run: () => act(() => api("POST", "/api/putaway", { entries: [{ ingredient_id: r.ingredient_id, qty: r.qty, list_id: r.list_id }] }), { ok: "Added to put-away" }) },
                { label: "No" }] });
  }
};
ACT["item-del"] = el => act(() => api("DELETE", `/api/items/${el.dataset.id}`));
ACT["list-pin"] = el => act(() => api("PATCH", `/api/lists/${el.dataset.id}`, { pinned: !IX.list.get(+el.dataset.id).pinned }));
ACT["list-reset"] = el => act(() => api("POST", `/api/lists/${el.dataset.id}/reset`));
ACT["list-reopen"] = el => act(() => api("PATCH", `/api/lists/${el.dataset.id}`, { done: false }));
ACT["list-use"] = async el => {
  const l = IX.list.get(+el.dataset.id);
  const v = await promptBox(`New list from “${l.name}”`, [{ name: "name", label: "Name", value: l.name }], { submit: "Create" });
  if (!v) return;
  const made = await act(() => api("POST", `/api/lists/${l.id}/copy`, v));
  go(`/grocery/${made.id}`);
};
// Keeps an unticked copy; this list carries on as it is.
ACT["list-save"] = async el => {
  const l = IX.list.get(+el.dataset.id);
  const old = S.lists.find(x => x.saved && x.kind === l.kind && x.name.trim().toLowerCase() === l.name.trim().toLowerCase());
  if (old && !await confirmBox(`You already have a saved “${old.name}” with ${plural(old.items.length, "item")}. Replace it with this one (${plural(l.items.length, "item")})?`, { yes: "Replace" })) return;
  const made = await act(() => api("POST", `/api/lists/${l.id}/copy`, { saved: true, replace: old?.id }));
  toast(`Saved “${made.name}”. It's under Saved on the Lists page.`, { actions: [{ label: "Open", run: () => go(`/grocery/${made.id}`) }] });
};
ACT["list-edit"] = async el => {
  const l = IX.list.get(+el.dataset.id);
  const v = await promptBox("Edit list", [{ name: "kind", type: "kind", value: l.kind }, { name: "name", label: "Name", value: l.name }, { name: "store", type: "store", value: l.store, hidden: l.kind !== "grocery" }]);
  if (v) act(() => api("PATCH", `/api/lists/${l.id}`, v));
};
ACT["list-del"] = async el => {
  const l = IX.list.get(+el.dataset.id);
  if (!await confirmBox(`Delete “${l.name}”? Purchases already logged from it stay in each ingredient's history.`, { yes: "Delete", danger: true })) return;
  await act(() => api("DELETE", `/api/lists/${l.id}`));
  go(l.done_at ? "/grocery/finished" : "/grocery");
};
ACT["list-add-low"] = el => {
  const seen = new Set();
  const items = lowStock().filter(x => !onAnyList(x.ing.id) && !seen.has(x.ing.id) && seen.add(x.ing.id))
    .map(x => ({ ingredient_id: x.ing.id, source: x.st.space }));
  act(async () => { for (const it of items) await api("POST", `/api/lists/${el.dataset.id}/items`, it); }, { ok: `Added ${plural(items.length, "item")}` });
};

async function offerPutaway(candidates, listId) {
  if (!candidates.length) return;
  const names = candidates.map(c => IX.ing.get(c.ingredient_id)?.name || c.text);
  if (await confirmBox(`Add ${plural(candidates.length, "item")} to the put-away list? (${names.slice(0, 6).join(", ")}${names.length > 6 ? "…" : ""})`, { yes: "📦 Add to put-away", no: "Not now" })) {
    await act(() => api("POST", "/api/putaway", { entries: candidates.map(c => ({ ingredient_id: c.ingredient_id, qty: c.qty, list_id: listId })) }),
      { ok: "Added to put-away" });
  }
}

ACT["list-done"] = async el => {
  const l = IX.list.get(+el.dataset.id);
  const left = l.items.filter(i => !i.checked).length;
  if (!await confirmBox(left ? `${plural(left, "item")} not checked. Finish the list anyway?` : `Finish “${l.name}”?`, { yes: "✓ Finish" })) return;
  const r = await act(() => api("PATCH", `/api/lists/${l.id}`, { done: true }));
  await offerPutaway(r.putaway_candidates || [], l.id);
  go("/grocery");
};
ACT["list-putaway"] = el => {
  const l = IX.list.get(+el.dataset.id);
  const queued = new Set(S.putaway.map(p => p.ingredient_id));
  offerPutaway(l.items.filter(i => i.checked && i.ingredient_id && !queued.has(i.ingredient_id))
    .map(i => ({ ingredient_id: i.ingredient_id, qty: i.qty, text: i.text })), l.id);
};

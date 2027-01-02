"use strict";
// ── Recipe book: browse/import, collections, ratings, have/missing ingredients ──

const RCACHE = new Map();          // recipe id -> full recipe (lines, directions)
const RSEL = new Map();
// A line that names a section ("# Earl Grey Buttercream") rather than a step or an ingredient.
const isHead = l => l.startsWith("# ");
const RFETCHED = new Set();            // recipe id -> Set of selected line indexes

// Status of one recipe line given its matched ingredient id.
function lineStatus(iid) {
  if (!iid) return { cls: "untracked", label: "not tracked" };
  const ing = IX.ing.get(iid);
  if (!ing) return { cls: "untracked", label: "not tracked" };
  const lvl = bestLevel(ing);
  const where = ing.stock.length ? locPath(ing.stock.reduce((a, b) => (b.level > a.level ? b : a)).location_id) : "";
  if (lvl == null) return { cls: "out", label: `${ing.name}: not stocked`, ing };
  if (lvl === 0) return { cls: "out", label: `${ing.name}: out · ${where}`, ing };
  if (lvl <= 2) return { cls: "low", label: `${ing.name}: ${lvl * 10}% left · ${where}`, ing };
  return { cls: "have", label: `${ing.name}: ${lvl * 10}% · ${where}`, ing };
}

function haveBar(lineIds) {
  const n = lineIds.length || 1;
  const c = { have: 0, low: 0, out: 0 };
  for (const id of lineIds) { const s = lineStatus(id).cls; if (s in c) c[s]++; }
  return `<div class="have-bar" title="${c.have} in stock · ${c.low} low · ${c.out} missing">
    <i style="width:${c.have / n * 100}%;background:var(--green)"></i><i style="width:${c.low / n * 100}%;background:var(--amber)"></i>
    <i style="width:${c.out / n * 100}%;background:var(--red)"></i></div>`;
}
const stars = (n, big) => `<span class="stars ${big ? "big" : ""}">${[1, 2, 3, 4, 5].map(i =>
  big ? `<button data-act="rate" data-n="${i}" class="${i <= n ? "" : "off"}">★</button>` : `<span class="${i <= n ? "" : "off"}">★</span>`).join("")}</span>`;

// [name, normal direction, reversed, value (null = always last), biggest first?]
const RECIPE_SORTS = {
  name: ["Name", "A–Z", "Z–A", null, false],
  rating: ["Rating", "Highest first", "Lowest first", r => r.rating || null, true],
  recent: ["Date added", "Newest first", "Oldest first", r => r.created_at, true],
  times: ["Times made", "Most first", "Least first", r => r.made || 0, true],
  made: ["Last made", "Latest first", "Longest ago first", r => r.last_made || null, true],
  ready: ["Missing ingredients", "Fewest first", "Most first", r => missing(r), false],
};
function sortRecipes(list) {
  const [, , , val, desc] = RECIPE_SORTS[UI.recipeSort], az = (a, b) => a.title.localeCompare(b.title);
  if (!val) return list.sort((a, b) => (UI.recipeRev ? az(b, a) : az(a, b)));
  const dir = desc !== UI.recipeRev ? -1 : 1;
  return list.sort((a, b) => {
    const x = val(a), y = val(b);
    if (x === null || y === null) return (x === null) - (y === null) || az(a, b);
    return (x < y ? -dir : x > y ? dir : 0) || az(a, b);
  });
}

// ── book ────────────────────────────────────────────────────────────────────
route(/^\/recipes$/, () => {
  let list = S.recipes.filter(r => !UI.recipeCol || r.collections.includes(UI.recipeCol));
  const q = UI.recipeQ.trim().toLowerCase();
  if (q) list = list.filter(r => r.title.toLowerCase().includes(q));
  sortRecipes(list);
  window.afterRender = () => {
    const i = $("#rq");
    if (i) i.oninput = () => { UI.recipeQ = i.value; const pos = i.selectionStart; render(); const j = $("#rq"); j.focus(); j.setSelectionRange(pos, pos); };
  };
  return `<div class="toolbar">${backBtn("#/", "‹ Home")}<span class="spacer"></span>
    <button class="btn" data-go="#/dinner">🍲 What's for dinner?</button>
    <button class="btn" data-go="#/cooked">🍽️ History</button>
    <button class="btn primary" data-act="recipe-add">+ Add recipe</button></div>
  <header class="page"><h1>📖 Recipes</h1><p>Your recipe book</p></header>
  <div class="chips">
    <button class="chip ${!UI.recipeCol ? "on" : ""}" data-act="rcol" data-id="0">All (${S.recipes.length})</button>
    ${S.recipe_collections.map(c => `<button class="chip ${UI.recipeCol === c.id ? "on" : ""}" data-act="rcol" data-id="${c.id}">${esc(c.name)} (${S.recipes.filter(r => r.collections.includes(c.id)).length})</button>`).join("")}
    <button class="chip" data-act="rcol-manage" title="Add, rename or remove collections">⚙️</button></div>
  <div class="toolbar"><input id="rq" type="search" placeholder="Filter recipes…" value="${esc(UI.recipeQ)}" style="flex:1;min-width:150px">
    <select id="rsort" data-act-change="rsort" style="width:auto" aria-label="Sort by">
      ${Object.entries(RECIPE_SORTS).map(([k, [l]]) => `<option value="${k}" ${UI.recipeSort === k ? "selected" : ""}>${l}</option>`).join("")}</select>
    <button class="btn" data-act="rsort-flip" title="Reverse the order">⇅ ${RECIPE_SORTS[UI.recipeSort][UI.recipeRev ? 2 : 1]}</button></div>
  ${list.length ? `<div class="recipe-grid">${list.map(r => `<button class="recipe-card" data-go="#/recipes/${r.id}">
      <div class="img">${r.image ? `<img src="${imgSrc(r.image)}" alt="" loading="lazy">` : "🍽️"}</div>
      <div class="body"><b>${esc(r.title)}</b>${stars(r.rating)}
        ${haveBar(r.line_ids)}<small>${haveText(r)}${r.total_time ? ` · ${esc(r.total_time)}` : ""}${r.made ? ` · made ${r.made}×` : ""}</small></div></button>`).join("")}</div>`
    : `<div class="empty-note">${S.recipes.length ? "No recipes match." : "No recipes yet. Add one from a website, bring them over from Paprika, paste one in, or browse TheMealDB."}</div>`}`;
});

function haveText(r) {
  const tracked = r.line_ids.filter(Boolean).length, miss = missing(r);
  if (!tracked) return "No ingredients tracked";
  return miss ? `${miss} of ${tracked} tracked missing` : `Have all ${tracked} tracked`;
}
const missing = r => r.line_ids.filter(id => ["out", "low"].includes(lineStatus(id).cls)).length;

ACT.rcol = el => { UI.recipeCol = +el.dataset.id; render(); };
document.addEventListener("change", e => {
  if (e.target.id === "rsort") { UI.recipeSort = e.target.value; UI.recipeRev = false; render(); }
});
ACT["rsort-flip"] = () => { UI.recipeRev = !UI.recipeRev; render(); };

ACT["rcol-manage"] = () => {
  const m = openModal("");
  const draw = () => {
    m.el.innerHTML = `<h2>Recipe collections</h2>
      <div class="rows">${S.recipe_collections.map(c => `<div class="row"><div class="main"><b>${esc(c.name)}</b></div>
        <button class="icon-btn" data-ren="${c.id}">✏️</button><button class="icon-btn" data-del="${c.id}">🗑️</button></div>`).join("")}</div>
      <form class="add-item"><input placeholder="New collection, e.g. Soups"><button class="btn primary">Add</button></form>`;
  };
  m.rerender = draw;
  m.el.addEventListener("submit", e => {
    e.preventDefault();
    const name = $("input", e.target).value.trim();
    if (name) act(() => api("POST", "/api/recipe-collections", { name }));
  });
  m.el.addEventListener("click", async e => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.ren) {
      const c = S.recipe_collections.find(c => c.id === +t.dataset.ren);
      const v = await promptBox("Rename collection", [{ name: "name", label: "Name", value: c.name }]);
      if (v) act(() => api("PATCH", `/api/recipe-collections/${c.id}`, v));
    }
    if (t.dataset.del && await confirmBox("Delete this collection? (Its recipes stay in the book.)", { yes: "Delete", danger: true })) {
      if (UI.recipeCol === +t.dataset.del) UI.recipeCol = 0;
      act(() => api("DELETE", `/api/recipe-collections/${t.dataset.del}`));
    }
  });
  draw();
};

// ── one recipe ──────────────────────────────────────────────────────────────
async function loadRecipe(id) {
  const r = await api("GET", `/api/recipes/${id}`);
  RCACHE.set(id, r);
  return r;
}

// Where it came from: a link if it's a web address, otherwise words ("Grandma", a cookbook).
function sourceHtml(src) {
  if (!src) return "";
  let html = `Source: ${esc(src)}`;
  if (/^(https?:\/\/|www\.)\S+$/i.test(src)) try {
    const u = new URL(/^www\./i.test(src) ? `https://${src}` : src);
    html = `<a href="${esc(u.href)}" target="_blank" rel="noopener">${esc(u.hostname)} ↗</a>`;
  } catch (_) { /* not a real address: show it as text */ }
  return `<p class="muted" style="margin-top:6px;font-size:.85rem">${html}</p>`;
}

// The full recipe if it's loaded, undefined while it's being fetched, null if it's gone.
function recipeFor(id) {
  const summary = IX.recipe.get(id);
  if (!summary) return null;
  const r = RCACHE.get(id);
  // Line matches can change when ingredients are added, so refetch if the snapshot disagrees.
  const sig = id + ":" + JSON.stringify(summary.line_ids);
  if ((!r || JSON.stringify(r.line_ids) !== JSON.stringify(summary.line_ids)) && !RFETCHED.has(sig)) {
    RFETCHED.add(sig);   // fetch once per change, never loop
    loadRecipe(id).then(() => { if (curRecipeId() === id) render(); }).catch(e => toast(e.message, { err: true }));
  }
  return r;
}

route(/^\/recipes\/(\d+)$/, (p, idStr) => {
  const id = +idStr, r = recipeFor(id), summary = IX.recipe.get(id);
  if (r === null) return `<div class="empty-note">That recipe is gone. ${backBtn("#/recipes")}</div>`;
  if (!r) return `<div class="spinner"></div>`;
  const st = cookState(id);
  const sel = RSEL.get(id) || new Set();
  RSEL.set(id, sel);
  const lines = r.ingredients.map((text, i) => {
    if (isHead(text)) return `<h3 class="sec-head">${esc(text.slice(2))}</h3>`;
    const s = lineStatus(summary.line_ids[i] ?? r.line_ids[i]);
    return `<label class="ing-line ${s.cls}"><input type="checkbox" data-line="${i}" ${sel.has(i) ? "checked" : ""}>
      <span class="txt">${amountHtml(text, id)}<span class="st">${esc(s.label)}</span></span>
      <button class="icon-btn" data-act="rlink" data-i="${i}" title="Link to an ingredient">🔗</button></label>`;
  }).join("");
  window.afterRender = () => {
    $$("[data-line]").forEach(cb => cb.onchange = () => { cb.checked ? sel.add(+cb.dataset.line) : sel.delete(+cb.dataset.line); render(); });
    $$(".directions li").forEach((li, i) => li.onclick = e => { if (isHead(r.directions[i]) || e.target.closest(".unit-pick")) return; const s = cookState(id); s.steps = flip(s.steps, i); saveCook(id, s); render(); });
  };
  return `<div class="toolbar">${backBtn("#/recipes", "‹ Recipes")}<span class="spacer"></span>
    <button class="btn small" data-act="recipe-edit" data-id="${id}">✏️ Edit</button>
    <button class="btn small red" data-act="recipe-del" data-id="${id}">🗑️</button></div>
  <div class="recipe-hero"><div class="img">${r.image ? `<img src="${imgSrc(r.image)}" alt="">` : "🍽️"}</div>
    <div><h1>${esc(r.title)}</h1>${stars(r.rating, true)}<div>${madeLine(summary)}</div>
      <div class="meta">${[["Serves", r.servings], ["Prep", r.prep_time], ["Cook", r.cook_time], ["Total", r.total_time]]
        .filter(([, v]) => v).map(([k, v]) => `<span>${k}: <b style="color:var(--text)">${esc(v)}</b></span>`).join("")}</div>
      ${r.description ? `<p style="font-size:.9rem;line-height:1.45;color:#c8c8d8">${esc(r.description)}</p>` : ""}
      ${sourceHtml(r.source_url)}
      <div class="chips" style="margin-top:10px">${S.recipe_collections.map(c =>
        `<button class="chip ${r.collections.includes(c.id) ? "on" : ""}" data-act="rtogglecol" data-id="${c.id}">${esc(c.name)}</button>`).join("")}</div>
    </div></div>
  <div class="recipe-go"><button class="btn primary" data-go="#/recipes/${id}/cook">👩‍🍳 Cooking mode</button>
    <button class="btn green" data-act="made" data-id="${id}">🍽️ I made this</button>
    <button class="btn" data-act="plan-recipe" data-id="${id}">📅 Plan it</button></div>
  <div class="recipe-cols">
    <div><div class="section-title"><h2>Ingredients</h2></div>
      ${scaleControls(id, r.servings)}
      <div class="legend" style="margin:8px 0"><span><i style="background:var(--green)"></i>have</span><span><i style="background:var(--amber)"></i>low</span>
        <span><i style="background:var(--red)"></i>out</span><span><i style="background:var(--border)"></i>not tracked</span></div>
      <div class="toolbar" style="margin-bottom:8px">
        <button class="btn small" data-act="rsel-missing">Select missing</button>
        <button class="btn small" data-act="rsel-none" ${sel.size ? "" : "disabled"}>Clear</button>
        <button class="btn small blue" data-act="rsel-add" ${sel.size ? "" : "disabled"}>🛒 Add ${sel.size || ""} to list</button></div>
      ${lines || `<p class="muted">No ingredients listed.</p>`}</div>
    <div><div class="section-title"><h2>Directions</h2><span class="sub">tap a step to cross it off</span></div>
      <ol class="directions" style="margin-top:10px">${r.directions.map((d, i) => isHead(d) ? `<li class="sec-head">${esc(d.slice(2))}</li>` : `<li class="${st.steps.includes(i) ? "done" : ""}"><span>${amountHtml(d, id, true)}</span></li>`).join("")}</ol>
      ${r.notes ? `<div class="section-title" style="margin-top:16px"><h2>Notes</h2></div><p style="white-space:pre-wrap;line-height:1.5;margin-top:8px">${esc(r.notes)}</p>` : ""}
      <div id="made-log" style="margin-top:18px">${madeSection(id)}</div></div>
  </div>`;
});

const curRecipeId = () => +(location.hash.match(/recipes\/(\d+)/) || [])[1];

ACT.rate = el => {
  const id = curRecipeId(), r = RCACHE.get(id);
  const n = +el.dataset.n === r.rating ? 0 : +el.dataset.n;     // tap the same star again to clear
  act(async () => { RCACHE.set(id, await api("PATCH", `/api/recipes/${id}`, { rating: n })); });
};
ACT.rtogglecol = el => {
  const id = curRecipeId(), r = RCACHE.get(id), c = +el.dataset.id;
  const cols = r.collections.includes(c) ? r.collections.filter(x => x !== c) : [...r.collections, c];
  act(async () => { RCACHE.set(id, await api("PATCH", `/api/recipes/${id}`, { collections: cols })); });
};
ACT["rsel-missing"] = () => {
  const id = curRecipeId(), r = RCACHE.get(id), sel = RSEL.get(id);
  r.line_ids.forEach((iid, i) => { if (["out", "low"].includes(lineStatus(iid).cls)) sel.add(i); });
  if (!sel.size) toast("Nothing tracked is missing. Untracked lines can be ticked by hand.");
  render();
};
ACT["rsel-none"] = () => { RSEL.get(curRecipeId()).clear(); render(); };
ACT["rsel-add"] = () => {
  const id = curRecipeId(), r = RCACHE.get(id), sel = RSEL.get(id);
  const items = [...sel].sort((a, b) => a - b).map(i => {
    const iid = r.line_ids[i];
    return iid ? { ingredient_id: iid, source: "recipe", recipe_id: id } : { text: amountText(r.ingredients[i], amountOpts(id)).text, source: "recipe", recipe_id: id };
  });
  addToGrocery(items, { title: `Add ${plural(items.length, "ingredient")} from ${r.title} to…` });
  sel.clear();
};

// Link a recipe line to an ingredient (or mark it untracked / back to automatic).
ACT.rlink = el => {
  const id = curRecipeId(), r = RCACHE.get(id), i = +el.dataset.i;
  const m = openModal(`<h2>Link “${esc(r.ingredients[i])}”</h2>
    <input id="lq" type="search" placeholder="Search your ingredients…" autocomplete="off">
    <div class="rows" id="lres" style="max-height:45vh;overflow:auto"></div>
    <div class="actions"><button class="btn small" data-auto>Auto-match</button><button class="btn small" data-none>Don't track this line</button></div>`);
  const save = links => act(async () => { RCACHE.set(id, await api("PATCH", `/api/recipes/${id}`, { links })); closeModal(m); });
  const draw = () => {
    const q = $("#lq", m.el).value.trim().toLowerCase();
    const list = S.ingredients.filter(x => !q || x.name.toLowerCase().includes(q)).slice(0, 40);
    $("#lres", m.el).innerHTML = list.map(x => `<button class="row clickable" data-pick="${x.id}" style="text-align:left">
      <div class="thumb">${x.image ? `<img src="${imgSrc(x.image)}">` : emojiFor(x)}</div><div class="main"><b>${esc(x.name)}</b></div></button>`).join("");
  };
  $("#lq", m.el).oninput = draw;
  // Pre-fill the search with the last word of the line, which is usually the ingredient.
  $("#lq", m.el).value = (r.ingredients[i].replace(/\(.*?\)|,.*$/g, "").trim().split(/\s+/).pop() || "").toLowerCase();
  draw();
  m.el.addEventListener("click", e => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.pick) save({ ...r.links, [i]: +t.dataset.pick });
    if ("none" in t.dataset) save({ ...r.links, [i]: 0 });
    if ("auto" in t.dataset) { const l = { ...r.links }; delete l[i]; save(l); }
  });
};

ACT["recipe-del"] = async el => {
  const r = IX.recipe.get(+el.dataset.id);
  if (!await confirmBox(`Delete “${r.title}”?`, { yes: "Delete", danger: true })) return;
  await act(() => api("DELETE", `/api/recipes/${r.id}`));
  go("/recipes");
};
ACT["recipe-edit"] = el => recipeEditor(RCACHE.get(+el.dataset.id));

// ── adding: URL / photo / paste / browse / blank ────────────────────────────────────
ACT["recipe-add"] = () => {
  const m = openModal(`<h2>Add a recipe</h2>
    <form id="rurl" class="add-item"><input type="url" placeholder="Paste a recipe link: https://…" required><button class="btn primary">Import</button></form>
    <div class="rows">
      <button class="row clickable" data-photo style="text-align:left"><div class="thumb">📷</div><div class="main"><b>From a photo</b><small>Photograph a cookbook page or recipe card, or choose a picture you have</small></div></button>
      <label class="row clickable" style="text-align:left"><div class="thumb">🌶️</div><div class="main"><b>Import from Paprika</b><small>Choose a .paprikarecipes export. Photos, ratings and categories come too</small></div><input type="file" data-paprika hidden></label>
      <button class="row clickable" data-browse style="text-align:left"><div class="thumb">🌍</div><div class="main"><b>Browse recipes</b><small>Search TheMealDB's free recipe collection</small></div></button>
      <button class="row clickable" data-paste style="text-align:left"><div class="thumb">📋</div><div class="main"><b>Paste recipe text</b><small>For sites that block importing: copy the recipe from your browser</small></div></button>
      <button class="row clickable" data-blank style="text-align:left"><div class="thumb">✍️</div><div class="main"><b>Type it in</b><small>Start from a blank recipe</small></div></button>
    </div>`);
  $("[data-paprika]", m.el).onchange = e => { const f = e.target.files[0]; if (f) { closeModal(m); importPaprika(f); } };
  $("#rurl", m.el).onsubmit = async e => {
    e.preventDefault();
    const btn = $("button", e.target), url = $("input", e.target).value.trim();
    btn.disabled = true; btn.innerHTML = `<span class="spinner small"></span>`;
    try {
      const draft = await api("POST", "/api/recipes/parse-url", { url });
      closeModal(m);
      recipeEditor(draft);
    } catch (err) {
      toast(err.message, { err: true, ms: 7000 });
      btn.disabled = false; btn.textContent = "Import";
    }
  };
  m.el.addEventListener("click", e => {
    const t = e.target.closest("button");
    if (!t) return;
    if ("browse" in t.dataset) { closeModal(m); browseRecipes(); }
    if ("photo" in t.dataset) { closeModal(m); photoRecipe(); }
    if ("paste" in t.dataset) { closeModal(m); pasteRecipe(); }
    if ("blank" in t.dataset) { closeModal(m); recipeEditor({ title: "", ingredients: [], directions: [], collections: UI.recipeCol ? [UI.recipeCol] : [] }); }
  });
  setTimeout(() => $("#rurl input", m.el).focus(), 50);
};

// Upload a Paprika export, then watch the server work through it.
async function importPaprika(file) {
  if (!S.user && !await logIn()) return;        // before sending a big file
  let open = true;
  const m = openModal(`<h2>🌶️ Importing from Paprika</h2><div id="pap"></div>`, { onClose: () => { open = false; } });
  const show = html => { if (open) $("#pap", m.el).innerHTML = html; };
  show(`<p>Uploading ${esc(file.name)} (${(file.size / 1048576).toFixed(1)} MB)…</p><div class="spinner"></div>`);
  try {
    const fd = new FormData();
    fd.append("file", file);
    let j = await api("POST", "/api/recipes/import-paprika", fd);
    while (j.state === "running") {
      show(`<p>${j.total ? `Recipe ${Math.min(j.done + 1, j.total)} of ${j.total}` : "Reading the file…"}</p>
        <div class="progress"><i style="width:${j.total ? j.done / j.total * 100 : 0}%"></i></div>
        <p class="muted" style="font-size:.85rem;margin-top:8px">You can close this. It carries on in the background.</p>`);
      await new Promise(r => setTimeout(r, 1000));
      const { state, error, ...rest } = await fetch(`/api/recipes/import-paprika/${j.id}`).then(r => r.json());
      if (!state) throw new Error(error || "The import stopped");
      j = { state, error_text: error, ...rest };
    }
    if (j.state === "failed") throw new Error(j.error_text || j.error);
    await refresh();
    show(`<p><b>${plural(j.added, "recipe")} added.</b>${j.skipped ? ` ${j.skipped} already here, skipped.` : ""}</p>
      ${j.no_photo ? `<p class="muted">${plural(j.no_photo, "photo")} couldn't be read.</p>` : ""}
      ${j.failed.length ? `<p style="color:#ff8a80">Couldn't read: ${j.failed.map(esc).join(", ")}</p>` : ""}
      <div class="actions"><button class="btn primary" data-ok>Done</button></div>`);
    if (open) $("[data-ok]", m.el).onclick = () => closeModal(m); else toast(`Paprika import: ${plural(j.added, "recipe")} added`);
  } catch (err) {
    show(`<p style="color:#ff8a80">${esc(err.message)}</p>`);
    if (!open) toast(err.message, { err: true });
  }
}

// Shrink a photo before sending it, so a phone's 12 MP shots upload quickly.
async function shrinkPhoto(file, edge = 2200) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);      // see-through screenshots
    g.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || file), "image/jpeg", .88));
  } catch (_) { return file; }        // a format this browser can't draw: let the server try
  finally { URL.revokeObjectURL(url); }
}

// Photograph or choose the page(s) of a recipe and have the server read the text.
async function photoRecipe() {
  if (!S.user && !await logIn()) return;        // before taking any photos
  const MAX = 6, pages = [];                    // [{blob, url}]
  let open = true, busy = false, handed = false;
  const m = openModal(`<h2>📷 Recipe from a photo</h2>
    <p class="muted" style="font-size:.85rem">Fill the frame with just the one recipe, flat and well lit. If it runs over several pages, add them all. Print works best; handwriting is hit and miss.</p>
    <div class="photo-pages" id="ppages"></div>
    <div class="photo-add"><label class="btn">📷 Take a photo<input type="file" accept="image/*" capture="environment" hidden></label>
      <label class="btn">🖼️ Choose photos<input type="file" accept="image/*" multiple hidden></label></div>
    <div class="actions"><button class="btn" data-cancel>Cancel</button><button class="btn primary" data-read>Read recipe ›</button></div>`,
    { onClose: () => { open = false; if (!handed) pages.forEach(p => URL.revokeObjectURL(p.url)); } });
  const read = $("[data-read]", m.el);
  const draw = () => {
    $("#ppages", m.el).innerHTML = pages.map((p, i) => `<div class="photo-page"><img src="${p.url}" alt="Page ${i + 1}">
      ${busy ? "" : `<button data-drop="${i}" aria-label="Remove page ${i + 1}">✕</button>`}</div>`).join("");
    $(".photo-add", m.el).hidden = busy || pages.length >= MAX;
    read.disabled = busy || !pages.length;
    read.innerHTML = busy ? `<span class="spinner small"></span> Reading…` : "Read recipe ›";
  };
  m.el.addEventListener("change", async e => {
    const files = [...e.target.files];
    e.target.value = "";                        // so the same photo can be picked again
    if (files.length > MAX - pages.length) toast(`Only ${MAX} photos at a time`, { err: true });
    for (const f of files) {
      const blob = await shrinkPhoto(f);
      if (!open) return;
      if (!busy && pages.length < MAX) { pages.push({ blob, url: URL.createObjectURL(blob) }); draw(); }
    }
  });
  m.el.addEventListener("click", e => {
    const d = e.target.closest("[data-drop]");
    if (d && !busy) { URL.revokeObjectURL(pages.splice(+d.dataset.drop, 1)[0].url); draw(); }
  });
  $("[data-cancel]", m.el).onclick = () => closeModal(m);
  read.onclick = async () => {
    busy = true; draw();
    const fd = new FormData();
    pages.forEach((p, i) => fd.append("file", p.blob, `page${i + 1}.jpg`));
    try {
      const draft = await api("POST", "/api/recipes/parse-photo", fd);
      if (!open) return;                        // cancelled while it was reading
      handed = true;                            // the editor shows them for checking
      closeModal(m);
      recipeEditor({ ...draft, photos: pages.map(p => p.url), collections: UI.recipeCol ? [UI.recipeCol] : [] });
    } catch (err) {
      if (!open) return;
      toast(err.message, { err: true, ms: 7000 });
      busy = false; draw();
    }
  };
  draw();
}

function pasteRecipe() {
  const m = openModal(`<h2>Paste a recipe</h2>
    <p class="muted" style="font-size:.85rem">Copy the whole recipe (title, ingredients and steps) from the page and paste it here. Headings like “Ingredients” and “Instructions” help it split things up; you can fix anything on the next screen.</p>
    <label class="field">Source (optional)<input id="psrc" placeholder="A link, a cookbook, or whose recipe it is"></label>
    <textarea id="ptext" rows="14" placeholder="Banana Bread&#10;Ingredients&#10;3 ripe bananas&#10;…&#10;Instructions&#10;1. Preheat the oven…"></textarea>
    <div class="actions"><button class="btn" data-cancel>Cancel</button><button class="btn primary" data-go-parse>Next ›</button></div>`, { wide: true });
  $("[data-cancel]", m.el).onclick = () => closeModal(m);
  $("[data-go-parse]", m.el).onclick = async () => {
    try {
      const draft = await api("POST", "/api/recipes/parse-text", { text: $("#ptext", m.el).value });
      draft.source_url = $("#psrc", m.el).value.trim();
      closeModal(m);
      recipeEditor(draft);
    } catch (e) { toast(e.message, { err: true }); }
  };
}

function browseRecipes() {
  const m = openModal(`<h2>Browse recipes</h2>
    <form class="add-item"><input type="search" placeholder="e.g. curry, pancakes, salmon" required><button class="btn primary">Search</button></form>
    <div id="bres"></div>`, { wide: true });
  let results = [];
  $("form", m.el).onsubmit = async e => {
    e.preventDefault();
    const box = $("#bres", m.el);
    box.innerHTML = `<div class="spinner"></div>`;
    try {
      results = await api("GET", `/api/recipes/browse?q=${encodeURIComponent($("input", e.target).value)}`);
      box.innerHTML = results.length ? `<div class="recipe-grid">${results.map((r, i) => `<button class="recipe-card" data-i="${i}">
          <div class="img">${r.image_url ? `<img src="${esc(r.image_url)}/preview" alt="" loading="lazy">` : "🍽️"}</div>
          <div class="body"><b>${esc(r.title)}</b><small>${esc(r.description)} · ${r.ingredients.length} ingredients</small></div></button>`).join("")}</div>`
        : `<div class="empty-note">Nothing found. TheMealDB is small, so try a broader word.</div>`;
    } catch (err) { box.innerHTML = `<div class="empty-note">${esc(err.message)}</div>`; }
  };
  m.el.addEventListener("click", e => {
    const c = e.target.closest("[data-i]");
    if (!c) return;
    const d = results[+c.dataset.i];
    closeModal(m);
    recipeEditor(d);
  });
  setTimeout(() => $("input", m.el).focus(), 50);
}

// ── editor (new, imported draft, or existing) ───────────────────────────────
function recipeEditor(r) {
  const isNew = !r.id;
  // An import comes with guesses at where it belongs.
  const guessed = isNew ? S.recipe_collections.filter(c => r.categories?.includes(c.name)).map(c => c.id) : [];
  const cols = new Set([...(r.collections || []), ...guessed]);
  const m = openModal(`<h2>${isNew ? (r.title ? "Check the import" : "New recipe") : "Edit recipe"}</h2>
    ${r.photos ? `<div class="photo-check"><div class="photo-pages">${r.photos.map((u, i) => `<a href="${u}" target="_blank" class="photo-page"><img src="${u}" alt="Page ${i + 1}"></a>`).join("")}</div>
      <p>Compare this with your photo, amounts especially. Tap a photo to enlarge it.</p>
      ${r.check?.length ? `<b>Worth a look:</b><ul>${r.check.map(c => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}</div>` : ""}
    <label class="field">Title<input name="title" value="${esc(r.title)}"></label>
    <div class="grid2"><label class="field">Serves<input name="servings" value="${esc(r.servings || "")}"></label>
      <label class="field">Total time<input name="total_time" value="${esc(r.total_time || "")}" placeholder="45 min"></label>
      <label class="field">Prep<input name="prep_time" value="${esc(r.prep_time || "")}"></label>
      <label class="field">Cook<input name="cook_time" value="${esc(r.cook_time || "")}"></label></div>
    <label class="field">Description<textarea name="description" rows="2">${esc(r.description || "")}</textarea></label>
    <p class="muted" style="font-size:.8rem;margin-bottom:-6px">Start a line with # for a section heading, like “# For the sauce”.</p>
    <label class="field">Ingredients (one per line)<textarea name="ingredients" rows="10">${esc((r.ingredients || []).join("\n"))}</textarea></label>
    <label class="field">Directions (one step per line)<textarea name="directions" rows="10">${esc((r.directions || []).join("\n"))}</textarea></label>
    <label class="field">Notes<textarea name="notes" rows="3" placeholder="Your tweaks, e.g. half the sugar">${esc(r.notes || "")}</textarea></label>
    <label class="field">Source<input name="source_url" placeholder="A link, a cookbook, or whose recipe it is" value="${esc(r.source_url || "")}"></label>
    <div><div class="field" style="margin-bottom:6px">Collections${guessed.length ? ` <span style="text-transform:none;letter-spacing:0">· a guess from the recipe, tap to change</span>` : isNew && r.categories ? ` <span style="text-transform:none;letter-spacing:0">· couldn't guess from this recipe, tap any that fit</span>` : ""}</div><div class="chips" id="ecols">${S.recipe_collections.map(c =>
      `<button class="chip ${cols.has(c.id) ? "on" : ""}" data-col="${c.id}">${esc(c.name)}</button>`).join("")}</div></div>
    <div><div class="field" style="margin-bottom:6px">Picture</div><div id="epic"></div></div>
    <div class="actions"><button class="btn" data-cancel>Cancel</button><button class="btn primary" data-save>${isNew ? "Save to recipe book" : "Save"}</button></div>`,
    { wide: true, onClose: () => (r.photos || []).forEach(u => URL.revokeObjectURL(u)) });
  const choices = r.image ? [{ src: r.image, remote: false }] : r.image_url ? [{ src: r.image_url, remote: true }] : [];
  const picker = imagePicker($("#epic", m.el), { choices, selected: choices.length ? 0 : null });
  $("#ecols", m.el).onclick = e => { const c = e.target.closest("[data-col]"); if (c) { e.preventDefault(); c.classList.toggle("on"); } };
  $("[data-cancel]", m.el).onclick = () => closeModal(m);
  $("[data-save]", m.el).onclick = async e => {
    const btn = e.target;
    const f = n => $(`[name=${n}]`, m.el).value;
    const body = {
      title: f("title"), servings: f("servings"), total_time: f("total_time"), prep_time: f("prep_time"), cook_time: f("cook_time"),
      description: f("description"), notes: f("notes"), source_url: f("source_url"),
      ingredients: f("ingredients").split("\n").map(s => s.trim()).filter(Boolean),
      directions: f("directions").split("\n").map(s => s.trim()).filter(Boolean),
      collections: $$("#ecols .chip.on", m.el).map(c => +c.dataset.col),
    };
    if (!body.title.trim()) { toast("Give it a title", { err: true }); return; }
    // Manual line links are by line number, so drop them if the lines changed.
    if (!isNew && JSON.stringify(body.ingredients) !== JSON.stringify(r.ingredients)) body.links = {};
    btn.disabled = true; btn.innerHTML = `<span class="spinner small"></span> Saving…`;
    try {
      body.image = await picker.value();
    } catch (err) { toast(`Picture couldn't be saved: ${err.message}`, { err: true }); body.image = null; }
    try {
      const saved = await api(isNew ? "POST" : "PATCH", isNew ? "/api/recipes" : `/api/recipes/${r.id}`, body);
      RCACHE.set(saved.id, saved);
      closeModal(m);
      await refresh();
      go(`/recipes/${saved.id}`);
    } catch (err) {
      toast(err.message, { err: true });
      btn.disabled = false; btn.textContent = "Save";
    }
  };
}

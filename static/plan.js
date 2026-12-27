"use strict";
// ── Meal plan: Monday to Sunday, three meals a day with room for snacks ─────

const SLOTS = [["breakfast", "Breakfast", 1], ["snack1", "snack", 0], ["lunch", "Lunch", 1], ["snack2", "snack", 0], ["dinner", "Dinner", 1], ["dessert", "dessert", 0]];
const SLOT_NAME = { breakfast: "Breakfast", snack1: "Morning snack", lunch: "Lunch", snack2: "Afternoon snack", dinner: "Dinner", dessert: "Dessert or evening snack" };
const PLAN = new Map();            // Monday -> entries

const addDays = (iso, n) => { const d = dayDate(iso); d.setDate(d.getDate() + n); return isoDay(d); };
const mondayOf = iso => addDays(iso, -((dayDate(iso).getDay() + 6) % 7));

async function loadWeek(mon) {
  const w = await api("GET", `/api/plan?start=${mon}`);
  PLAN.set(w.start, w.entries);
}
// Save a change, reload its week (and the home button's summary), redraw.
const planAct = (mon, fn, opt) => act(async () => { await fn(); await loadWeek(mon); }, opt);
const weekNow = () => {
  const w = new URLSearchParams(location.hash.split("?")[1] || "").get("w");
  return mondayOf(/^\d{4}-\d\d-\d\d$/.test(w || "") && !isNaN(dayDate(w)) ? w : isoDay());
};
const planEntry = id => [...PLAN.values()].flat().find(e => e.id === id);

let planShown = null, planJump = false;
route(/^\/plan$/, () => {
  const mon = weekNow(), list = PLAN.get(mon), today = isoDay(), thisMon = mondayOf(today);
  // Fetch when arriving at a week, showing what we already have meanwhile.
  if (planShown !== mon) {
    planShown = mon;
    loadWeek(mon).then(() => { if (location.hash.startsWith("#/plan")) render(); }).catch(e => toast(e.message, { err: true }));
    planJump = mon === thisMon && innerWidth < 760;      // a phone shows a day at a time: start at today
  }
  if (planJump && list) { planJump = false; setTimeout(() => $(".plan-day.today")?.scrollIntoView({ block: "start" })); }
  const end = addDays(mon, 6), f = (iso, o) => dayDate(iso).toLocaleDateString(undefined, o);
  const title = `${f(mon, { month: "short", day: "numeric" })} – ${f(end, { month: "short", day: "numeric", year: "numeric" })}`;
  const rel = { [thisMon]: "This week", [addDays(thisMon, 7)]: "Next week", [addDays(thisMon, -7)]: "Last week" }[mon] || "";
  return `<div class="toolbar">${backBtn("#/", "‹ Home")}<span class="spacer"></span>
    <button class="btn blue" data-act="plan-shop" ${list?.some(e => e.recipe_id) ? "" : "disabled"} title="Put what's low or out for these recipes on a grocery list">🛒 Shop for this week</button></div>
  <header class="page"><h1>📅 Meal Plan</h1></header>
  <div class="plan-nav"><button class="btn" data-go="#/plan?w=${addDays(mon, -7)}" aria-label="Previous week">‹</button>
    <label class="plan-week"><b>${title}</b><span>${rel || "Tap to pick a date"}</span><input type="date" value="${mon}" data-act-change="plan-date" aria-label="Go to a week"></label>
    <button class="btn" data-go="#/plan?w=${addDays(mon, 7)}" aria-label="Next week">›</button>
    ${mon !== thisMon ? `<button class="btn small" data-go="#/plan">Today</button>` : ""}</div>
  ${!list ? `<div class="spinner"></div>` : `<div class="plan">${[0, 1, 2, 3, 4, 5, 6].map(i => {
    const d = addDays(mon, i);
    return `<section class="plan-day ${d === today ? "today" : d < today ? "past" : ""}">
      <header>${f(d, { weekday: "short" })} <b>${dayDate(d).getDate()}</b></header>
      ${SLOTS.map(([k, label, big]) => planSlot(d, k, label, big, list.filter(e => e.date === d && e.slot === k))).join("")}</section>`;
  }).join("")}</div>`}`;
});

function planSlot(date, slot, label, big, entries) {
  const at = `data-date="${date}" data-slot="${slot}"`;
  if (!entries.length) return `<button class="plan-slot empty ${big ? "big" : "small"}" data-act="plan-add" ${at} title="${SLOT_NAME[slot]}">${big ? `<span class="lab">${label}</span><span class="plus">+</span>` : `+ ${label}`}</button>`;
  return `<div class="plan-slot ${big ? "big" : "small"}">${big ? `<span class="lab">${label}<button data-act="plan-add" ${at} title="Add another">+</button></span>` : ""}
    ${entries.map(e => {
      const r = IX.recipe.get(e.recipe_id), short = r && !e.made ? missing(r) : 0;
      return `<button class="plan-item ${r ? "" : "typed"} ${e.made ? "made" : ""}" data-act="plan-open" data-id="${e.id}">
        ${big && r?.image ? `<img src="${imgSrc(r.image)}" alt="" loading="lazy">` : ""}
        <span class="t">${e.made ? "✓ " : ""}${esc(r ? r.title : e.title)}</span>${short ? `<span class="short" title="Ingredients low or out">⚠ ${short}</span>` : ""}</button>`;
    }).join("")}</div>`;
}

document.addEventListener("change", e => {
  if (e.target.matches("[data-act-change=plan-date]") && e.target.value) go(`/plan?w=${mondayOf(e.target.value)}`);
});
// Someone else may be planning on another phone.
setInterval(() => {
  if (location.hash.startsWith("#/plan") && !modalStack.length && document.visibilityState === "visible")
    loadWeek(weekNow()).then(() => { const y = scrollY; render(); window.scrollTo(0, y); }).catch(() => {});
}, 60000);
window.addEventListener("hashchange", () => { if (!location.hash.startsWith("#/plan")) planShown = null; });

// Search the recipe book as you type. Resolves {recipe_id} or, for something
// that isn't a recipe, {title}; null if closed.
function pickRecipe(title, { placeholder = true, value = "" } = {}) {
  return new Promise(res => {
    const m = openModal(`<h2>${esc(title)}</h2>
      <input type="search" id="pq" autocomplete="off" value="${esc(value)}" placeholder="${placeholder ? "Search recipes, or type anything…" : "Search your recipes…"}">
      <div class="rows" id="pres"></div>`, { onClose: () => res(null) });
    const q = $("#pq", m.el), box = $("#pres", m.el);
    const done = v => { m.onClose = null; closeModal(m); res(v); };
    const draw = () => {
      const text = q.value.trim(), words = text.toLowerCase().split(/\s+/).filter(Boolean);
      // Best first: starts with what's typed, then whole words, then word beginnings.
      const rank = r => {
        const t = r.title.toLowerCase(), tw = t.split(/[^\p{L}\p{N}]+/u);
        return !text ? 0 : (t.startsWith(text.toLowerCase()) ? 4 : 0) + (words.every(w => tw.includes(w)) ? 2 : words.every(w => tw.some(x => x.startsWith(w))) ? 1 : 0);
      };
      const hits = S.recipes.filter(r => words.every(w => r.title.toLowerCase().includes(w)))
        .sort((a, b) => rank(b) - rank(a) || b.rating - a.rating || a.title.localeCompare(b.title));
      box.innerHTML = hits.slice(0, 30).map(r => `<button class="row clickable" data-rid="${r.id}" style="text-align:left">
          <div class="thumb">${r.image ? `<img src="${imgSrc(r.image)}" alt="" style="object-fit:cover">` : "🍽️"}</div>
          <div class="main"><b>${esc(r.title)}</b><small>${r.rating ? "★".repeat(r.rating) + " · " : ""}${haveText(r)}</small></div></button>`).join("")
        + (placeholder && text ? `<button class="row clickable" data-typed style="text-align:left;border-style:dashed"><div class="thumb">✍️</div>
          <div class="main"><b>Just write “${esc(text)}”</b><small>No recipe attached</small></div></button>` : "")
        + (!hits.length && !(placeholder && text) ? `<div class="empty-note">${S.recipes.length ? "No recipes match." : `No recipes saved yet.${placeholder ? " Type a name to use as a placeholder." : ""}`}</div>` : "");
    };
    q.oninput = draw;
    q.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $("button", box)?.click(); } };
    box.onclick = e => {
      const b = e.target.closest("button");
      if (b) done(b.dataset.rid ? { recipe_id: +b.dataset.rid } : { title: q.value.trim() });
    };
    draw();
    setTimeout(() => { q.focus(); q.select(); }, 50);
  });
}

const slotTitle = (date, slot) => `${dayDate(date).toLocaleDateString(undefined, { weekday: "long" })} · ${SLOT_NAME[slot]}`;
ACT["plan-add"] = async el => {
  const { date, slot } = el.dataset, v = await pickRecipe(slotTitle(date, slot));
  if (v) planAct(mondayOf(date), () => api("POST", "/api/plan", { date, slot, ...v })).catch(() => {});
};

ACT["plan-open"] = el => {
  const e = planEntry(+el.dataset.id);
  if (!e) return;
  const r = IX.recipe.get(e.recipe_id), mon = mondayOf(e.date);
  const m = openModal(`<h2>${esc(r ? r.title : e.title)}</h2>
    ${r ? `<p class="muted" style="font-size:.9rem">${haveText(r)}${r.total_time ? ` · ${esc(r.total_time)}` : ""}${e.made ? " · ✓ made" : ""}</p>
    <div class="plan-acts"><button class="btn" data-k="open">📖 Open recipe</button><button class="btn" data-k="cook">👩‍🍳 Cooking mode</button>
      <button class="btn green" data-k="made">🍽️ I made this</button></div>` : `<p class="muted" style="font-size:.9rem">Written in by hand, with no recipe attached.</p>`}
    <div class="grid2"><label class="field">Day<input type="date" name="date" value="${e.date}"></label>
      <label class="field">Meal<select name="slot">${SLOTS.map(([k]) => `<option value="${k}" ${k === e.slot ? "selected" : ""}>${SLOT_NAME[k]}</option>`).join("")}</select></label></div>
    <div class="actions"><button class="btn red" data-k="del">Remove</button><span class="spacer" style="flex:1"></span>
      <button class="btn" data-k="swap">${r ? "Change" : "Change or attach a recipe"}</button></div>`);
  m.el.addEventListener("change", async () => {
    const date = $("[name=date]", m.el).value, slot = $("[name=slot]", m.el).value;
    if (!date) return;
    try {
      await planAct(mon, async () => { await api("PATCH", `/api/plan/${e.id}`, { date, slot }); if (mondayOf(date) !== mon) await loadWeek(mondayOf(date)); }, { ok: `Moved to ${slotTitle(date, slot)}` });
      closeModal(m);
    } catch (_) { /* already shown */ }
  });
  m.el.addEventListener("click", async ev => {
    const k = ev.target.closest("[data-k]")?.dataset.k;
    if (!k) return;
    closeModal(m);
    if (k === "open") go(`/recipes/${r.id}`);
    if (k === "cook") go(`/recipes/${r.id}/cook`);
    if (k === "made") madeModal({ recipe_id: r.id, made_on: e.date <= isoDay() ? e.date : isoDay() });
    if (k === "del") planAct(mon, () => api("DELETE", `/api/plan/${e.id}`)).catch(() => {});
    if (k === "swap") {
      const v = await pickRecipe(slotTitle(e.date, e.slot), { value: r ? "" : e.title });
      if (v) planAct(mon, () => api("PATCH", `/api/plan/${e.id}`, v)).catch(() => {});
    }
  });
};

// From a recipe's page: put it on a day.
ACT["plan-recipe"] = el => {
  const r = IX.recipe.get(+el.dataset.id);
  const m = openModal(`<h2>Plan ${esc(r.title)}</h2><div class="grid2"><label class="field">Day<input type="date" name="date" value="${isoDay()}"></label>
    <label class="field">Meal<select name="slot">${SLOTS.map(([k]) => `<option value="${k}" ${k === "dinner" ? "selected" : ""}>${SLOT_NAME[k]}</option>`).join("")}</select></label></div>
    <div class="actions"><button class="btn" data-cancel>Cancel</button><button class="btn primary" data-save>Add to plan</button></div>`);
  $("[data-cancel]", m.el).onclick = () => closeModal(m);
  $("[data-save]", m.el).onclick = async () => {
    const date = $("[name=date]", m.el).value, slot = $("[name=slot]", m.el).value;
    if (!date) return;
    try {
      await planAct(mondayOf(date), () => api("POST", "/api/plan", { date, slot, recipe_id: r.id }));
      closeModal(m);
      toast(`Planned for ${slotTitle(date, slot)}`, { actions: [{ label: "See the week", run: () => go(`/plan?w=${mondayOf(date)}`) }] });
    } catch (_) { /* already shown */ }
  };
};

// What the week's remaining recipes need that's low or out.
ACT["plan-shop"] = () => {
  const today = isoDay(), ids = new Map();
  let loose = 0;
  for (const e of PLAN.get(weekNow()) || []) {
    const r = IX.recipe.get(e.recipe_id);
    if (!r || e.made || e.date < today) continue;
    for (const iid of r.line_ids) {
      if (!iid) loose++;
      else if (["low", "out"].includes(lineStatus(iid).cls) && !ids.has(iid)) ids.set(iid, r.id);
    }
  }
  const note = loose ? ` ${plural(loose, "recipe line")} ${loose === 1 ? "isn't" : "aren't"} linked to an ingredient, so check those yourself.` : "";
  if (!ids.size) { toast(`Nothing tracked is low or out for the rest of this week.${note}`, { ms: 7000 }); return; }
  if (note) toast(note.trim(), { ms: 7000 });
  addToGrocery([...ids].map(([iid, rid]) => ({ ingredient_id: iid, source: "recipe", recipe_id: rid })), { title: `Add ${plural(ids.size, "ingredient")} for this week to…` });
};

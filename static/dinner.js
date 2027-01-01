"use strict";
// ── What's for dinner?: a random pick, by ingredients, or three rounds of questions ──

const DIN = {
  col: null, skip: true,                          // which collection (0 = all), leave out what was made lately
  has: [], match: "some",                         // ingredients to use, and how many of them a recipe needs
  rounds: null,                                   // {left: [ids], n, kinds, choices, trail, back: []}
  result: null,                                   // {win, others}
};
const DIN_RECENT = 14;                            // days
let RLINES = null;                                // recipe id -> ingredient lines
const shuffled = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function dinnerCol() {
  if (DIN.col != null && (!DIN.col || S.recipe_collections.some(c => c.id === DIN.col))) return DIN.col;
  const d = S.recipe_collections.find(c => c.name.toLowerCase() === "dinner");
  return d && S.recipes.some(r => r.collections.includes(d.id)) ? d.id : 0;
}
function dinnerPool() {
  const col = dinnerCol(), since = addDays(isoDay(), -DIN_RECENT);
  return S.recipes.filter(r => (!col || r.collections.includes(col)) && !(DIN.skip && r.last_made && r.last_made >= since));
}
// Recipe lines aren't in the snapshot; a new recipe means fetching them again.
function needLines() {
  if (!RLINES || S.recipes.some(r => !RLINES[r.id])) {
    if (!needLines.busy) {
      needLines.busy = true;
      api("GET", "/api/recipes/lines").then(l => { RLINES = Object.fromEntries(S.recipes.map(r => [r.id, []])); Object.assign(RLINES, l); render(); })
        .catch(e => toast(e.message, { err: true })).finally(() => { needLines.busy = false; });
    }
    return null;
  }
  return RLINES;
}

// ── which recipes use something ──
const singular = w => (w.length > 4 && w.endsWith("ies") ? w.slice(0, -3) + "y" : w.length > 4 && /(oes|ches|shes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
const foodWords = s => s.toLowerCase().replace(/\(.*?\)/g, " ").split(/[^\p{L}]+/u).filter(Boolean).map(singular);
// Words that make it a different thing: chicken broth isn't chicken.
const NOT_IT = /^(broth|stock|bouillon|powder|sauce|vinegar|paste|extract|oil|seasoning|flake|crumb|pepper|noodle)$/;
function usesFood(r, food) {
  const want = foodWords(food), ing = S.ingredients.find(i => i.name.toLowerCase() === food.toLowerCase());
  if (ing && r.line_ids.includes(ing.id)) return true;
  return want.length > 0 && RLINES[r.id].some(l => {
    const w = foodWords(l);
    const at = w.indexOf(want[want.length - 1]);
    return want.every(x => w.includes(x)) && !NOT_IT.test(w[at + 1] || "");
  });
}
const COMMON = ["Chicken", "Turkey", "Beef", "Pork", "Sausage", "Salmon", "Shrimp", "Tofu", "Tempeh", "Eggs", "Pasta", "Spaghetti", "Rice", "Noodles", "Quinoa", "Lentils", "Chickpeas", "Black beans",
  "Potatoes", "Spinach", "Broccoli", "Cabbage", "Carrots", "Bell pepper", "Tomatoes", "Mushrooms", "Zucchini", "Corn", "Avocado", "Mango", "Lemon", "Lime", "Coconut milk", "Cheese", "Yogurt", "Bread"];

// Minutes from "1h 15m", "35 min", "1 hr 30 mins"; the whole time if it's given, else prep and cook together.
function mins(t) {
  t = String(t || "").toLowerCase();
  const h = t.match(/(\d+(?:\.\d+)?)\s*h/), m = t.match(/(\d+)\s*m/);
  return h || m ? Math.round((h ? h[1] * 60 : 0) + (m ? +m[1] : 0)) : 0;
}
const cookMins = r => mins(r.total_time) || mins(r.prep_time) + mins(r.cook_time);

// ── page ──
const dinnerBack = (to, label) => `<div class="toolbar">${backBtn(to, label)}<span class="spacer"></span></div>`;
const recipeCard = (r, note = "") => `<button class="recipe-card" data-go="#/recipes/${r.id}"><div class="img">${r.image ? `<img src="${imgSrc(r.image)}" alt="" loading="lazy">` : "🍽️"}</div>
  <div class="body"><b>${esc(r.title)}</b>${r.rating ? stars(r.rating) : ""}<small>${note || haveText(r)}</small></div></button>`;

route(/^\/dinner$/, () => {
  const pool = dinnerPool(), col = dinnerCol();
  const cols = S.recipe_collections.filter(c => S.recipes.some(r => r.collections.includes(c.id)));
  return `${dinnerBack("#/", "‹ Home")}
  <header class="page"><h1>🍲 What's for Dinner?</h1><p>${plural(pool.length, "recipe")} to choose from</p></header>
  <div class="dinner"><div class="chips">${cols.map(c => `<button class="chip ${col === c.id ? "on" : ""}" data-act="din-col" data-id="${c.id}">${esc(c.name)}</button>`).join("")}
      <button class="chip ${col ? "" : "on"}" data-act="din-col" data-id="0">Everything</button></div>
    <label class="place-toggle" style="font-weight:400"><input type="checkbox" id="din-skip" ${DIN.skip ? "checked" : ""}> Skip what I made in the last ${DIN_RECENT} days</label>
    ${pool.length ? `<div class="ways">
      <button class="way" data-act="din-start"><span>🤔</span><span><b>Help me choose</b><small>Three quick questions</small></span></button>
      <button class="way" data-go="#/dinner/ingredients"><span>🥕</span><span><b>Use what I have</b><small>Pick ingredients, see what uses them</small></span></button>
      <button class="way" data-act="din-random"><span>🎲</span><span><b>Surprise me</b><small>One at random</small></span></button></div>`
    : `<div class="empty-note">${S.recipes.length ? "Nothing here to choose from. Try another category." : `No recipes yet. <a href="#/recipes">Add some</a> first.`}</div>`}</div>`;
});
ACT["din-col"] = el => { DIN.col = +el.dataset.id; render(); };
document.addEventListener("change", e => { if (e.target.id === "din-skip") { DIN.skip = e.target.checked; render(); } });

// ── by ingredients ──
route(/^\/dinner\/ingredients$/, () => {
  if (!needLines()) return `<div class="spinner"></div>`;
  const pool = dinnerPool();
  const found = COMMON.map(f => [f, pool.filter(r => usesFood(r, f)).length]).filter(([f, n]) => n && !DIN.has.some(x => x.toLowerCase() === f.toLowerCase()));
  const hits = dinnerHits(pool), n = DIN.has.length;
  window.afterRender = () => {
    $("#din-add").onsubmit = e => {
      e.preventDefault();
      const v = $("input", e.target).value.trim();
      if (v && !DIN.has.some(x => x.toLowerCase() === v.toLowerCase())) DIN.has.push(v);
      render(); $("#din-add input").focus();
    };
  };
  return `${dinnerBack("#/dinner", "‹ Back")}
  <header class="page"><h1>🥕 Use What I Have</h1></header>
  <div class="dinner"><form class="add-item" id="din-add"><input list="din-foods" placeholder="Add an ingredient, e.g. chicken" autocomplete="off"><button class="btn primary">Add</button></form>
    <datalist id="din-foods">${S.ingredients.filter(i => !i.archived).map(i => `<option value="${esc(i.name)}">`).join("")}</datalist>
    ${n ? `<div class="chips">${DIN.has.map((f, i) => `<button class="chip on" data-act="din-drop" data-i="${i}" aria-label="Remove ${esc(f)}">${esc(f)} ✕</button>`).join("")}</div>` : ""}
    ${found.length ? `<div class="chips">${found.map(([f, c]) => `<button class="chip" data-act="din-has" data-f="${esc(f)}">+ ${esc(f)} (${c})</button>`).join("")}</div>` : ""}
    ${n ? `<div class="scale-bar"><span class="clabel">Uses</span>${[["some", "Some"], ["most", "Most"], ["all", "All"]].map(([k, l]) =>
        `<button class="chip ${DIN.match === k ? "on" : ""}" data-act="din-match" data-k="${k}">${l}</button>`).join("")}<span class="muted" style="font-size:.85rem">of them</span></div>
      ${hits.length ? `<div class="toolbar"><b>${plural(hits.length, "recipe")}</b><span class="spacer"></span><button class="btn primary" data-act="din-random" data-hits="1">🎲 Pick one for me</button></div>
      <div class="recipe-grid">${hits.map(({ r, used }) => recipeCard(r, `Uses ${esc(used.join(", ").toLowerCase())}<br>${haveText(r)}`)).join("")}</div>`
      : `<div class="empty-note">No recipe uses ${DIN.match === "all" ? "all of those" : DIN.match === "most" ? "most of those" : "any of those"}.${DIN.match === "some" ? "" : " Try “Some”."}</div>`}`
    : `<p class="muted">Add what you want to use up.</p>`}</div>`;
});
function dinnerHits(pool = dinnerPool()) {
  const need = { some: 1, most: Math.floor(DIN.has.length / 2) + 1, all: DIN.has.length }[DIN.match];
  return !DIN.has.length ? [] : pool.map(r => ({ r, used: DIN.has.filter(f => usesFood(r, f)) })).filter(x => x.used.length >= need)
    .sort((a, b) => b.used.length - a.used.length || missing(a.r) - missing(b.r) || a.r.title.localeCompare(b.r.title));
}
ACT["din-has"] = el => { DIN.has.push(el.dataset.f); render(); };
ACT["din-drop"] = el => { DIN.has.splice(+el.dataset.i, 1); render(); };
ACT["din-match"] = el => { DIN.match = el.dataset.k; render(); };

// ── three rounds ──
// Each kind of question: its title, and choices [label, test]. Only choices that
// keep something, and don't keep everything, are offered.
const anyOf = (...foods) => r => foods.some(f => usesFood(r, f));
const MEAT = ["Chicken", "Turkey", "Beef", "Pork", "Sausage", "Bacon", "Ham", "Lamb"], FISH = ["Salmon", "Shrimp", "Tuna", "Cod", "Halibut", "Crab"];
const QUESTIONS = {
  food: ["What sounds good?", () => [["Chicken or turkey", anyOf("Chicken", "Turkey")], ["Beef, pork or sausage", anyOf("Beef", "Pork", "Sausage", "Bacon", "Ham", "Lamb")], ["Fish or seafood", anyOf(...FISH)],
    ["No meat or fish", r => !anyOf(...MEAT, ...FISH)(r)], ["Pasta or noodles", anyOf("Pasta", "Spaghetti", "Fettuccine", "Macaroni", "Orzo", "Noodles")], ["Rice", anyOf("Rice")], ["Beans or lentils", anyOf("Lentils", "Black beans", "Kidney beans", "Chickpeas")]]],
  time: ["How long have you got?", () => [["Half an hour", r => cookMins(r) > 0 && cookMins(r) <= 30], ["Up to an hour", r => cookMins(r) > 0 && cookMins(r) <= 60], ["I've got all evening", r => cookMins(r) > 60]]],
  effort: ["How much fuss?", () => [["Just a few ingredients", r => RLINES[r.id].length <= 9], ["The usual amount", r => RLINES[r.id].length > 9 && RLINES[r.id].length <= 14], ["Go all out", r => RLINES[r.id].length > 14]]],
  shop: ["Going to the store?", () => [["No, use what's here", r => missing(r) === 0], ["Just for a thing or two", r => missing(r) > 0 && missing(r) <= 2], ["Sure, a proper shop", r => missing(r) > 2]]],
  past: ["Old or new?", () => [["Something I've never made", r => !r.made], ["Something I've made before", r => r.made > 0], ["A favorite", r => r.rating >= 4]]],
  veg: ["Which extra?", () => COMMON.slice(18).map(f => [`Something with ${f.toLowerCase()}`, r => usesFood(r, f)])],
  letter: ["Trust the alphabet", () => [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map(l => [`Starts with ${l}`, r => r.title.toUpperCase().startsWith(l)])],
};
const dinnerRecipes = ids => ids.map(id => IX.recipe.get(id)).filter(Boolean);

function askRound(R) {
  const left = dinnerRecipes(R.left);
  // The last question is a wildcard; the first two are about the food, in either order.
  const order = R.n === 3 ? shuffled(["effort", "shop", "past", "veg", "letter"]) : [...(R.n === 1 && Math.random() < .5 ? ["time", "food"] : ["food", "time"]), ...shuffled(["effort", "past", "veg"])];
  for (const kind of order.filter(k => !R.kinds.includes(k))) {
    const all = QUESTIONS[kind][1]().map(([label, test]) => ({ label, ids: left.filter(test).map(r => r.id) })).filter(c => c.ids.length && c.ids.length < left.length);
    // Early on, leave something for the questions still to come.
    const roomy = all.filter(c => c.ids.length >= [5, 3, 1][R.n - 1]), offer = roomy.length > 1 ? roomy : all;
    if (offer.length < 2) continue;
    const picks = new Set(shuffled(offer).slice(0, 5));
    return Object.assign(R, { kind, title: QUESTIONS[kind][0], choices: offer.filter(c => picks.has(c)) });
  }
  return null;                                    // nothing left that would narrow it down
}
function dinnerWin(ids, go_ = true) {
  const win = ids[Math.floor(Math.random() * ids.length)];
  DIN.result = { from: ids, win, others: shuffled(ids.filter(i => i !== win)).slice(0, 6) };
  if (go_) go("/dinner/pick"); else render();
}
ACT["din-start"] = () => {
  const ids = dinnerPool().map(r => r.id);
  DIN.rounds = { left: ids, n: 1, kinds: [], trail: [], back: [], choices: null };
  go("/dinner/rounds");
};
route(/^\/dinner\/rounds$/, () => {
  const R = DIN.rounds;
  if (!R) { setTimeout(() => go("/dinner")); return ""; }
  if (!needLines()) return `<div class="spinner"></div>`;
  if (!R.choices && !askRound(R)) { setTimeout(() => dinnerWin(R.left)); return `<div class="spinner"></div>`; }
  return `<div class="toolbar"><button class="back" data-act="din-back">‹ Back</button><span class="spacer"></span><button class="btn" data-act="din-shuffle">🔀 Other choices</button></div>
  <header class="page"><h1>${R.title}</h1><p>Question ${R.n} of 3 · ${plural(R.left.length, "recipe")} left</p></header>
  <div class="dinner">${R.trail.length ? `<div class="trail">${R.trail.map(t => `<span>✓ ${esc(t)}</span>`).join("")}</div>` : ""}
    <div class="pick-opts">${R.choices.map((c, i) => `<button class="pick-opt" data-act="din-choose" data-i="${i}">${esc(c.label)}<small>${plural(c.ids.length, "recipe")}</small></button>`).join("")}
      <button class="pick-opt any" data-act="din-choose" data-i="-1">Don't mind<small>Keep all ${R.left.length}</small></button></div></div>`;
});
ACT["din-choose"] = el => {
  const R = DIN.rounds, c = R.choices[+el.dataset.i], ids = c ? c.ids : R.left;
  const next = { left: ids, n: R.n + 1, kinds: [...R.kinds, R.kind], trail: c ? [...R.trail, c.label] : R.trail, back: [...R.back, R], choices: null };
  if (next.n > 3 || ids.length < 2) return dinnerWin(ids);
  DIN.rounds = next;
  render(); window.scrollTo(0, 0);
};
ACT["din-back"] = () => {
  const prev = DIN.rounds.back.at(-1);
  if (!prev) return go("/dinner");
  DIN.rounds = prev; render();
};
ACT["din-shuffle"] = () => { DIN.rounds.choices = null; render(); };

// ── the answer ──
ACT["din-random"] = el => { DIN.rounds = null; dinnerWin((el.dataset.hits ? dinnerHits().map(x => x.r) : dinnerPool()).map(r => r.id)); };
ACT["din-again"] = () => {
  const { from, win } = DIN.result, rest = from.filter(i => i !== win && IX.recipe.has(i));
  if (!rest.length) return toast("That's the only one that fits.");
  dinnerWin(rest, false);
  DIN.result.from = from; window.scrollTo(0, 0);
};
route(/^\/dinner\/pick$/, () => {
  const r = IX.recipe.get(DIN.result?.win);
  if (!r) { setTimeout(() => go("/dinner")); return ""; }
  const others = dinnerRecipes(DIN.result.others), t = cookMins(r);
  return `${dinnerBack("#/dinner", "‹ Start over")}
  <header class="page"><h1>🍲 Tonight: ${esc(r.title)}</h1></header>
  <div class="dinner"><div class="winner"><button class="img" data-go="#/recipes/${r.id}" aria-label="Open ${esc(r.title)}">${r.image ? `<img src="${imgSrc(r.image)}" alt="">` : "🍽️"}</button>
      <div class="body">${r.rating ? stars(r.rating) : ""}<span class="muted" style="font-size:.9rem">${[t ? (t >= 60 ? `${Math.floor(t / 60)} h${t % 60 ? ` ${t % 60} min` : ""}` : `${t} min`) : "", haveText(r), r.made ? `made ${r.made}×` : "never made"].filter(Boolean).join(" · ")}</span>
        <div class="recipe-go"><button class="btn primary" data-go="#/recipes/${r.id}">📖 Open recipe</button><button class="btn green" data-act="plan-recipe" data-id="${r.id}">📅 Plan it</button>
          <button class="btn" data-act="din-again">🎲 Something else</button></div></div></div>
    ${others.length ? `<div class="section-title"><h2>Also in the running</h2></div><div class="recipe-grid">${others.map(o => recipeCard(o)).join("")}</div>` : ""}</div>`;
});

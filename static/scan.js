"use strict";
// ── Scanner: scan things in and out, one after another ──────────────────────
// Home's "Scan barcode". Each code leads to a few choices, and after one is
// made the camera is back for the next. Over https the camera is live in the
// page; over plain http browsers don't allow that, so each scan is a photo
// taken with the phone's camera app.
ACT.scan = async () => {
  if (!S.user) { if (!(await logIn())) return; await refresh(); }
  openScanner();
};

const LIVE_CAMERA = !!(window.isSecureContext && navigator.mediaDevices?.getUserMedia);
const SCAN_GAP = 250;            // ms between looks at the picture
const SAME_AGAIN = 1500;         // ms a code must be out of view before it counts as a new scan

function openScanner() {
  let view = "scan", code = "", product = null, note = "", item = null, stream = null, closed = false, live = LIVE_CAMERA;
  let handled = "", seenAt = 0, last = "", count = 1;
  const m = openModal(`<h2>📷 Scan barcode</h2><div class="scan-done" role="status"></div>
    <div class="scan-cam"><video playsinline muted></video><span class="scan-aim"></span></div><div class="scan-view"></div>`,
    { onClose: () => { closed = true; stream?.getTracks().forEach(t => t.stop()); } });
  const box = $(".scan-view", m.el), cam = $(".scan-cam", m.el), video = $("video", m.el), done = $(".scan-done", m.el);
  const onTop = () => modalStack[modalStack.length - 1] === m;

  // ── the camera ──
  async function camera() {
    if (!live || closed) return;
    try {
      if (!stream || stream.getVideoTracks()[0]?.readyState !== "live") {
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
        if (closed) return s.getTracks().forEach(t => t.stop());
        stream = video.srcObject = s;
      }
      await video.play();
    } catch (e) {
      if (closed || e.name === "AbortError") return;
      live = false;
      note = e.name === "NotAllowedError" ? "The camera is blocked for this site. Allow it in the browser's settings, or take a photo instead." : "Couldn't start the live camera. Take a photo instead.";
      if (view === "scan") draw();
    }
  }

  // The phone reads the code itself where it can; otherwise the Pi reads a frame.
  let detector = null;
  async function look() {
    if (detector === null) {
      detector = false;
      try {
        const can = await window.BarcodeDetector?.getSupportedFormats() || [];
        if (can.includes("ean_13") && can.includes("upc_a")) detector = new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"].filter(f => can.includes(f)) });
      } catch (_) { /* the Pi will do it */ }
    }
    if (detector) {
      try {
        const hit = (await detector.detect(video))[0];
        if (!hit) return "";
        if (hit.format !== "upc_e") return hit.rawValue.length === 12 ? "0" + hit.rawValue : hit.rawValue;
      } catch (_) { detector = false; }          // (the short code on small packets needs expanding)
    }
    const k = Math.min(1, 1280 / video.videoWidth), c = document.createElement("canvas");
    c.width = video.videoWidth * k; c.height = video.videoHeight * k;
    c.getContext("2d").drawImage(video, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .85)), fd = new FormData();
    if (!blob) return "";
    fd.append("file", blob, "frame.jpg");
    return (await api("POST", "/api/barcode/read", fd)).code;
  }

  // Two looks in a row have to agree, so a blurred misread isn't acted on.
  async function watch() {
    while (!closed) {
      await new Promise(r => setTimeout(r, SCAN_GAP));
      if (view !== "scan" || !live || !onTop() || document.hidden || !video.videoWidth) { last = ""; continue; }
      let c = "";
      try { c = await look(); } catch (_) { await new Promise(r => setTimeout(r, 1500)); }
      if (closed || view !== "scan" || !onTop() || !c) { last = ""; continue; }
      const still = c === handled && Date.now() - seenAt < SAME_AGAIN;      // the packet just dealt with
      if (still) seenAt = Date.now(); else handled = "";
      if (!still && c === last) { navigator.vibrate?.(60); found(c); }
      last = c;
    }
  }

  // ── what the code is ──
  const have = () => S.ingredients.filter(i => hasCode(i, code));
  async function found(c) {
    code = c.replace(/\D/g, ""); if (code.length === 12) code = "0" + code;
    product = null; note = ""; item = null; count = 1;
    if (have().length) { view = "known"; return draw(); }
    view = "wait"; draw();
    try {
      const r = await api("GET", `/api/barcode/${code}`);
      if (closed) return;
      code = r.code; product = r.product;
      if (!product) note = "It isn't in Open Food Facts, so you'll need to type the name.";
    } catch (e) {
      if (closed) return;
      if (/complete/.test(e.message)) { toast(e.message, { err: true }); return next(); }
      note = e.message;
    }
    view = have().length ? "known" : "new"; draw();
  }

  // Back to the camera. On http that's the camera app, which only opens by
  // itself while the browser still counts the tap that led here.
  function next(msg = "", actions = []) {
    handled = code; seenAt = Date.now(); last = ""; note = "";
    view = "scan";
    done.innerHTML = msg ? `<span>✓ ${esc(msg)}</span>${actions.map((a, i) => `<button class="btn small" data-do="${i}">${esc(a.label)}</button>`).join("")}` : "";
    $$("[data-do]", done).forEach(b => { b.onclick = () => { done.innerHTML = ""; actions[+b.dataset.do].run(); }; });
    draw();
  }
  function snap() {
    if (!live && onTop() && navigator.userActivation?.isActive !== false) $("[data-scan]", box)?.click();
  }

  // ── screens ──
  const spotRow = (ing, s) => `<div class="scan-spot"><span>${esc(locPath(s.location_id))} ${stTag(s)}</span>
    <button class="btn small ${s.level ? "red" : ""}" data-gone="${s.id}" data-ing="${ing.id}" ${s.level ? "" : "disabled"}>${!s.level ? "Empty" : s.packs > 1 ? "Used one" : "Mark empty"}</button></div>`;
  const counted = ing => ing.stock.find(s => s.packs != null && s.space === "pantry") || ing.stock.find(s => s.packs != null);
  function knownHtml(ing) {
    const at = counted(ing);
    return `<div class="scan-box">${ingRow(ing)}${ing.stock.map(s => spotRow(ing, s)).join("")}
      <div class="scan-row">${at || !topLocs("pantry", "shelf").length ? "" : `<select data-shelf="${ing.id}" aria-label="Pantry shelf">${locOptions("pantry", +localStorage.getItem("scanShelf") || null, { none: "No shelf yet" })}</select>`}
        <span class="packs"><button class="btn" data-n="-1" aria-label="One fewer" ${count > 1 ? "" : "disabled"}>−</button><b style="min-width:24px">${count}</b><button class="btn" data-n="1" aria-label="One more">+</button></span>
        <button class="btn green" data-add="${ing.id}">+ Add to ${at ? esc(locPath(at.location_id, { space: false }) === "Not placed yet" ? at.space : locPath(at.location_id)) : "pantry"}</button></div></div>`;
  }
  function pickHtml(q = "") {
    const list = q.trim() ? searchMatches(q).ings.slice(0, 6) : product ? likeProduct(product.name) : [];
    return list.map(i => ingRow(i, `<button class="btn small green" data-act="none" data-link="${i.id}">This one</button>`)).join("")
      || (q.trim() ? `<span class="muted">Nothing by that name.</span>` : "");
  }

  function draw() {
    cam.hidden = view !== "scan" || !live;
    const foot = `<div class="actions"><button class="btn" data-next>📷 Skip, scan another</button></div>`;
    if (view === "scan") {
      box.innerHTML = `${note ? `<p class="muted">${esc(note)}</p>` : ""}
        ${live ? `<p class="muted scan-tip">Point the camera at the barcode. For two of the same thing, move it away and back.</p>` : scanButton("primary scan-big")}
        <form class="scan-row"><input name="code" inputmode="numeric" autocomplete="off" placeholder="Or type the number" aria-label="Barcode number" style="flex:1;min-width:150px"><button class="btn">Look up</button></form>
        <div class="actions"><button class="btn" data-finish>Done</button></div>`;
      camera();
    } else if (view === "wait") box.innerHTML = `<div class="spinner"></div>`;
    else if (view === "known") box.innerHTML = `${(item ? [IX.ing.get(item)] : have()).filter(Boolean).map(knownHtml).join("")}${foot}`;
    else box.innerHTML = `<div class="scan-new">${product?.thumb ? `<img src="${esc(product.thumb)}" alt="">` : ""}<div><b>${esc(product?.name || "New barcode")}</b>
        <small class="muted">${esc([product?.brand, product?.quantity, code].filter(Boolean).join(" · "))}</small></div></div>
      ${note ? `<p class="muted">${esc(note)}</p>` : ""}
      <div class="scan-pair"><button class="btn primary" data-new="kitchen">🍳 New ingredient<small>in use in the kitchen</small></button>
        <button class="btn primary" data-new="pantry">🥫 New pantry item<small>unopened, counted</small></button></div>
      <div><div class="clabel">Or is it something you already have?</div><input type="search" data-find placeholder="Find it, and this barcode is saved with it" autocomplete="off" style="width:100%"></div>
      <div class="rows" data-found>${pickHtml()}</div>${foot}`;
  }

  // ── choices ──
  async function gone(iid, sid) {
    const ing = IX.ing.get(iid), s = ing.stock.find(x => x.id === sid), { level, packs } = s, left = packs ? packs - 1 : 0;
    await act(() => api("PATCH", `/api/stock/${sid}`, packs == null ? { level: 0 } : { packs: left }));
    const actions = [{ label: "Undo", run: () => act(() => api("PATCH", `/api/stock/${sid}`, packs == null ? { level, undo: true } : { packs }), { ok: "Undone" }).catch(() => {}) }];
    if (!left && !onAnyList(iid)) actions.push({ label: "🛒 Add to list", run: () => addToGrocery([{ ingredient_id: iid, source: s.space }]) });
    next(left ? `Used one ${ing.name}, ${left} left` : `${ing.name} marked empty`, actions);
  }
  async function add(iid) {
    const ing = IX.ing.get(iid), at = counted(ing), shelf = +$(`[data-shelf="${iid}"]`, box)?.value || null, n = count, had = new Set(ing.stock.map(s => s.id));
    let made = null;
    await act(async () => {
      if (at) await api("PATCH", `/api/stock/${at.id}`, { packs: at.packs + n });
      else {
        const r = await api("POST", `/api/ingredients/${iid}/stock`, { space: "pantry", location_id: shelf, packs: n, container: product?.container || ing.stock.find(s => JARS[s.container]?.pack)?.container || "", container_qty: product?.quantity || "" });
        made = r.stock.find(s => !had.has(s.id));
      }
      if (ing.archived) await api("PATCH", `/api/ingredients/${iid}`, { archived: false });
    });
    if (!at) localStorage.setItem("scanShelf", shelf || "");
    next(`Added ${n > 1 ? `${n} × ` : ""}${ing.name}`, [{ label: "Undo", run: () => act(() => at ? api("PATCH", `/api/stock/${at.id}`, { packs: at.packs }) : api("DELETE", `/api/stock/${made.id}`), { ok: "Undone" }).catch(() => {}) }]);
  }
  async function link(iid) {
    const ing = IX.ing.get(iid);
    await act(() => api("PATCH", `/api/ingredients/${iid}`, { barcodes: [ing.barcodes, code].filter(Boolean).join() }));
    item = iid; view = "known"; draw();
  }

  m.el.addEventListener("click", e => {
    const t = e.target.closest("button"), d = t?.dataset;
    if (!t || t.disabled) return;
    const busy = p => { t.disabled = true; p.then(() => { if (view === "scan") snap(); }, () => { t.disabled = false; }); };
    if (d.gone) busy(gone(+d.ing, +d.gone));
    else if (d.add) busy(add(+d.add));
    else if (d.link) busy(link(+d.link));
    else if (d.n) {
      count = Math.max(1, count + +d.n);
      $$("[data-n]", box).forEach(b => { b.disabled = +b.dataset.n < 0 && count < 2; });
      $$(".packs b", box).forEach(b => { b.textContent = count; });
    }
    else if (d.new) addIngredient({ space: d.new, scan: { code, product, note, done: ing => { if (!closed) { next(ing ? `Added ${ing.name}` : ""); snap(); } } } });
    else if ("next" in d) { next(); snap(); }
    else if ("finish" in d) closeModal(m);
  });
  m.el.addEventListener("change", e => {
    if (e.target.matches("[data-scan]")) scanBarcode(e.target).then(c => { if (c && !closed) found(c); });
  });
  m.el.addEventListener("input", e => {
    if (e.target.matches("[data-find]")) $("[data-found]", box).innerHTML = pickHtml(e.target.value);
  });
  m.el.addEventListener("submit", e => { e.preventDefault(); const v = e.target.elements.code.value.trim(); if (v) found(v); });

  draw(); snap(); watch();
}

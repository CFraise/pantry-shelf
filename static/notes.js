"use strict";
// ── Claude notes: photos and notes to go through later on the command line ──

// Kept outside the page, so a redraw or a look at another page doesn't lose it.
const NOTE = { text: "", photos: [], busy: false, max: 6 };       // photos: [{blob, url}]
const openNotes = () => (S.claude_notes || []).filter(n => !n.done_at).length;

route(/^\/notes$/, () => {
  const notes = S.claude_notes || [], open = notes.filter(n => !n.done_at), done = notes.filter(n => n.done_at);
  window.afterRender = wireNotes;
  return `${backBtn("#/")}
    <header class="page"><h1>📝 Claude notes</h1><p>Leave a photo or a note, then go through them with Claude later</p></header>
    <div class="card note-new"><textarea id="note-text" rows="3" placeholder="What should be done with this?">${esc(NOTE.text)}</textarea>
      <div class="photo-pages" id="note-photos"></div>
      <div class="photo-add"><label class="btn">📷 Take a photo<input type="file" accept="image/*" capture="environment" hidden data-notefile></label>
        <label class="btn">🖼️ Choose photos<input type="file" accept="image/*" multiple hidden data-notefile></label></div>
      <button class="btn primary" data-act="note-save">Save note</button></div>
    ${open.length ? `<div class="note-list">${open.map(noteCard).join("")}</div>` : `<div class="empty-note">Nothing waiting.</div>`}
    ${done.length ? `<details class="note-done"><summary>Done (${done.length})</summary><div class="note-list">${done.map(noteCard).join("")}</div></details>` : ""}`;
});

function noteCard(n) {
  return `<div class="card note ${n.done_at ? "done" : ""}">
    ${n.images.length ? `<div class="photo-pages">${n.images.map((i, k) => `<a class="photo-page" href="${imgSrc(i)}" target="_blank"><img src="${imgSrc(i)}" alt="Photo ${k + 1}" loading="lazy"></a>`).join("")}</div>` : ""}
    ${n.text ? `<p class="note-text">${esc(n.text)}</p>` : ""}
    ${IX.ing.has(n.ingredient_id) ? `<button class="btn small" data-act="ing" data-id="${n.ingredient_id}" style="align-self:flex-start">Open ${esc(IX.ing.get(n.ingredient_id).name)}</button>` : ""}
    ${n.reply ? `<p class="note-text note-reply"><b>Claude:</b> ${esc(n.reply)}</p>` : ""}
    <div class="note-foot"><small class="muted">#${n.id} · ${fmtDate(n.created_at)}</small>
      <button class="btn small" data-act="note-edit" data-id="${n.id}">✏️ Edit</button>
      <button class="btn small" data-act="note-done" data-id="${n.id}" data-done="${n.done_at ? "" : 1}">${n.done_at ? "↩ Reopen" : "✓ Done"}</button>
      <button class="btn small" data-act="note-del" data-id="${n.id}" aria-label="Delete note ${n.id}">🗑️</button></div></div>`;
}

function drawNotePhotos() {
  const el = $("#note-photos"), save = $("[data-act=note-save]");
  if (!el) return;
  el.innerHTML = NOTE.photos.map((p, i) => `<div class="photo-page"><img src="${p.url}" alt="Photo ${i + 1}">
    ${NOTE.busy ? "" : `<button data-act="note-drop" data-i="${i}" aria-label="Remove photo ${i + 1}">✕</button>`}</div>`).join("");
  $(".note-new .photo-add").hidden = NOTE.busy || NOTE.photos.length >= NOTE.max;
  $("#note-text").readOnly = NOTE.busy;
  save.disabled = NOTE.busy || (!NOTE.text.trim() && !NOTE.photos.length);
  save.innerHTML = NOTE.busy ? `<span class="spinner small"></span> Saving…` : "Save note";
}

async function addNotePhotos(files) {
  if (files.length > NOTE.max - NOTE.photos.length) toast(`Up to ${NOTE.max} photos in a note`, { err: true });
  for (const f of files) {
    const blob = await shrinkPhoto(f);
    if (NOTE.busy || NOTE.photos.length >= NOTE.max) return;
    NOTE.photos.push({ blob, url: URL.createObjectURL(blob) });
    drawNotePhotos();
  }
}

function wireNotes() {
  const box = $("#note-text");
  box.oninput = () => { NOTE.text = box.value; drawNotePhotos(); };
  box.onpaste = e => {                          // a copied screenshot
    const pics = [...e.clipboardData.files].filter(f => f.type.startsWith("image/"));
    if (pics.length) { e.preventDefault(); addNotePhotos(pics); }
  };
  $$("[data-notefile]").forEach(i => { i.onchange = () => { const f = [...i.files]; i.value = ""; addNotePhotos(f); }; });
  drawNotePhotos();
}

ACT["note-drop"] = el => { URL.revokeObjectURL(NOTE.photos.splice(+el.dataset.i, 1)[0].url); drawNotePhotos(); };
ACT["note-save"] = async () => {
  if (NOTE.busy) return;
  NOTE.busy = true; drawNotePhotos();
  const fd = new FormData();
  fd.append("text", NOTE.text);
  NOTE.photos.forEach((p, i) => fd.append("file", p.blob, `photo${i + 1}.jpg`));
  try {
    await api("POST", "/api/notes", fd);
    NOTE.photos.forEach(p => URL.revokeObjectURL(p.url));
    NOTE.text = ""; NOTE.photos = [];
    toast("Note saved");
  } catch (e) { toast(e.message, { err: true }); }      // what was typed stays put
  NOTE.busy = false;
  await refresh().catch(() => drawNotePhotos());
};
ACT["note-done"] = el => act(() => api("PATCH", `/api/notes/${el.dataset.id}`, { done: !!el.dataset.done })).catch(() => {});
ACT["note-del"] = async el => {
  if (await confirmBox("Delete this note and its photos?", { yes: "Delete", danger: true }))
    act(() => api("DELETE", `/api/notes/${el.dataset.id}`), { ok: "Note deleted" }).catch(() => {});
};
ACT["note-edit"] = el => {
  const n = S.claude_notes.find(x => x.id === +el.dataset.id);
  const m = openModal(`<h2>Edit note</h2><textarea rows="6">${esc(n.text)}</textarea>
    <div class="actions"><button class="btn" data-no>Cancel</button><button class="btn primary" data-yes>Save</button></div>`);
  $("[data-no]", m.el).onclick = () => closeModal(m);
  $("[data-yes]", m.el).onclick = () => act(() => api("PATCH", `/api/notes/${n.id}`, { text: $("textarea", m.el).value })).then(() => closeModal(m), () => {});
};

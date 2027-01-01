"""Import a Paprika Recipe Manager export.

``.paprikarecipes`` is a zip with one ``.paprikarecipe`` per recipe, and each
of those is gzipped JSON with the photo inside as base64. Big exports take
minutes on a Pi, so this runs in the background and the browser polls it.
"""
from __future__ import annotations

import base64
import gzip
import io
import json
import os
import re
import threading
import uuid
import zipfile
from datetime import datetime

import db
import recipe_text
import sources
import store

MAX_ENTRY = 80 * 1024 * 1024          # one unzipped recipe, photos included

_job: dict | None = None
_lock = threading.Lock()


def status(job_id: str) -> dict:
    if not _job or _job["id"] != job_id:
        raise store.NotFound("that import isn't running any more")
    return _job


def start(path: str) -> dict:
    """Import the file at ``path`` (deleted afterwards)."""
    global _job
    with _lock:
        if _job and _job["state"] == "running":
            os.remove(path)
            raise store.BadRequest("Another import is still running")
        _job = {"id": uuid.uuid4().hex, "state": "running", "total": 0, "done": 0, "added": 0,
                "skipped": 0, "no_photo": 0, "failed": [], "error": None}
    threading.Thread(target=_run, args=(path, _job), daemon=True, name="paprika").start()
    return _job


def _gunzip(data: bytes) -> bytes:
    with gzip.GzipFile(fileobj=io.BytesIO(data)) as g:
        out = g.read(MAX_ENTRY + 1)
    if len(out) > MAX_ENTRY:
        raise ValueError("recipe is too large")
    return out


def _entries(path: str):
    """(name, bytes of gzipped JSON) for each recipe; first yields the count."""
    with open(path, "rb") as f:
        magic = f.read(2)
    if magic == b"\x1f\x8b":                      # a single .paprikarecipe
        yield 1
        with open(path, "rb") as f:
            yield "recipe", f.read()
    elif magic == b"PK":
        with zipfile.ZipFile(path) as z:
            infos = [i for i in z.infolist() if i.filename.lower().endswith(".paprikarecipe")]
            yield len(infos)
            for i in infos:
                yield (os.path.basename(i.filename).rsplit(".", 1)[0],
                       z.read(i) if i.file_size <= MAX_ENTRY else b"")
    else:
        yield 0


def _run(path: str, job: dict) -> None:
    try:
        with db.tx() as c:
            seen = {r[0] for r in c.execute("SELECT import_uid FROM recipes WHERE import_uid != ''")}
            same = {(r[0].lower(), r[1]) for r in c.execute("SELECT title, source_url FROM recipes")}
            cols = {r[1].lower(): r[0] for r in c.execute("SELECT id, name FROM recipe_collections")}
        entries = _entries(path)
        job["total"] = next(entries)
        if not job["total"]:
            raise ValueError("That isn't a Paprika export. In Paprika, choose Export and the “Paprika Recipe Format”.")
        for name, raw in entries:
            try:
                p = json.loads(_gunzip(raw))
                _one(p, job, seen, same, cols)
            except Exception as e:  # noqa: BLE001 - one bad recipe mustn't stop the rest
                print(f"[paprika] {name}: {type(e).__name__}: {e}")
                job["failed"].append(name)
            job["done"] += 1
        job["state"] = "done"
    except Exception as e:  # noqa: BLE001
        job["error"] = str(e) or type(e).__name__
        job["state"] = "failed"
    finally:
        try:
            os.remove(path)
        except OSError:
            pass


def _lines(text) -> list[str]:
    """Paprika keeps lists as text, one per line, with a little markup."""
    out = []
    for l in str(text or "").replace("\r", "").split("\n"):
        l = re.sub(r"\[photo:[^\]]*\]", "", l)
        l = re.sub(r"\[recipe:([^\]]*)\]", r"\1", l)
        l = re.sub(r"\[([^\]]+)\]\((https?://[^)]+)\)", r"\1", l)
        l = re.sub(r"\*\*(.+?)\*\*", r"\1", l)
        if l.strip():
            out.append(l.strip())
    return out


def _photo(p: dict) -> str | None:
    """The biggest picture in the recipe (photo_data is often a thumbnail)."""
    cands = [p.get("photo_data")] + [x.get("data") for x in p.get("photos") or [] if isinstance(x, dict)]
    for data in sorted((d for d in cands if d), key=len, reverse=True):
        try:
            return sources.save_image_bytes(base64.b64decode(data))
        except Exception as e:  # noqa: BLE001
            print(f"[paprika] photo skipped: {e}")
    return None


def _one(p: dict, job: dict, seen: set, same: set, cols: dict) -> None:
    title = str(p.get("name") or "").strip() or "Untitled recipe"
    url = str(p.get("source_url") or "").strip()
    if not re.match(r"^https?://", url):
        url = str(p.get("source") or "").strip()       # a cookbook, or a person
    uid = str(p.get("uid") or "")
    if uid in seen or (title.lower(), url) in same:
        job["skipped"] += 1
        return

    notes = [str(p.get("notes") or "").strip()]
    if p.get("difficulty"):
        notes.append(f"Difficulty: {str(p['difficulty']).strip()}")
    if str(p.get("nutritional_info") or "").strip():
        notes.append(f"Nutrition:\n{str(p['nutritional_info']).strip()}")

    ids = []
    for name in p.get("categories") or []:
        name = str(name).strip()
        if not name:
            continue
        if name.lower() not in cols:
            cols[name.lower()] = store.create_collection(name)["id"]
        ids.append(cols[name.lower()])
    if not ids:                                       # not sorted in Paprika: only into ones that exist
        ids = [cols[n.lower()] for n in recipe_text.guess_categories(title) if n.lower() in cols]

    try:
        created = datetime.fromisoformat(str(p.get("created") or "")).isoformat(timespec="seconds")
    except ValueError:
        created = None
    image = _photo(p)
    if not image and (p.get("photo_data") or p.get("photo")):
        job["no_photo"] += 1
    try:
        store.create_recipe({
            "title": title, "source_url": url, "image": image,
            "description": str(p.get("description") or ""), "servings": p.get("servings"),
            "prep_time": str(p.get("prep_time") or ""), "cook_time": str(p.get("cook_time") or ""),
            "total_time": str(p.get("total_time") or ""), "rating": p.get("rating") or 0,
            "ingredients": recipe_text.mark_headings(_lines(p.get("ingredients"))),
            "directions": recipe_text.mark_headings(_lines(p.get("directions")), steps=True),
            "notes": "\n\n".join(n for n in notes if n), "collections": ids,
        }, created_at=created, import_uid=uid)
    except Exception:
        sources.delete_image(image)
        raise
    seen.add(uid)
    same.add((title.lower(), url))
    job["added"] += 1

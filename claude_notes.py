"""Notes and photos left in the app for Claude to go through later.

They're written on the "Claude notes" page, or ticked while adding an
ingredient (see REQUESTS), and read from the command line:

    docker exec pantry-shelf python claude_notes.py                    open notes
    docker exec pantry-shelf python claude_notes.py all                finished ones too
    docker exec pantry-shelf python claude_notes.py done 3 "What I did"
"""
from __future__ import annotations

import json
import sys

import db
import sources
from store import BadRequest, NotFound, _clean

REQUESTS = {        # boxes to tick while adding an ingredient
    "review": "Review the description of {name}: check what was imported, that it reads like the others, and the category.",
    "container": "Draw a container for {name} in the style of the others.",
}
MAX_PHOTOS = 6
EDGE = 1800                      # bigger than ingredient pictures, so small print can be read


def _rows(c, where: str = "", args: tuple = ()) -> list[dict]:
    out = db.rows(c.execute(f"SELECT * FROM claude_notes {where} ORDER BY done_at IS NOT NULL, id DESC", args))
    for n in out:
        n["images"] = json.loads(n["images"])
    return out


def all_notes() -> list[dict]:
    """Open ones first, newest at the top."""
    with db.tx() as c:
        return _rows(c)


def _get(c, nid: int) -> dict:
    n = _rows(c, "WHERE id = ?", (nid,))
    if not n:
        raise NotFound("note not found")
    return n[0]


def create(text: str, photos: list[bytes]) -> dict:
    text = _clean(text).replace("\r\n", "\n")        # how browsers send a form's line breaks
    if not text and not photos:
        raise BadRequest("Write something or add a photo")
    if len(photos) > MAX_PHOTOS:
        raise BadRequest(f"Up to {MAX_PHOTOS} photos in a note")
    images: list[str] = []
    try:
        for p in photos:
            try:
                images.append(sources.save_image_bytes(p, EDGE))
            except Exception as e:  # noqa: BLE001 - PIL raises many types for bad files
                raise BadRequest(f"Couldn't read that photo ({e})")
        with db.tx() as c:
            nid = c.execute("INSERT INTO claude_notes (text, images, created_at) VALUES (?, ?, ?)",
                            (text, json.dumps(images), db.now())).lastrowid
            return _get(c, nid)
    except Exception:
        for i in images:
            sources.delete_image(i)
        raise


def request_for(c, iid: int, name: str, asks) -> None:
    """A note for each box ticked while adding ingredient ``iid`` (inside its transaction)."""
    for k, text in REQUESTS.items():
        if k in asks:
            c.execute("INSERT INTO claude_notes (ingredient_id, text, created_at) VALUES (?, ?, ?)", (iid, text.format(name=name), db.now()))


def _about(iid: int) -> list[str]:
    """What's known about a request's ingredient, for the command line."""
    with db.tx() as c:
        i = db.row(c.execute("SELECT * FROM ingredients WHERE id = ?", (iid,)))
        spots = db.rows(c.execute("SELECT space, container, container_qty FROM stock WHERE ingredient_id = ?", (iid,)))
    out = [f"ingredient {iid}: {i['name']}"] + [f"{k}: {i[k]}" for k in ("brand", "category", "description", "notes", "barcodes", "form", "color") if i[k]]
    if i["image"]:
        out.append(f"photo: data/images/{i['image']}")
    return out + [f"{s['space']}: {' '.join(x for x in (s['container'], s['container_qty']) if x) or 'no container'}" for s in spots]


def update(nid: int, body: dict) -> dict:
    with db.tx() as c:
        n = _get(c, nid)
        text = _clean(body["text"]) if "text" in body else n["text"]
        if not text and not n["images"]:
            raise BadRequest("Write something, or delete the note")
        reply = _clean(body["reply"]) if "reply" in body else n["reply"]
        done = n["done_at"]
        if "done" in body:
            done = (done or db.now()) if body["done"] else None
        c.execute("UPDATE claude_notes SET text = ?, reply = ?, done_at = ? WHERE id = ?", (text, reply, done, nid))
        return _get(c, nid)


def delete(nid: int) -> None:
    with db.tx() as c:
        n = _get(c, nid)
        c.execute("DELETE FROM claude_notes WHERE id = ?", (nid,))
    for i in n["images"]:
        sources.delete_image(i)


def _main(args: list[str]) -> int:
    if args and args[0] == "done" and len(args) in (2, 3) and args[1].isdigit():
        try:
            update(int(args[1]), {"done": True, **({"reply": args[2]} if len(args) == 3 else {})})
        except NotFound as e:
            print(e)
            return 1
        print(f"Note {args[1]} marked done")
        return 0
    if args not in ([], ["all"]):
        print(__doc__)
        return 2
    notes = [n for n in all_notes() if args or not n["done_at"]]
    for n in notes:
        print(f"#{n['id']}  {n['created_at']}{'  (done ' + n['done_at'] + ')' if n['done_at'] else ''}")
        print("  " + (n["text"] or "(no text)").replace("\n", "\n  "))
        for i in n["images"]:
            print(f"  photo: data/images/{i}")
        for l in _about(n["ingredient_id"]) if n["ingredient_id"] else []:
            print("    " + l)
        if n["reply"]:
            print("  reply: " + n["reply"])
        print()
    if not notes:
        print("No notes waiting")
    return 0


if __name__ == "__main__":
    sys.exit(_main(sys.argv[1:]))

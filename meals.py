"""The meal plan (what goes in which slot of which day) and the cooking log
("I made this": a date, a rating and how it went)."""
from __future__ import annotations

from datetime import date, timedelta

import db
from store import BadRequest, NotFound, _clean

# In the order they come in a day. snack1 is between breakfast and lunch,
# snack2 between lunch and dinner, dessert after dinner.
SLOTS = ("breakfast", "snack1", "lunch", "snack2", "dinner", "dessert")


def _date(v) -> str:
    try:
        return date.fromisoformat(str(v or "")[:10]).isoformat()
    except ValueError:
        raise BadRequest("that isn't a date")


def monday(d: date) -> date:
    return d - timedelta(days=d.weekday())


# ── plan ──────────────────────────────────────────────────────────────────────

def week(start: str) -> dict:
    """Monday to Sunday around ``start``. ``made`` = it was cooked that day."""
    mon = monday(date.fromisoformat(_date(start)))
    days = (mon.isoformat(), (mon + timedelta(days=6)).isoformat())
    with db.tx() as c:
        entries = db.rows(c.execute(
            "SELECT p.*, EXISTS (SELECT 1 FROM cooks k WHERE k.recipe_id = p.recipe_id AND k.made_on = p.date) AS made "
            "FROM meal_plan p WHERE date BETWEEN ? AND ? ORDER BY date, id", days))
    return {"start": days[0], "entries": entries}


def _what(c, body: dict) -> tuple[int | None, str]:
    """(recipe id, title). The title is kept so a deleted recipe still reads."""
    rid = int(body["recipe_id"]) if body.get("recipe_id") else None
    if rid:
        r = c.execute("SELECT title FROM recipes WHERE id = ?", (rid,)).fetchone()
        if not r:
            raise NotFound("recipe not found")
        return rid, r[0]
    title = _clean(str(body.get("title") or ""))[:120]
    if not title:
        raise BadRequest("pick a recipe or type a name")
    return None, title


def add_plan(body: dict) -> dict:
    day, slot = _date(body.get("date")), body.get("slot")
    if slot not in SLOTS:
        raise BadRequest("unknown meal")
    with db.tx() as c:
        rid, title = _what(c, body)
        pid = c.execute("INSERT INTO meal_plan (date, slot, recipe_id, title, created_at) VALUES (?, ?, ?, ?, ?)",
                        (day, slot, rid, title, db.now())).lastrowid
        return db.row(c.execute("SELECT * FROM meal_plan WHERE id = ?", (pid,)))


def update_plan(pid: int, body: dict) -> dict:
    with db.tx() as c:
        old = db.row(c.execute("SELECT * FROM meal_plan WHERE id = ?", (pid,)))
        if not old:
            raise NotFound("that meal isn't in the plan any more")
        day = _date(body["date"]) if "date" in body else old["date"]
        slot = body.get("slot", old["slot"])
        if slot not in SLOTS:
            raise BadRequest("unknown meal")
        rid, title = _what(c, body) if ("recipe_id" in body or "title" in body) else (old["recipe_id"], old["title"])
        c.execute("UPDATE meal_plan SET date = ?, slot = ?, recipe_id = ?, title = ? WHERE id = ?",
                  (day, slot, rid, title, pid))
        return db.row(c.execute("SELECT * FROM meal_plan WHERE id = ?", (pid,)))


def delete_plan(pid: int) -> None:
    with db.tx() as c:
        c.execute("DELETE FROM meal_plan WHERE id = ?", (pid,))


def summary(c) -> dict:
    """For the home button: meals planned this week, and tonight's dinner."""
    today = date.today()
    mon = monday(today)
    n = c.execute("SELECT COUNT(*) FROM meal_plan WHERE date BETWEEN ? AND ?",
                  (mon.isoformat(), (mon + timedelta(days=6)).isoformat())).fetchone()[0]
    tonight = [r[0] for r in c.execute(
        "SELECT COALESCE(r.title, p.title) FROM meal_plan p LEFT JOIN recipes r ON r.id = p.recipe_id "
        "WHERE p.date = ? AND p.slot = 'dinner' ORDER BY p.id", (today.isoformat(),))]
    return {"week": n, "tonight": tonight}


# ── cooking log ───────────────────────────────────────────────────────────────

def _rating(v):
    """Half stars from 0.5 to 5, or None."""
    if v in (None, "", 0):
        return None
    try:
        return max(0.5, min(5.0, round(float(v) * 2) / 2))
    except (TypeError, ValueError):
        raise BadRequest("rating must be a number")


def list_cooks(rid: int | None = None) -> list[dict]:
    with db.tx() as c:
        return db.rows(c.execute(
            "SELECT k.*, r.title, r.image FROM cooks k JOIN recipes r ON r.id = k.recipe_id "
            + ("WHERE k.recipe_id = ? " if rid else "") + "ORDER BY k.made_on DESC, k.id DESC", (rid,) if rid else ()))


def add_cook(body: dict) -> dict:
    rid = int(body.get("recipe_id") or 0)
    made, rating = _date(body.get("made_on")), _rating(body.get("rating"))
    with db.tx() as c:
        r = c.execute("SELECT rating FROM recipes WHERE id = ?", (rid,)).fetchone()
        if not r:
            raise NotFound("recipe not found")
        kid = c.execute("INSERT INTO cooks (recipe_id, made_on, rating, notes, created_at) VALUES (?, ?, ?, ?, ?)",
                        (rid, made, rating, _clean(str(body.get("notes") or "")), db.now())).lastrowid
        # The recipe's own stars are yours to set; a first rating just fills them in.
        if rating and not r[0]:
            c.execute("UPDATE recipes SET rating = ? WHERE id = ?", (int(rating + 0.5), rid))
        return db.row(c.execute("SELECT * FROM cooks WHERE id = ?", (kid,)))


def update_cook(kid: int, body: dict) -> dict:
    with db.tx() as c:
        old = db.row(c.execute("SELECT * FROM cooks WHERE id = ?", (kid,)))
        if not old:
            raise NotFound("that entry is gone")
        c.execute("UPDATE cooks SET made_on = ?, rating = ?, notes = ? WHERE id = ?", (
            _date(body["made_on"]) if "made_on" in body else old["made_on"],
            _rating(body["rating"]) if "rating" in body else old["rating"],
            _clean(str(body["notes"] or "")) if "notes" in body else old["notes"], kid))
        return db.row(c.execute("SELECT * FROM cooks WHERE id = ?", (kid,)))


def delete_cook(kid: int) -> None:
    with db.tx() as c:
        c.execute("DELETE FROM cooks WHERE id = ?", (kid,))

"""SQLite storage for Pantry Shelf.

One file (``$DATA_DIR/pantry.db``) holds everything: the kitchen/pantry
location tree, ingredients and where their stock sits, grocery lists, the
put-away list, purchase history and the recipe book. Koillection only gets a
read-only mirror of the ingredients (see koi_mirror.py).
"""
from __future__ import annotations

import json
import os
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime

DATA_DIR = os.environ.get("DATA_DIR", os.path.join(os.path.dirname(__file__), "data"))
DB_PATH = os.path.join(DATA_DIR, "pantry.db")
IMAGE_DIR = os.path.join(DATA_DIR, "images")

LEVEL_MAX = 10          # stock levels run 0 (empty) .. 10 (full)

DEFAULT_RECIPE_COLLECTIONS = [
    "Breakfast", "Lunch", "Dinner", "Dessert", "Salad", "Appetizer", "Sides", "Snack", "Baking", "Drinks",
    "Component",      # something you make to cook with: broth, a spice mix, simple syrup
]

SCHEMA = """
CREATE TABLE IF NOT EXISTS locations (
    id         INTEGER PRIMARY KEY,
    space      TEXT NOT NULL CHECK (space IN ('kitchen', 'pantry')),
    kind       TEXT NOT NULL CHECK (kind IN ('area', 'shelf', 'bin')),
    parent_id  INTEGER REFERENCES locations(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    subtitle   TEXT NOT NULL DEFAULT '',
    image      TEXT,
    icon       TEXT NOT NULL DEFAULT '',
    position   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS ingredients (
    id           INTEGER PRIMARY KEY,
    name         TEXT NOT NULL,
    label_name   TEXT NOT NULL DEFAULT '',         -- short name for the jar label; '' = use name
    description  TEXT NOT NULL DEFAULT '',
    category     TEXT NOT NULL DEFAULT '',
    brand        TEXT NOT NULL DEFAULT '',
    image        TEXT,
    color        TEXT NOT NULL DEFAULT '',         -- '#rrggbb' chosen by hand, up to 4 joined by ',' for a mix; '' = read it from the photo
    form         TEXT NOT NULL DEFAULT '',         -- what it looks like in a jar, see store.FORMS; '' = powder
    source       TEXT NOT NULL DEFAULT 'manual',   -- manual / mealdb / off
    source_ref   TEXT NOT NULL DEFAULT '',         -- mealdb name / OFF barcode
    barcodes     TEXT NOT NULL DEFAULT '',         -- packets it comes in, joined by ',' (see barcode.clean)
    notes        TEXT NOT NULL DEFAULT '',
    archived     INTEGER NOT NULL DEFAULT 0,
    koi_item_id  TEXT,
    koi_state    TEXT,                             -- JSON: datum ids + last pushed values
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
);

-- One row per place an ingredient is kept. An ingredient can be in the
-- kitchen and the pantry at once, or (a duplicate) twice in the same space.
CREATE TABLE IF NOT EXISTS stock (
    id             INTEGER PRIMARY KEY,
    ingredient_id  INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
    space          TEXT NOT NULL CHECK (space IN ('kitchen', 'pantry')),
    location_id    INTEGER REFERENCES locations(id) ON DELETE SET NULL,
    level          INTEGER NOT NULL DEFAULT 10,
    container      TEXT NOT NULL DEFAULT '',
    container_qty  TEXT NOT NULL DEFAULT '',
    packs          INTEGER,                        -- unopened packets here; NULL = one container with a level. See store._sync_packs
    refill_qty     TEXT NOT NULL DEFAULT '',
    price          REAL,
    best_by        TEXT NOT NULL DEFAULT '',       -- YYYY-MM-DD printed on the packet; '' = not filled in
    date_kind      TEXT NOT NULL DEFAULT 'best',   -- what that date is: best (before) / expires
    refill         INTEGER NOT NULL DEFAULT 0,     -- 1 = tops up another spot (a jug for the bottle), so not a duplicate of it
    updated_at     TEXT NOT NULL
);

-- Grocery, packing and chore lists.
CREATE TABLE IF NOT EXISTS grocery_lists (
    id          INTEGER PRIMARY KEY,
    name        TEXT NOT NULL,
    store       TEXT NOT NULL DEFAULT '',
    kind        TEXT NOT NULL DEFAULT 'grocery',   -- grocery / packing / chores
    saved       INTEGER NOT NULL DEFAULT 0,        -- 1 = kept to start new lists from, never ticked off itself
    pinned      INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL,
    done_at     TEXT
);

CREATE TABLE IF NOT EXISTS grocery_items (
    id             INTEGER PRIMARY KEY,
    list_id        INTEGER NOT NULL REFERENCES grocery_lists(id) ON DELETE CASCADE,
    ingredient_id  INTEGER REFERENCES ingredients(id) ON DELETE SET NULL,
    recipe_id      INTEGER REFERENCES recipes(id) ON DELETE SET NULL,
    text           TEXT NOT NULL,
    qty            TEXT NOT NULL DEFAULT '',
    source         TEXT NOT NULL DEFAULT 'manual',   -- manual / pantry / kitchen / recipe / staple
    checked        INTEGER NOT NULL DEFAULT 0,
    checked_at     TEXT,
    purchase_id    INTEGER,
    position       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS putaway (
    id             INTEGER PRIMARY KEY,
    ingredient_id  INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
    qty            TEXT NOT NULL DEFAULT '',
    list_id        INTEGER,
    created_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS purchases (
    id             INTEGER PRIMARY KEY,
    ingredient_id  INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
    bought_at      TEXT NOT NULL,
    qty            TEXT NOT NULL DEFAULT '',
    price          REAL,
    store          TEXT NOT NULL DEFAULT '',
    list_id        INTEGER
);

CREATE TABLE IF NOT EXISTS recipes (
    id           INTEGER PRIMARY KEY,
    title        TEXT NOT NULL,
    source_url   TEXT NOT NULL DEFAULT '',     -- a link, or words: "Grandma", a cookbook
    image        TEXT,
    description  TEXT NOT NULL DEFAULT '',
    servings     TEXT NOT NULL DEFAULT '',
    prep_time    TEXT NOT NULL DEFAULT '',
    cook_time    TEXT NOT NULL DEFAULT '',
    total_time   TEXT NOT NULL DEFAULT '',
    ingredients  TEXT NOT NULL DEFAULT '[]',   -- JSON list of ingredient lines; "# …" is a section heading (see recipe_text.py)
    directions   TEXT NOT NULL DEFAULT '[]',   -- JSON list of steps, with headings the same way
    links        TEXT NOT NULL DEFAULT '{}',   -- JSON {line index: ingredient id, or 0 = "not tracked"}
    notes        TEXT NOT NULL DEFAULT '',
    rating       INTEGER NOT NULL DEFAULT 0,
    import_uid   TEXT NOT NULL DEFAULT '',     -- Paprika's id, so re-importing skips it
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recipe_collections (
    id        INTEGER PRIMARY KEY,
    name      TEXT NOT NULL UNIQUE,
    position  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS recipe_collection_links (
    recipe_id      INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    collection_id  INTEGER NOT NULL REFERENCES recipe_collections(id) ON DELETE CASCADE,
    PRIMARY KEY (recipe_id, collection_id)
);

-- A spot's level going up a lot (topping a jar back up). Drives the
-- "most used" sort; see store._note_refill.
CREATE TABLE IF NOT EXISTS refills (
    id             INTEGER PRIMARY KEY,
    ingredient_id  INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
    stock_id       INTEGER,
    from_level     INTEGER NOT NULL,
    to_level       INTEGER NOT NULL,
    at             TEXT NOT NULL
);

-- Meals planned per day. recipe_id is NULL for a typed-in name; title is
-- kept either way so deleting a recipe leaves the plan readable.
CREATE TABLE IF NOT EXISTS meal_plan (
    id          INTEGER PRIMARY KEY,
    date        TEXT NOT NULL,                   -- YYYY-MM-DD
    slot        TEXT NOT NULL,                   -- see meals.SLOTS
    recipe_id   INTEGER REFERENCES recipes(id) ON DELETE SET NULL,
    title       TEXT NOT NULL,
    created_at  TEXT NOT NULL
);

-- "I made this": one row each time a recipe is cooked.
CREATE TABLE IF NOT EXISTS cooks (
    id          INTEGER PRIMARY KEY,
    recipe_id   INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    made_on     TEXT NOT NULL,                   -- YYYY-MM-DD
    rating      REAL,                            -- half stars, NULL = not rated
    notes       TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL
);

-- Photos and notes left for Claude, see claude_notes.py. One with an ingredient
-- is a request ticked while adding it.
CREATE TABLE IF NOT EXISTS claude_notes (
    id          INTEGER PRIMARY KEY,
    ingredient_id  INTEGER REFERENCES ingredients(id) ON DELETE CASCADE,
    text        TEXT NOT NULL DEFAULT '',
    images      TEXT NOT NULL DEFAULT '[]',      -- JSON list of file names in images/
    reply       TEXT NOT NULL DEFAULT '',        -- what was done about it
    created_at  TEXT NOT NULL,
    done_at     TEXT
);

CREATE INDEX IF NOT EXISTS idx_plan_date ON meal_plan(date);
CREATE INDEX IF NOT EXISTS idx_cooks_recipe ON cooks(recipe_id, made_on);
CREATE INDEX IF NOT EXISTS idx_refills_ing ON refills(ingredient_id);
CREATE INDEX IF NOT EXISTS idx_stock_ingredient ON stock(ingredient_id);
CREATE INDEX IF NOT EXISTS idx_stock_location ON stock(location_id);
CREATE INDEX IF NOT EXISTS idx_items_list ON grocery_items(list_id);
CREATE INDEX IF NOT EXISTS idx_purchases_ing ON purchases(ingredient_id, bought_at);
"""

_lock = threading.RLock()


def now() -> str:
    return datetime.now().isoformat(timespec="seconds")


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=30, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    # In WAL mode NORMAL is still crash-safe (no corruption); it just skips the
    # disk flush on every commit, which was costing ~0.5 s per save.
    conn.execute("PRAGMA synchronous = NORMAL")
    return conn


_conn: sqlite3.Connection | None = None


@contextmanager
def tx():
    """A connection inside one transaction. One connection is shared and kept
    open (reopening it forced a slow flush on every save); the lock serialises
    access so the gunicorn threads never use it at the same time."""
    global _conn
    with _lock:
        if _conn is None:
            _conn = connect()
        try:
            yield _conn
            _conn.commit()
        except Exception:
            _conn.rollback()
            raise


def init() -> None:
    os.makedirs(IMAGE_DIR, exist_ok=True)
    with tx() as c:
        c.executescript(SCHEMA)
        # Columns added after the first release (also upgrades a restored backup).
        for table, col in (("ingredients", "label_name"), ("ingredients", "color"), ("ingredients", "form"), ("ingredients", "barcodes"), ("recipes", "import_uid")):
            if col not in {r["name"] for r in c.execute(f"PRAGMA table_info({table})")}:
                c.execute(f"ALTER TABLE {table} ADD COLUMN {col} TEXT NOT NULL DEFAULT ''")
        if "packs" not in {r["name"] for r in c.execute("PRAGMA table_info(stock)")}:
            c.execute("ALTER TABLE stock ADD COLUMN packs INTEGER")
        for col, default in (("best_by", ""), ("date_kind", "best")):
            if col not in {r["name"] for r in c.execute("PRAGMA table_info(stock)")}:
                c.execute(f"ALTER TABLE stock ADD COLUMN {col} TEXT NOT NULL DEFAULT '{default}'")
        for table, col, spec in (("stock", "refill", "INTEGER NOT NULL DEFAULT 0"), ("grocery_lists", "kind", "TEXT NOT NULL DEFAULT 'grocery'"),
                                 ("grocery_lists", "saved", "INTEGER NOT NULL DEFAULT 0")):
            if col not in {r["name"] for r in c.execute(f"PRAGMA table_info({table})")}:
                c.execute(f"ALTER TABLE {table} ADD COLUMN {col} {spec}")
        if "ingredient_id" not in {r["name"] for r in c.execute("PRAGMA table_info(claude_notes)")}:
            c.execute("ALTER TABLE claude_notes ADD COLUMN ingredient_id INTEGER REFERENCES ingredients(id) ON DELETE CASCADE")
        if not c.execute("SELECT 1 FROM recipe_collections LIMIT 1").fetchone():
            c.executemany(
                "INSERT INTO recipe_collections (name, position) VALUES (?, ?)",
                [(n, i) for i, n in enumerate(DEFAULT_RECIPE_COLLECTIONS)],
            )


def rows(cur) -> list[dict]:
    return [dict(r) for r in cur.fetchall()]


def row(cur) -> dict | None:
    r = cur.fetchone()
    return dict(r) if r else None


def jload(text: str | None, default):
    try:
        return json.loads(text) if text else default
    except ValueError:
        return default

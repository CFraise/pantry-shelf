"""Read a recipe out of photos (a cookbook page, a recipe card, a screenshot).

Text recognition is RapidOCR, running here: no account, and photos never leave the
Pi or get saved. It returns loose lines with positions, so most of this file
puts them back in reading order (columns, wrapped lines) before handing the text to
the same parser as pasted recipes.

Recognition runs in a short-lived process of its own, as its models take several
hundred MB of memory that's only needed for a few seconds.
"""
from __future__ import annotations

import base64
import io
import json
import math
import re
import statistics
import subprocess
import sys
import threading

import recipe_text
import sources

MAX_PHOTOS = 6
EDGE = 2200                      # sharp enough for small print
UNREADABLE = "Couldn't find a recipe in that. Try a closer, brighter photo with the page flat."
_lock = threading.Lock()         # one at a time: it uses most of the Pi


class Unavailable(Exception):
    """Reading photos isn't possible right now."""


# ── recognition ───────────────────────────────────────────────────────────────

def _jpeg(content: bytes) -> str:
    from PIL import Image, ImageOps
    try:
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(content)))
        img.thumbnail((EDGE, EDGE))
        buf = io.BytesIO()
        img.convert("RGB").save(buf, "JPEG", quality=92)
    except Exception as e:  # noqa: BLE001 - PIL raises many types for bad files
        raise ValueError("One of those files isn't a photo this can open. Try a JPEG or PNG.") from e
    return base64.standard_b64encode(buf.getvalue()).decode()


def _worker() -> None:
    """The separate process: JPEGs in on stdin, [[box, text, score], …] per page out."""
    from PIL import Image
    from rapidocr import RapidOCR
    engine = RapidOCR(params={"Global.log_level": "error", "EngineConfig.onnxruntime.intra_op_num_threads": 3})

    def read(img):
        # Without its own per-line flipping, a page the wrong way up scores badly.
        buf = io.BytesIO()
        img.save(buf, "JPEG", quality=92)
        r = engine(buf.getvalue(), use_cls=False)
        found = [] if r.boxes is None else [[b.tolist(), t, float(s)] for b, t, s in zip(r.boxes, r.txts, r.scores)]
        tall = sum(math.dist(b[0], b[3]) > 1.5 * math.dist(b[0], b[1]) for b, _, _ in found) > len(found) / 2
        sure = sum(s * len(t) for _, t, s in found) / max(sum(len(t) for _, t, _ in found), 1)
        return found, tall, sure

    pages = []
    for data in json.load(sys.stdin):
        img = Image.open(io.BytesIO(base64.b64decode(data)))
        found, tall, sure = read(img)
        if found and (tall or sure < .85):         # sideways or upside down: phones get this wrong
            tries = [read(img.rotate(a, expand=True)) for a in ((90, 270) if tall else (180,))]
            best = max((t for t in tries if t[0] and not t[1]), key=lambda t: t[2], default=None)
            if best and (tall or best[2] > sure):
                found = best[0]
        pages.append(found)
    print("\n" + json.dumps(pages))


def _recognise(photos: list[bytes]) -> list:
    jpegs = json.dumps([_jpeg(p) for p in photos])
    if not _lock.acquire(timeout=60):
        raise Unavailable("Another photo is still being read. Try again in a minute.")
    try:
        p = subprocess.run([sys.executable, __file__], input=jpegs, capture_output=True, text=True,
                           timeout=60 + 30 * len(photos))
    except subprocess.TimeoutExpired as e:
        raise Unavailable("Reading that took too long. Try fewer photos at once.") from e
    finally:
        _lock.release()
    if p.returncode:
        print(f"[photo] worker exit {p.returncode}: {p.stderr[-1500:]}")
        raise Unavailable("Reading the photo failed. The server may be short on memory; try again, one page at a time.")
    return json.loads(p.stdout.strip().split("\n")[-1])


# ── reading order ─────────────────────────────────────────────────────────────

_AMOUNT_ONLY = re.compile(r"^[\d½¼¾⅓⅔⅛/.,\s–-]+\s*(?:cups?|tbsps?|tsps?|tablespoons?|teaspoons?|g|kg|ml|l|oz|lbs?)?\.?$", re.I)


def _boxes(raw: list) -> list[dict]:
    """Upright rectangles, with the photo's overall tilt taken out."""
    if not raw:
        return []
    wide = [b for b, t, _ in raw if len(t) > 8] or [b for b, _, _ in raw]
    a = -statistics.median(math.atan2(b[1][1] - b[0][1], b[1][0] - b[0][0]) for b in wide)
    out = []
    for b, text, score in raw:
        if not text.strip():
            continue
        pts = [(x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)) for x, y in b]
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        h = (math.dist(b[0], b[3]) + math.dist(b[1], b[2])) / 2
        out.append({"x0": min(xs), "x1": max(xs), "y": sum(ys) / 4, "h": h, "text": text.strip(), "score": score})
    return out


def _rows(boxes: list[dict]) -> list[dict]:
    """Top to bottom, joining pieces that sit on the same line."""
    rows: list[list[dict]] = []
    for b in sorted(boxes, key=lambda b: b["y"]):
        if rows and abs(b["y"] - statistics.mean(x["y"] for x in rows[-1])) < .5 * min(b["h"], rows[-1][0]["h"]):
            rows[-1].append(b)
        else:
            rows.append([b])
    out = []
    for r in rows:
        r.sort(key=lambda b: b["x0"])
        out.append({"x0": r[0]["x0"], "x1": max(b["x1"] for b in r), "y": statistics.mean(b["y"] for b in r),
                    "h": max(b["h"] for b in r), "text": " ".join(b["text"] for b in r), "score": min(b["score"] for b in r)})
    return out


def _join_amounts(boxes: list[dict]) -> list[dict]:
    """"2 cups      flour" set as a table is one line, not two columns."""
    boxes, out = sorted(boxes, key=lambda b: b["x0"]), []
    while boxes:
        b = boxes.pop(0)
        if _AMOUNT_ONLY.match(b["text"]):
            right = [o for o in boxes if o["x0"] > b["x1"] - b["h"] and abs(o["y"] - b["y"]) < .5 * b["h"]
                     and o["x0"] - b["x1"] < 8 * b["h"]]
            if right:
                o = right[0]
                boxes.remove(o)
                b = {**b, "x1": o["x1"], "text": f"{b['text']} {o['text']}", "score": min(b["score"], o["score"])}
        out.append(b)
    return out


def _columns(boxes: list[dict]) -> list[list[dict]]:
    """Split into blocks in reading order: whatever spans the page, then each
    column from top to bottom."""
    best, best_n = None, 1
    for g in sorted({b["x0"] - 1 for b in boxes}):
        spans = sorted(b["y"] for b in boxes if b["x0"] < g < b["x1"])
        for top, bottom in zip([-math.inf, *spans], [*spans, math.inf]):
            band = [b for b in boxes if top < b["y"] < bottom]
            left, right = [b for b in band if b["x1"] <= g], [b for b in band if b["x0"] >= g]
            n = min(len(left), len(right))
            if n <= best_n:
                continue
            gap = min(b["x0"] for b in right) - max(b["x1"] for b in left)
            overlap = min(max(b["y"] for b in left), max(b["y"] for b in right)) - \
                max(min(b["y"] for b in left), min(b["y"] for b in right))
            if gap > .7 * statistics.median(b["h"] for b in band) and overlap > 0:
                best, best_n = (top, bottom, left, right), n
    if not best:
        return [_rows(boxes)] if boxes else []
    top, bottom, left, right = best
    return (_columns([b for b in boxes if b["y"] <= top]) + _columns(left) + _columns(right)
            + _columns([b for b in boxes if b["y"] >= bottom]))


# ── lines back into a recipe ──────────────────────────────────────────────────

_ING = re.compile(r"^(?:ingredients?|you(?:'|’)?ll need|what you need)\b.{0,25}$", re.I)
_DIR = re.compile(r"^(?:directions?|instructions?|method|steps|preparation|how to make(?: it)?)\s*:?$", re.I)
_NOTE = re.compile(r"^(?:(?:cook|chef|baker)(?:'|’)?s?(?:'|’)? )?(?:notes?|tips?|variations?|nutrition(?:al)?(?: information| facts)?)\s*:?$", re.I)
_QTY = re.compile(r"^(?:[\d½¼¾⅓⅔⅛]|(?:an?|one|two|three|four|half|pinch|dash|handful)\b)", re.I)
_STEP = re.compile(r"^(?:step\s*)?\d{1,2}(?:[.):]\s*|\s+)(?=[A-Z][a-z])", re.I)


def _step_no(text: str) -> bool:
    m = _STEP.match(text)
    return bool(m) and text[m.end()].isupper()


def _wraps(prev: dict, cur: dict) -> bool:
    """Did the line above run out of room, so this one carries on from it?"""
    first = len(cur["text"].split()[0]) + 1
    width = (cur["x1"] - cur["x0"]) / max(len(cur["text"]), 1)
    return prev["block"] == cur["block"] and prev["x1"] + first * width > prev["right"] - 1.5 * prev["h"]


def _glue(a: str, b: str) -> str:
    return a[:-1] + b if re.search(r"[a-z]-$", a) and b[:1].islower() else f"{a} {b}"


def _ingredients(rows: list[dict]) -> list[str]:
    out: list[str] = []
    for i, r in enumerate(rows):
        t = r["text"]
        prev = rows[i - 1] if i else None
        if prev and not _QTY.match(t) and (
                out[-1].count("(") > out[-1].count(")") or t[:1] in "(&" or
                (t[:1].islower() and (_wraps(prev, r) or out[-1][-1] in ",-"))):
            out[-1] = _glue(out[-1], t)
        else:
            out.append(t)
    return out


def _paragraphs(rows: list[dict]) -> list[str]:
    if not rows:
        return []
    numbered = sum(_step_no(r["text"]) for r in rows) >= 2
    each = sum(r["text"][-1] in ".!" for r in rows) >= .7 * len(rows)      # one step per line
    gaps = [b["y"] - a["y"] for a, b in zip(rows, rows[1:]) if a["block"] == b["block"] and b["y"] > a["y"]]
    pitch = min(gaps) if gaps else 0
    out = [rows[0]["text"]]
    for prev, r in zip(rows, rows[1:]):
        t = r["text"]
        ended = prev["text"][-1] in ".!?:)"
        if numbered:
            new = _step_no(t)
        else:
            new = not t[:1].islower() and (each or _step_no(t) or (ended and (
                not _wraps(prev, r) or (prev["block"] == r["block"] and r["y"] - prev["y"] > 1.35 * pitch))))
        if new:
            out.append(t)
        else:
            out[-1] = _glue(out[-1], t)
    return out


# Small printed fractions lose their bar: "¾ cup" is read as "34 cup".
_FRACTION = {"12": "½", "14": "¼", "34": "¾", "13": "⅓", "23": "⅔"}
_SQUASHED = re.compile(r"^(\d ?)?(12|14|34|13|23)(?= ?(cups?|tsps?|teaspoons?|tbsps?|tablespoons?)\b)", re.I)


def _fix_amount(line: str) -> tuple[str, bool]:
    """(line, whether the amount was a guess worth checking)."""
    out = re.sub(r"(?:1(?=½2)|1(?=¼4)|3(?=¾4))?([½¼¾])[24](?=\s|$)", r"\1", line)      # "½2 cups", "1½2 tsp"
    out = re.sub(r"^([1-9])([123]/[2348])(?!\d)", r"\1 \2", out)            # "11/2 cups"
    m = _SQUASHED.match(out)
    unsure = bool(m)
    # 12 or 14 tablespoons of butter is a real amount, so that's only pointed out.
    if m and not (m[3].lower().startswith("t") and "b" in m[3].lower() and m[2] in ("12", "14")):
        out = (m[1] or "").strip() + _FRACTION[m[2]] + out[m.end():]
    # "2 teaspoon salt" was probably ½, and "% cup" some fraction or other.
    unsure = unsure or out != line or bool(re.match(r"(?:\d*[2-9]|1\d) (?:cup|teaspoon|tablespoon)\b|[^\w(½¼¾⅓⅔⅛]", out, re.I))
    return re.sub(r"^(\d+)(?=[A-Za-z]{3})", r"\1 ", out), unsure            # "1egg"


def _facts_line(text: str) -> str:
    """"Serves 4. Total time: 40 minutes" split the way the parser expects."""
    alt = re.sub(rf"[.,]\s+(?={sources._LABEL}\b)", " | ", text, flags=re.I)
    return alt if alt != text and sources._recipe_facts(alt) else text


def build_draft(pages: list) -> dict:
    rows, block = [], 0
    for page in pages:
        for col in _columns(_join_amounts(_boxes(page))):
            right, block = max(r["x1"] for r in col), block + 1
            rows += [{**r, "right": right, "block": block} for r in col]
    rows = [r for r in rows if not re.fullmatch(r"[\W\d]{0,4}", r["text"])]       # page numbers, specks
    for r in rows:
        r["text"] = re.sub(r"^[•·▪●○*□☐-]\s*", "", r["text"]) or r["text"]
    if not rows:
        raise ValueError(UNREADABLE)

    # Where each part starts; without headings, go by what the lines look like.
    ing = next((i for i, r in enumerate(rows) if _ING.match(r["text"])), None)
    first = ing + 1 if ing is not None else next(
        (i for i, r in enumerate(rows[:-1]) if _QTY.match(r["text"]) and _QTY.match(rows[i + 1]["text"])
         and not _step_no(r["text"]) and not sources._recipe_facts(r["text"])), None)
    dr = next((i for i, r in enumerate(rows) if _DIR.match(r["text"])), None)
    if dr is not None:
        start = dr + 1
    else:
        start = dr = next((i for i in range(first or 0, len(rows)) if _step_no(rows[i]["text"]) or (
            first is not None and len(rows[i]["text"]) > 35 and rows[i]["text"][0].isupper() and not _QTY.match(rows[i]["text"])
            and i + 1 < len(rows) and not _QTY.match(rows[i + 1]["text"]))), len(rows))
    parts: dict = {"intro": [], "ing": [], "dir": [], "note": []}
    ing_at = ing if ing is not None else first if first is not None else len(rows)
    marks = sorted([(ing_at, first if first is not None else len(rows), "ing"), (dr, start, "dir")])
    mode = "intro"
    for i, r in enumerate(rows):
        for at, begin, name in marks:
            if i == at and at < len(rows):
                mode = name
        if any(at <= i < begin for at, begin, _ in marks):
            if not (_DIR.match(r["text"]) or re.fullmatch(r"\W*ingredients?\W*", r["text"], re.I)):
                parts["intro"].append(r)                      # "Ingredients (serves 4)"
            continue
        if _ING.match(r["text"]) or _DIR.match(r["text"]):       # the heading again on a second page
            mode = "ing" if _ING.match(r["text"]) else "dir"
            continue
        if _NOTE.match(r["text"]):
            mode = "note"
            r = {**r, "text": r["text"].rstrip(" :") + ":"}
        parts[mode].append(r)

    # The title is the biggest writing above the recipe, over one or more lines.
    title, intro = "", parts["intro"]
    heads = [i for i, r in enumerate(intro) if len(r["text"]) < 90 and not sources._recipe_facts(_facts_line(r["text"]))
             and not _ING.match(r["text"])]
    if heads:
        k = max(heads, key=lambda i: intro[i]["h"])
        last = intro[heads[-1]]           # with no headings, a recipe's name sits right above its ingredients
        if ing is None and first is not None and heads[-1] != k and len(last["text"]) < 50 \
                and last["text"][-1] not in ".,;:!" and intro[k]["h"] < 1.6 * last["h"]:
            k = heads[-1]
        big = [i for i in heads if intro[i]["h"] > .8 * intro[k]["h"] and abs(i - k) <= 2] if len(heads) > 1 else [k]
        run = [k]
        while run[-1] + 1 in big and intro[k]["h"] > 1.4 * statistics.median(r["h"] for r in rows):
            run.append(run[-1] + 1)
        title = " ".join(intro[i]["text"] for i in run)
        # Above the title, a page number or a line in capitals is the book's running header.
        intro = [r for i, r in enumerate(intro) if i not in run and not (
            i < k and (re.search(r"^\d+\s|\s\d+$", r["text"]) or r["text"].isupper()))]

    facts = {"servings": "", "prep_time": "", "cook_time": "", "total_time": ""}

    def take_facts(rs: list[dict]) -> list[dict]:
        left = []
        for r in rs:
            t = re.sub(r"^ingredients?\W*", "", r["text"], flags=re.I)
            found = sources._recipe_facts(_facts_line(t))
            for k, v in found.items():
                facts[k] = facts[k] or v
            if not found:
                left.append(r)
        return left

    intro, ing_rows = take_facts(intro), take_facts(parts["ing"])
    check, ingredients = [], []
    for line in _ingredients(ing_rows):
        fixed, unsure = _fix_amount(line)
        ingredients.append(fixed)
        if unsure:
            check.append(f"“{fixed}” was read as “{line}”" if fixed != line else f"“{line}”")
    check += [f"“{r['text']}” was hard to read" for r in rows if r["score"] < .8]
    directions = [_STEP.sub("", p) if _step_no(p) else p for p in _paragraphs(parts["dir"])]
    ingredients = recipe_text.mark_headings(ingredients)
    directions = recipe_text.mark_headings(directions, steps=True)
    if not ingredients and not directions:
        raise ValueError(UNREADABLE)
    return {"title": title or "Untitled recipe", "source_url": "", "image_url": "",
            "description": " ".join(_paragraphs(intro)), **facts, "ingredients": ingredients, "directions": directions,
            "categories": recipe_text.guess_categories(title, about=" ".join(_paragraphs(intro))),
            "notes": "\n".join(_paragraphs(parts["note"])), "check": check[:12]}


def read_recipe(photos: list[bytes]) -> dict:
    """An editable draft, shaped like the other importers' (nothing is saved),
    plus "check": lines worth comparing with the photo."""
    if not photos:
        raise ValueError("Add a photo first")
    if len(photos) > MAX_PHOTOS:
        raise ValueError(f"That's too many photos ({MAX_PHOTOS} at most)")
    return build_draft(_recognise(photos))


if __name__ == "__main__":
    _worker()

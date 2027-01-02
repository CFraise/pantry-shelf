"""Working things out from a recipe's words: section headings and categories.

A heading is kept as its own line in the ingredients or directions, starting
with "# " ("# Earl Grey Buttercream"). It isn't a step or an ingredient.
"""
from __future__ import annotations

import json
import re

# ── section headings ──────────────────────────────────────────────────────────

_GENERIC = re.compile(r"(?:the )?(?:ingredients?|directions?|instructions?|method|steps?|preparation|recipe)", re.I)
_WIDGET = re.compile(r"(?:\d(?:/\d)?x\s*){2,}|(?:us(?: customary)?|metric|imperial)(?:\s*[|/-]?\s*(?:us(?: customary)?|metric|imperial))+", re.I)
_FOR_THE = re.compile(r"(?:for|to make|to assemble|to serve|how to (?:make|assemble))\b(?: the)?(?: [\w'’&-]+){0,6}", re.I)
_SMALL = {"a", "an", "and", "the", "of", "for", "with", "to", "in", "on", "or"}


def is_heading(line: str) -> bool:
    return line.startswith("# ")


def heading(name: str) -> str:
    """"For the meatballs:" -> "# For the meatballs"; "" for one that says nothing."""
    name = re.sub(r"^[#\s]+|[\s:#*]+$", "", name or "")
    return "" if not name or _GENERIC.fullmatch(name) else f"# {name}"


def clean_line(line) -> str:
    """One stored line. "##Sauce" becomes "# Sauce", but "#10 can" is an amount."""
    line = str(line).strip()
    m = re.match(r"#+(?:\s+|(?=[^\W\d]))(.*)", line)
    if m:
        return f"# {m[1].strip()}" if m[1].strip() else ""
    return "" if re.fullmatch(r"#+", line) else line


def _looks_like_heading(line: str, steps: bool) -> bool:
    if len(line) > 60 or re.match(r"[\d½¼¾⅓⅔⅛]", line):
        return False
    if line.endswith(":"):
        return not re.search(r"[.!?]\s", line)
    if line[-1] in ".!?,;)":
        return False
    if _FOR_THE.fullmatch(line):
        return True
    words = re.findall(r"[^\W\d_][\w'’-]*", line)
    if len(line) > 3 and line.isupper():
        return True
    # "Lemon Dill Sauce" among the steps is a heading. Among the ingredients it
    # could just as well be one, so nothing is guessed there.
    return (steps and 2 <= len(words) <= 7
            and all(w[0].isupper() or w.lower() in _SMALL for w in words))


def mark_headings(lines: list[str], steps: bool = False, known=()) -> list[str]:
    """Turn the lines that are section headings into "# …" ones. ``known``: names
    the page itself gives as headings. Drops a page's "1x 2x 3x" and "US / Metric" buttons."""
    lines = [l.strip() for l in lines if l and l.strip() and not _WIDGET.fullmatch(l.strip())]
    names = {heading(k).lower() for k in known if k}
    out = []
    for l in lines:
        sure = is_heading(clean_line(l)) or heading(l).lower() in names
        out.append((l, sure, sure or _looks_like_heading(l, steps)))
    guessed = sum(g and not s and l[-1] != ":" for l, s, g in out)
    trust = guessed * 3 <= len(out)          # a recipe written all in capitals has no headings
    res, last_sure = [], False
    for l, sure, guess in out:
        if sure or (guess and (trust or l[-1] == ":")):
            if (h := heading(l)) and h not in res[-1:]:
                res.append(h)
                last_sure = sure
        else:
            res.append(clean_line(l))
    if res and is_heading(res[-1]):           # nothing under it
        last = res.pop()
        if not last_sure:
            res.append(last[2:])              # so it was only a short line
    return [r for r in res if r]


def page_sections(page: str) -> list[str]:
    """Names of the direction sections in a page's recipe data (schema.org HowToSection)."""
    found: list[str] = []

    def walk(x):
        if isinstance(x, list):
            for y in x:
                walk(y)
        elif isinstance(x, dict):
            kind = x.get("@type")
            if "HowToSection" in (kind if isinstance(kind, list) else [kind]) and isinstance(x.get("name"), str):
                found.append(x["name"].strip())
            for y in x.values():
                walk(y)

    for block in re.findall(r"<script[^>]+application/ld\+json[^>]*>(.*?)</script>", page, re.S | re.I):
        try:
            walk(json.loads(block, strict=False))
        except ValueError:
            continue
    return found


def grouped(groups, lines: list[str]) -> list[str]:
    """Ingredient lines with the page's own group names put in as headings."""
    groups = [g for g in groups or [] if g.ingredients]
    if not any(g.purpose for g in groups) or sum(len(g.ingredients) for g in groups) != len(lines):
        return lines
    out = []
    for g in groups:
        if h := heading(g.purpose or ""):
            out.append(h)
        out += g.ingredients
    return out


# ── categories ────────────────────────────────────────────────────────────────

# (collection, words in the site's own category, words in the title)
_CATS = [
    ("Component", r"components?|seasonings?|spice (?:mix|blend)(?:es|s)?|stocks?|broths?|condiments?",
     r"(?:broth|stock|(?:seasoning|spice)(?: mix| blend)?|spice rub|dry rub|marinade|simple syrup|vinaigrette|pie crust|frosting|buttercream)(?=\s*(?:recipe|refill|jar|\(|$))"),
    ("Cocktails", r"cocktails?|mixed drinks?", r"cocktail|martini|margarita|mojito|daiquiri|sangria|spritz|negroni|whiske?y sour|mimosa|old fashioned|highball"),
    ("Drinks", r"drinks?|beverages?|smoothies?|juices?", r"smoothie|lemonade|latte|hot chocolate|golden milk|iced tea|milkshake|cordial|juice|(?<!simple )(?<!corn )syrup"),
    ("Baking", r"bread.*|baking|baked goods|muffins?|scones?|biscuits?|pastry|pastries|cookies?|cakes?",
     r"(?:corn|short|ginger|flat)?bread|banana loaf|muffins?|scones?|cookies?|(?<!crab )(?<!fish )(?<!rice )(?<!salmon )(?<!potato )cakes?|cupcakes?|brownies?|biscuits?|pastr(?:y|ies)|croissants?|bagels?|focaccia|pizza dough|cinnamon rolls|dinner rolls|buns"),
    ("Dessert", r"desserts?|cakes?|cookies?|sweets?|frozen treats?|ice cream",
     r"(?<!crab )(?<!fish )(?<!rice )(?<!salmon )(?<!potato )cakes?|cupcakes?|cookies?|brownies?|torte|tart|mousse|pudding|ice cream|cheesecake|fudge|(?:apple|pumpkin|lemon|cherry|key lime|pecan|blueberry) pie|cobbler|crumble|tiramisu"),
    ("Breakfast", r"breakfast.*|brunch.*", r"breakfast|brunch|pancakes?|waffles?|french toast|oat(?:s|meal)|granola|omelett?e?s?|scones?|muffins?|scrambled eggs?|hash browns?|frittata"),
    ("Salad", r"salads?|.* salads?", r"salad|slaw"),
    ("Sides", r"sides?|side dish(?:es)?|vegetables?", r"side|brussels sprouts|mashed potato(?:es)?|roasted (?:vegetables|potatoes|carrots|broccoli)|(?:lemon|fried|coconut|garlic|greek lemon) rice|pilaf|coleslaw|cornbread|fries"),
    ("Appetizer", r"appeti[sz]ers?|starters?|finger foods?|hors.*|dips?", r"dip|guacamole|hummus|bruschetta|ceviche|stuffed mushrooms|spring rolls|deviled eggs|salsa|canap[eé]s?"),
    ("Snack", r"snacks?", r"snack|energy (?:balls|bites)|trail mix|popcorn|granola bars?|guacamole|hummus"),
    ("Lunch", r"lunch.*|soups?|sandwich(?:es)?", r"sandwich|lunch|soup|borscht|wraps?|tuna melt|panini|b[aá]nh m[iì]|grilled cheese|quesadillas?"),
    ("Dinner", r"dinners?|supper|main.*|entr[eé]es?|pastas?|beef|chicken|pork|lamb|seafood|goat|vegan|vegetarian|curry|chili|soups?",
     r"dinner|soup|borscht|curry|chili|pasta|spaghetti|fettuccine|lasagn[ae]|stew|casserole|burgers?|meatballs?|meatloaf|jambalaya|stir[ -]fry|tacos?(?! seasoning)|enchiladas?|pad thai|souvlaki|risotto|pot pie|shepherd'?s pie|roast (?:chicken|beef|pork)|bowls?|steak|ramen|pizza(?! dough)"),
]
_SITE = [(n, re.compile(rf"(?:{s})", re.I)) for n, s, _ in _CATS]
_TITLE = [(n, re.compile(rf"\b(?:{t})\b", re.I)) for n, _, t in _CATS]
_MEAT = re.compile(r"\b(?:chicken|turkey|beef|pork|lamb|salmon|shrimp|tofu|noodles?)\b", re.I)
_ABOUT = [(n, re.compile(rf"\b(?:{w})\b", re.I)) for n, w in (
    ("Cocktails", "cocktail"), ("Dessert", "desserts?"), ("Breakfast", "breakfasts?|brunch"), ("Sides", "side dish(?:es)?|as a side"),
    ("Appetizer", "appeti[sz]ers?|starter"), ("Salad", "salad"), ("Lunch", "lunch(?:es)?"), ("Dinner", "dinners?|weeknight|main course"),
    ("Snack", "snacks?"), ("Drinks", "drink|beverage"))]

# What the description calls the dish, when nothing else helps ("beet and cabbage soup").
_DISH = [(re.compile(r"\bsoups?\b", re.I), ["Lunch", "Dinner"]),
         (re.compile(r"\b(?:stews?|curry|curries|casseroles?|stir[ -]fry|pasta|noodles|main dish)\b", re.I), ["Dinner"])]


def guess_categories(title: str, site: str = "", about: str = "") -> list[str]:
    """Collection names that seem to fit, at most three. ``site``: the page's own
    category text; ``about``: its description and keywords, used only if the rest says nothing."""
    parts = [p.strip() for p in re.split(r"[,;/|&]|\band\b", site or "") if p.strip()]
    got = [n for n, rx in _SITE if any(rx.fullmatch(p) for p in parts)]
    # "… Salad with Chicken" is a salad: what comes after "with" doesn't count.
    name = re.split(r"\b(?:with|from|for)\b", title or "", maxsplit=1, flags=re.I)[0]
    for n, rx in _TITLE:
        if n not in got and rx.search(name):
            got.append(n)
    if not got and _MEAT.search(name) and not re.search(r"\b(?:broth|stock|seasoning|rub|marinade|sauce)\b", name, re.I):
        got = ["Dinner"]
    if not got:
        got = [n for n, rx in _ABOUT if rx.search(about or "")][:1]
    if not got:
        got = list(next((names for rx, names in _DISH if rx.search(about or "")), []))
    if "Cocktails" in got:
        got = ["Cocktails"]
    by_title = [n for n, rx in _TITLE if rx.search(name)]
    got.sort(key=lambda n: n not in by_title)
    return got[:3]

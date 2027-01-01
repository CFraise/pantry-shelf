"""Barcodes: read one from a photo, and find the product on Open Food Facts.

Codes are kept in one form so the same packet always matches: 13 digits, with
the 12-digit North American UPC padded by a leading 0, or 8 for a short EAN-8.
"""
from __future__ import annotations

import io
import re

import zxingcpp
from PIL import Image, ImageOps

import sources

OFF_PRODUCT = "https://world.openfoodfacts.org/api/v2/product/"
FIELDS = ("code,product_name,product_name_en,brands,quantity,generic_name,generic_name_en,"
          "categories_tags,packaging_tags,image_front_url,image_front_small_url")
RETAIL = (zxingcpp.BarcodeFormat.EAN13, zxingcpp.BarcodeFormat.EAN8,
          zxingcpp.BarcodeFormat.UPCA, zxingcpp.BarcodeFormat.UPCE)


class Unavailable(Exception):
    """The product database couldn't be asked (not the same as "not in it")."""


def _check_ok(d: str) -> bool:
    total = sum(int(n) * (3 if i % 2 else 1) for i, n in enumerate(reversed(d)))
    return total % 10 == 0


def _expand_upce(d: str) -> str:
    """The short code on small packets, back to its full 12 digits."""
    s, x, last, chk = d[0], d[1:7], d[6], d[7]
    if last in "012":
        mid = x[:2] + last + "0000" + x[2:5]
    elif last == "3":
        mid = x[:3] + "00000" + x[3:5]
    elif last == "4":
        mid = x[:4] + "00000" + x[4]
    else:
        mid = x[:5] + "0000" + last
    return s + mid + chk


def clean(text) -> str:
    """The stored form of a code, or "" if it isn't a valid one."""
    d = re.sub(r"[\s-]", "", str(text or ""))
    if not re.fullmatch(r"\d{8}|\d{12,14}", d):
        return ""
    if len(d) == 14 and d[0] == "0":
        d = d[1:]
    if len(d) == 8:
        if _check_ok(d):
            return d
        d = _expand_upce(d) if d[0] in "01" else ""
    return d.zfill(13) if d and len(d) < 14 and _check_ok(d) else ""


def read(content: bytes) -> str:
    """The product code in a photo, or "" if none can be read."""
    im = Image.open(io.BytesIO(content))
    im.draft("L", (2600, 2600))                 # don't unpack a 50 MP photo in full
    im = ImageOps.exif_transpose(im).convert("L")
    im.thumbnail((2600, 2600))
    for edge in (2600, 1300):                   # a smaller copy smooths out blur and noise
        if edge < 2600:
            im.thumbnail((edge, edge))
        for b in zxingcpp.read_barcodes(im, formats=RETAIL):
            text = b.text
            if b.format == zxingcpp.BarcodeFormat.UPCE and len(text) == 8:
                text = _expand_upce(text)
            code = clean(text)
            if code:
                return code
    return ""


# Open Food Facts' packaging words -> container names in jars.js.
PACKS = [(r"\bcan\b|\bcans\b|\btin\b|conserve", "Can"), (r"carton|box|etui", "Box"),
         (r"bottle|bouteille|flacon", "Bottle"), (r"\bbag|sachet|pouch|film|packet", "Bag"),
         (r"tub\b|canister|\bpot\b|\bjar|bocal", "Tub")]
OWN_PACK = {             # products with their own drawing
    "0067200260016": "Baking Powder Tub", "0761720951033": "Corn Starch Tub", "0761720001912": "Corn Syrup Bottle",
    "0096619104574": "Coconut Oil Tub", "0096619710034": "Olive Oil Bottle", "0096619420100": "Cooking Spray Can",
    "0041390001505": "Soy Sauce Jug", "0061483059282": "Rice Flour Bag",
    "0057726001095": "Milk Jug", "0060383049676": "Worcestershire Bottle", "0062639369255": "Cider Vinegar Bottle",
    "0041736003309": "Red Wine Vinegar Bottle", "0627735267272": "Peanut Oil Bottle", "4711588222703": "Michiu Bottle",
    "0073575299766": "Rice Vinegar Bottle", "6902007505264": "Chinkiang Bottle", "6006507008901": "Smoked Paprika Tin",
    "0049568723556": "Vegenaise Jar", "0011152223131": "Furikake Jar", "0016291441026": "Star Anise Jar",
    "0633148100150": "Tajin Bottle", "0066200000257": "Ground Cloves Jar", "00638043": "Umami Jar",
    "0066200023485": "Food Colour Box", "0066200020903": "Montreal Chicken Jar", "0196633916280": "Yogurt Tub",
    "0098308243205": "Bouillon Jar", "0098308243243": "Bouillon Jar",
}


def _pack(code: str, tags: list[str]) -> str:
    words = " ".join(t.split(":", 1)[-1].replace("-", " ") for t in tags)
    return OWN_PACK.get(code) or next((name for pat, name in PACKS if re.search(pat, words)), "")


def product(code: str) -> dict | None:
    """What Open Food Facts knows about a code, or None if it isn't listed."""
    try:
        r = sources.HTTP.get(OFF_PRODUCT + code, params={"fields": FIELDS}, timeout=20)
        if r.status_code != 404:
            r.raise_for_status()
        p = r.json().get("product")
    except Exception as e:  # noqa: BLE001 - offline, busy, or not JSON
        print(f"[barcode] lookup failed: {e}")
        raise Unavailable("Couldn't reach Open Food Facts just now. Try again, or type the name.") from e
    name = ((p or {}).get("product_name_en") or (p or {}).get("product_name") or "").strip()
    if not name:
        return None
    cats = [c.split(":", 1)[-1].replace("-", " ") for c in p.get("categories_tags") or []]
    brands = re.sub(r"(^|,\s*)[a-z]{2}:", r"\1", p.get("brands") or "")
    return {
        "name": name[:120],
        "brand": ", ".join(dict.fromkeys(b.strip() for b in brands.split(",") if b.strip()))[:80],
        "description": (p.get("generic_name_en") or p.get("generic_name") or "").strip()[:300],
        "category": cats[-1].title() if cats else "",
        "quantity": (p.get("quantity") or "").strip()[:40],
        "image": p.get("image_front_url") or p.get("image_front_small_url"),
        "thumb": p.get("image_front_small_url") or p.get("image_front_url"),
        "source": "off", "source_ref": code, "container": _pack(code, p.get("packaging_tags") or []),
    }

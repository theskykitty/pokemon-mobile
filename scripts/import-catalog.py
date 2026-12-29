"""Build the bundled English catalog from TCGdex.

Run from the mobile app root with python3 scripts/import-catalog.py.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote
import argparse
import json
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src/features/collection/catalog.json"
API = "https://api.tcgdex.net/v2/en"
MAIN_SETS = ("me01", "me02", "me02.5", "me03", "me04", "me05", "30th", "30th-c",
             "me06", "mep", "mee", "sv03.5", "sv08.5", "sv09", "swsh12", "swsh12.5",
             "swsh12tg", "swsh12.5gg")
GALLERY_ASSETS = {"swsh12tg": "swsh12", "swsh12.5gg": "swsh12.5"}
OFFICIAL_SCAN_ROOT = "https://www.pokemon.com/static-assets/content-assets/cms2/img/cards/web"
MISSING_PROMO_SCANS = {32, 78, 79, 89, 90, 93, 119}
BASE_FINISHES = {"normal": "Normal", "holo": "Holofoil", "reverse": "Reverse Holofoil"}
REVERSE_PATTERNS = {
    "energy": "Energy Reverse", "pokeball": "Poke Ball Reverse", "masterball": "Master Ball Reverse",
    "loveball": "Love Ball Reverse", "friendball": "Friend Ball Reverse", "quickball": "Quick Ball Reverse",
    "duskball": "Dusk Ball Reverse", "team-rocket": "Team Rocket Reverse",
}
# The first finish stands for the card elsewhere in the app, and a holo print leads there.
FINISH_ORDER = ("Holofoil", "Normal", "Reverse Holofoil", *REVERSE_PATTERNS.values())
LEGACY_IDS = {
    "swsh12.5-136": "nessa", "sv09-180": "iris", "me04-090": "ampharos-090",
    "me05-087": "goldeen", "me04-029": "ampharos-029", "me03-001": "spinarak",
    "me03-002": "ariados", "me03-003": "shaymin", "me03-004": "snivy",
    "me03-005": "servine", "me03-006": "serperior", "30th-071": "sylveon-ex-071",
}


def fetch(route, cache=None):
    if cache and cache.is_file():
        return json.loads(cache.read_text())
    response = subprocess.run(
        ["curl", "-fsSL", "--retry", "2", "--retry-delay", "1", "--max-time", "22", f"{API}/{route}"],
        check=True, capture_output=True, text=True,
    )
    data = json.loads(response.stdout)
    if cache:
        cache.write_text(response.stdout)
    return data


def order(card):
    return tuple(int(part) if part.isdigit() else part.casefold()
                 for part in re.split(r"(\d+)", str(card["localId"])))


def card_finishes(card):
    """Finishes found in packs. Stamped, cosmos and jumbo cards are promos of the same print, so they are left out."""
    flags = card.get("variants") or {}
    detailed = [item for item in card.get("variants_detailed") or [] if item.get("size", "standard") == "standard"]
    packs = [item for item in detailed if not item.get("stamp") and item.get("foil") != "cosmos"]
    # A few sets carry a stamp on every card, there it is the regular print.
    found = {REVERSE_PATTERNS.get(item.get("foil"), "Reverse Holofoil") if item["type"] == "reverse" else BASE_FINISHES.get(item["type"])
             for item in packs or detailed}
    if not found - {None}:
        found = {label for key, label in BASE_FINISHES.items() if flags.get(key)}
    return [label for label in FINISH_ORDER if label in found] or ["Normal"]


def card_record(card, expansion):
    finishes = card_finishes(card)
    group = {"Pokemon": "pokemon", "Trainer": "trainer", "Energy": "energy"}.get(card.get("category"))
    details = {
        "kind": group or "other",
        "released": expansion.get("releaseDate"),
        "regulationMark": card.get("regulationMark"),
        "energy": " / ".join(card.get("types") or []) or None,
        "hp": card.get("hp"),
        "stage": (card.get("stage") or "").replace("Stage", "Stage ") or None,
        "nationalNumber": next(iter(card.get("dexId") or []), None),
        "nationalNumbers": card["dexId"] if len(card.get("dexId") or []) > 1 else None,
        "subtype": card.get("trainerType") or card.get("energyType"),
    }
    details = {key: value for key, value in details.items() if value is not None}
    artwork = card.get("image")
    scan = None
    local = str(card["localId"])
    gallery = GALLERY_ASSETS.get(expansion["id"])
    if not artwork and gallery:
        artwork = f"https://assets.tcgdex.net/en/swsh/{gallery}/{local}"
    if not artwork and local.isdigit():
        code = expansion["id"].upper()
        number = int(local)
        if code == "MEE" or (code == "MEP" and number not in MISSING_PROMO_SCANS):
            scan = f"{OFFICIAL_SCAN_ROOT}/{code}/{code}_EN_{number}.png"
    printed = expansion["cardCount"]["official"]
    number = f"{local}/{printed}" if printed else local
    matched_number = re.search(r"\d+$", local)
    content = {}
    if card.get("description"):
        content["flavor"] = card["description"]
    if card.get("effect"):
        content["effect"] = card["effect"]
    for field in ("abilities", "attacks"):
        if card.get(field):
            content[field] = card[field]
    result = {
        "id": LEGACY_IDS.get(card["id"], card["id"]),
        "setId": expansion["id"],
        "name": card["name"],
        "number": number,
        "printed": bool(not printed or (matched_number and int(matched_number.group()) <= printed)),
        "rarity": card.get("rarity"),
        "illustrator": card.get("illustrator"),
        "details": details,
        "variants": finishes,
    }
    if artwork:
        result["imageBase"] = artwork
    if scan:
        result["imageUrl"] = scan
    if content:
        result["content"] = content
    return {key: value for key, value in result.items() if value is not None}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path(tempfile.gettempdir()) / "collector-tcgdex-cache")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    def get_set(set_id):
        return fetch("sets/" + quote(set_id), args.cache / f"set-{set_id}.json")

    with ThreadPoolExecutor(max_workers=8) as pool:
        expansions = list(pool.map(get_set, MAIN_SETS))
    jobs = [(expansion, brief) for expansion in expansions for brief in sorted(expansion["cards"], key=order)]

    def get_card(job):
        expansion, brief = job
        key = brief["id"]
        try:
            full = fetch("cards/" + quote(key), args.cache / f"card-{key}.json")
            return card_record({**brief, **full}, expansion), False
        except subprocess.CalledProcessError:
            return card_record(brief, expansion), True

    catalog = []
    missing = []
    with ThreadPoolExecutor(max_workers=9) as pool:
        for record, partial in pool.map(get_card, jobs):
            catalog.append(record)
            if partial:
                missing.append(record["id"])

    metadata = [{
        "id": expansion["id"], "name": expansion["name"], "era": expansion["serie"]["name"],
        "releaseDate": expansion.get("releaseDate"),
        "logo": expansion.get("logo"), "symbol": expansion.get("symbol"),
        "printed": expansion["cardCount"]["official"], "total": len(expansion["cards"]),
    } for expansion in expansions]
    if len(catalog) != sum(expansion["total"] for expansion in metadata) or len({card["id"] for card in catalog}) != len(catalog):
        raise SystemExit("Catalog count or IDs do not match expansion data.")
    OUT.write_text(json.dumps({"sets": metadata, "cards": catalog}, ensure_ascii=False, separators=(",", ":")) + "\n")
    for expansion in metadata:
        print(f'{expansion["id"]:10} {expansion["total"]:3} {expansion["name"]}')
    print(f"{len(catalog)} cards across {len(metadata)} sets; {len(missing)} partial records; "
          f"{sum(not (card.get('imageBase') or card.get('imageUrl')) for card in catalog)} without artwork.")
    if missing:
        print("Partial records:", ", ".join(missing))


if __name__ == "__main__":
    main()

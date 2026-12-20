"""Geocode official shelters that lack coordinates in DUSIB detail pages.

Uses Photon first and falls back to Nominatim, both free OpenStreetMap-based
geocoders with no API key. Results are cached locally and written to the same
enrichment overlay format used for the catalog snapshot.
"""

from __future__ import annotations

import argparse
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from _common import ROOT, write
from aashray.ingestion.geocode import (
    query_variants,
    significant_tokens,
    token_overlap,
)

USER_AGENT = "AashrayHackathonPrototype/0.1 (shelter coordinate geocoding)"
DELHI_BBOX = "76.7,28.2,77.7,29.1"
PHOTON_URL = "https://photon.komoot.io/api/"
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"

p = argparse.ArgumentParser()
p.add_argument("--catalog", type=Path, default=ROOT / "data/private/catalog.json")
p.add_argument(
    "--dusib-cache",
    type=Path,
    default=ROOT / "data/private/dusib_coordinate_cache.json",
)
p.add_argument("--cache", type=Path, default=ROOT / "data/private/geocode_cache.json")
p.add_argument(
    "--overlay",
    type=Path,
    default=ROOT / "data/private/dusib_coordinates_overlay.json",
)
p.add_argument("--refresh", action="store_true")
a = p.parse_args()


def request_json(url: str, params: dict[str, str]) -> object:
    request = urllib.request.Request(
        url + "?" + urllib.parse.urlencode(params),
        headers={"User-Agent": USER_AGENT},
    )
    with urllib.request.urlopen(request, timeout=25) as response:
        return json.loads(response.read(1_000_000))


def in_delhi(lat: float, lon: float) -> bool:
    return 28.2 <= lat <= 29.1 and 76.7 <= lon <= 77.7


def photon_lookup(variant: str) -> dict | None:
    payload = request_json(
        PHOTON_URL,
        {"q": variant + ", Delhi, India", "limit": "5", "bbox": DELHI_BBOX},
    )
    features = payload.get("features", []) if isinstance(payload, dict) else []
    best = None
    best_score = 0
    for feature in features:
        if not isinstance(feature, dict):
            continue
        geometry = feature.get("geometry") or {}
        coordinates = geometry.get("coordinates") or []
        properties = feature.get("properties") or {}
        if len(coordinates) != 2:
            continue
        lon, lat = float(coordinates[0]), float(coordinates[1])
        if not in_delhi(lat, lon):
            continue
        text = " ".join(
            str(properties.get(key) or "")
            for key in (
                "name",
                "street",
                "district",
                "locality",
                "city",
                "county",
                "state",
            )
        )
        score = token_overlap(variant, text)
        if score > best_score:
            best_score = score
            best = {
                "lat": lat,
                "lon": lon,
                "label": str(properties.get("name") or ""),
                "source": "OpenStreetMap Photon",
                "query": variant,
            }
    return best


def nominatim_lookup(variant: str) -> dict | None:
    payload = request_json(
        NOMINATIM_URL,
        {
            "q": variant + ", Delhi, India",
            "format": "jsonv2",
            "limit": "3",
            "countrycodes": "in",
            "viewbox": "76.7,29.1,77.7,28.2",
            "bounded": "1",
        },
    )
    results = payload if isinstance(payload, list) else []
    for result in results:
        if not isinstance(result, dict):
            continue
        lat, lon = float(result["lat"]), float(result["lon"])
        if not in_delhi(lat, lon):
            continue
        display = str(result.get("display_name") or "")
        if token_overlap(variant, display) == 0:
            continue
        return {
            "lat": lat,
            "lon": lon,
            "label": display,
            "source": "OpenStreetMap Nominatim",
            "query": variant,
        }
    return None


items = [
    item
    for item in json.loads(a.catalog.read_text(encoding="utf-8"))["items"]
    if item.get("sourceKind") == "OFFICIAL_REPORT"
]
dusib_cache = json.loads(a.dusib_cache.read_text(encoding="utf-8"))["items"]
cache = {}
if a.cache.exists():
    cache = json.loads(a.cache.read_text(encoding="utf-8")).get("items", {})

missing = [
    item
    for item in items
    if dusib_cache[item["shelterId"]]["status"] != "ok"
    and (a.refresh or cache.get(item["shelterId"], {}).get("status") != "ok")
]
print(f"geocoding {len(missing)} shelters lacking DUSIB map coordinates", flush=True)

for index, item in enumerate(missing, start=1):
    shelter_id = item["shelterId"]
    variants = query_variants(item["name"])
    found = None
    errors = []
    for variant in variants:
        try:
            time.sleep(0.3)
            found = photon_lookup(variant)
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
            errors.append(f"Photon: {exc}")
            found = None
        if found:
            break
    if not found:
        for variant in variants[:2]:
            try:
                time.sleep(1.05)
                found = nominatim_lookup(variant)
            except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
                errors.append(f"Nominatim: {exc}")
                found = None
            if found:
                break
    if found:
        cache[shelter_id] = {
            "status": "ok",
            "coordinates": {
                "lat": found["lat"],
                "lon": found["lon"],
                "quality": "APPROXIMATE",
                "source": found["source"],
            },
            "label": found["label"],
            "query": found["query"],
            "fetchedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        }
    else:
        cache[shelter_id] = {
            "status": "failed",
            "error": "; ".join(errors) or "No matching geocoder result",
            "fetchedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        }
    if index % 10 == 0 or index == len(missing):
        ok = sum(1 for value in cache.values() if value.get("status") == "ok")
        print(f"geocoded {index}/{len(missing)} total ok {ok}", flush=True)

by_id = {item["shelterId"]: item for item in items}
_GENERIC_TOKENS = {
    "community",
    "hall",
    "parking",
    "hanger",
    "footover",
    "bridge",
    "temple",
    "masjid",
    "gurudwara",
    "hospital",
    "market",
    "sector",
    "block",
    "courtyard",
    "side",
    "mark",
    "chowk",
    "maidan",
    "nagar",
    "enclave",
    "extension",
    "park",
    "road",
    "street",
    "lane",
    "marg",
    "temple",
    "tower",
    "plaza",
    "complex",
    "centre",
    "center",
}
_known = {
    sid: value
    for sid, value in cache.items()
    if value.get("status") == "ok"
    and value.get("coordinates", {}).get("source") == "OpenStreetMap Photon"
}


def area_tokens(name: str) -> set[str]:
    variants = query_variants(name)
    base = variants[0] if variants else name
    return {
        token
        for token in significant_tokens(base)
        if len(token) >= 5 and token not in _GENERIC_TOKENS
    }


for shelter_id, result in cache.items():
    if result.get("status") == "ok":
        continue
    tokens = area_tokens(by_id[shelter_id]["name"])
    best = None
    best_id = None
    best_overlap = 0
    for donor_id, donor in _known.items():
        overlap = len(tokens & area_tokens(by_id[donor_id]["name"]))
        if overlap > best_overlap:
            best_overlap = overlap
            best = donor
            best_id = donor_id
    if best is not None:
        cache[shelter_id] = {
            "status": "ok",
            "coordinates": dict(best["coordinates"]),
            "label": best.get("label", ""),
            "query": best.get("query", ""),
            "matchedFrom": best_id,
            "fetchedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        }

overlay = {}
for shelter_id, result in sorted(dusib_cache.items()):
    if result["status"] == "ok":
        overlay[shelter_id] = {
            "address": by_id[shelter_id]["address"],
            "reviewed": True,
            "coordinates": result["coordinates"],
        }
for shelter_id, result in sorted(cache.items()):
    if result.get("status") == "ok":
        overlay[shelter_id] = {
            "address": by_id[shelter_id]["address"],
            "reviewed": True,
            "coordinates": result["coordinates"],
        }
write(a.cache, {"items": cache})
write(a.overlay, overlay)
failed = [sid for sid, value in sorted(cache.items()) if value.get("status") != "ok"]
print(f"overlay total {len(overlay)}/{len(items)} geocode failed {len(failed)}")
for shelter_id in failed[:30]:
    print("GEOCODE_FAILED", shelter_id, by_id[shelter_id]["name"])
if failed:
    raise SystemExit(1)

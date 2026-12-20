"""Fetch official DUSIB detail-page coordinates into a review overlay.

Caches parsed coordinate results locally and writes an enrichment overlay that
can be merged when publishing the catalog snapshot. Does not store raw HTML or
contact metadata.
"""

from __future__ import annotations

import argparse
import json
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

from _common import ROOT, write
from aashray.ingestion.enrichment import parse_detail_coordinates

USER_AGENT = "AashrayHackathonPrototype/0.1 (DUSIB shelter coordinate metadata fetch)"
MAX_BYTES = 2_000_000

p = argparse.ArgumentParser()
p.add_argument("--catalog", type=Path, default=ROOT / "data/private/catalog.json")
p.add_argument(
    "--cache", type=Path, default=ROOT / "data/private/dusib_coordinate_cache.json"
)
p.add_argument(
    "--overlay",
    type=Path,
    default=ROOT / "data/private/dusib_coordinates_overlay.json",
)
p.add_argument("--workers", type=int, default=2)
p.add_argument("--delay", type=float, default=0.25)
p.add_argument("--refresh", action="store_true")
a = p.parse_args()

if not 1 <= a.workers <= 4:
    p.error("Workers must be between 1 and 4")
if a.delay < 0:
    p.error("Delay must be non-negative")


def fetch_page(url: str) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=20) as response:
        return response.read(MAX_BYTES + 1)[:MAX_BYTES].decode("utf-8", "replace")


items = [
    item
    for item in json.loads(a.catalog.read_text(encoding="utf-8"))["items"]
    if item.get("sourceKind") == "OFFICIAL_REPORT" and item.get("detailUrl")
]
cache = {}
if a.cache.exists():
    cache = json.loads(a.cache.read_text(encoding="utf-8")).get("items", {})


def collect(item: dict) -> tuple[str, dict]:
    shelter_id = item["shelterId"]
    cached = cache.get(shelter_id)
    if not a.refresh and cached and cached.get("status") == "ok":
        return shelter_id, cached
    time.sleep(a.delay)
    try:
        page = fetch_page(item["detailUrl"])
        coordinates = parse_detail_coordinates(
            page=page,
            expected_code=item["nsCode"],
            expected_name=item["name"],
        )
        return shelter_id, {
            "status": "ok",
            "detailUrl": item["detailUrl"],
            "coordinates": coordinates,
            "fetchedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        }
    except (ValueError, urllib.error.URLError, TimeoutError, OSError) as exc:
        return shelter_id, {
            "status": "failed",
            "detailUrl": item["detailUrl"],
            "error": str(exc),
            "fetchedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        }


results = {}
with ThreadPoolExecutor(max_workers=a.workers) as pool:
    futures = [pool.submit(collect, item) for item in items]
    for index, future in enumerate(as_completed(futures), start=1):
        shelter_id, result = future.result()
        results[shelter_id] = result
        if index % 25 == 0 or index == len(items):
            ok_count = sum(1 for value in results.values() if value["status"] == "ok")
            print(f"fetched {index}/{len(items)} ok {ok_count}", flush=True)

by_id = {item["shelterId"]: item for item in items}
cache_payload = {
    "fetchedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "items": results,
}
overlay = {
    shelter_id: {
        "address": by_id[shelter_id]["address"],
        "reviewed": True,
        "coordinates": result["coordinates"],
    }
    for shelter_id, result in sorted(results.items())
    if result["status"] == "ok"
}
write(a.cache, cache_payload)
write(a.overlay, overlay)

failed = [
    (shelter_id, result["error"])
    for shelter_id, result in sorted(results.items())
    if result["status"] != "ok"
]
print(f"coordinates ok {len(overlay)}/{len(items)} failed {len(failed)}")
for shelter_id, error in failed[:20]:
    print("FAILED", shelter_id, error)
if failed:
    raise SystemExit(1)

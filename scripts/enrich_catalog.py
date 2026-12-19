"""Optional bounded Amazon Location geocoding. Outputs candidates, never auto-approves."""

import argparse
import json
import boto3
from pathlib import Path
from _common import ROOT, write

p = argparse.ArgumentParser()
p.add_argument("--catalog", type=Path, default=ROOT / "data/private/catalog.json")
p.add_argument("--count", type=int, default=5)
p.add_argument("--region", default="ap-south-1")
p.add_argument("--confirm-cost", action="store_true")
p.add_argument(
    "--overlay", type=Path, default=ROOT / "data/private/geocode_candidates.json"
)
a = p.parse_args()
if not a.confirm_cost or not 1 <= a.count <= 15:
    p.error("Explicit cost approval and count 1–15 required")
client = boto3.client("geo-places", region_name=a.region)
out = {}
for s in json.loads(a.catalog.read_text())["items"][: a.count]:
    response = client.geocode(
        QueryText=s["address"] + ", Delhi, India", IntendedUse="Storage", MaxResults=3
    )
    out[s["shelterId"]] = {
        "address": s["address"],
        "reviewed": False,
        "candidates": [
            {"title": r.get("Title"), "position": r.get("Position")}
            for r in response.get("ResultItems", [])
        ],
    }
write(a.overlay, out)
print(
    "Review against authoritative shelter address; create separate approved overlay with coordinates, status, purpose, reviewed=true. No automatic approval."
)

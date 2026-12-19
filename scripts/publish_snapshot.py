import argparse
import json
from pathlib import Path
from _common import outputs, cloud
from warmnet.ingestion.enrichment import merge

p = argparse.ArgumentParser()
p.add_argument("source", choices=["CATALOG", "WEATHER"])
p.add_argument("file", type=Path)
p.add_argument("--overlay", type=Path)
p.add_argument("--confirm", action="store_true")
a = p.parse_args()
if not a.confirm:
    p.error("Confirm data permission and review using --confirm")
r, s = cloud(outputs())
data = json.loads(a.file.read_text())
if a.source == "CATALOG":
    if a.overlay:
        data = merge(data, json.loads(a.overlay.read_text()))
    old = s.read_pointer("CATALOG")
    if old:
        prior = s.read_snapshot(old)
        ids = {x["shelterId"] for x in data["items"]}
        data["items"] += [
            x
            for x in prior["items"]
            if x["shelterId"] not in ids and x.get("sourceKind") == "SYNTHETIC"
        ]
print(s.publish(a.source, data))

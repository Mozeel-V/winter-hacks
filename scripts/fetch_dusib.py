import argparse
from pathlib import Path
from _common import ROOT, write
from warmnet.ingestion.fetch import fetch
from warmnet.ingestion.dusib import parse, URL

p = argparse.ArgumentParser()
p.add_argument("--confirm-permission", action="store_true")
p.add_argument("--html", type=Path)
p.add_argument("--output", default=ROOT / "data/private/catalog.json", type=Path)
a = p.parse_args()
if not a.html and not a.confirm_permission:
    p.error("Review data reuse terms first; pass --confirm-permission for manual fetch")
raw = a.html.read_bytes() if a.html else fetch(URL)
data = parse(raw)
write(a.output, data)
print(data["diagnostics"], "saved normalized catalog to", a.output)

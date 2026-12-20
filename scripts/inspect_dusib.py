import argparse
from pathlib import Path
import _common  # noqa: F401
from aashray.ingestion.dusib import parse

p = argparse.ArgumentParser()
p.add_argument("html", type=Path)
a = p.parse_args()
data = parse(a.html.read_bytes())
print(data["diagnostics"])
print("dates:", [x["date"] for x in data["items"][0]["observations"]])
print("source timestamp:", data["sourceUpdatedAt"])
print("capacity missing:", sum(x["capacity"] is None for x in data["items"]))

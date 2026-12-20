import argparse
import json
import os
import urllib.request
from _common import outputs

p = argparse.ArgumentParser()
p.add_argument("--local", action="store_true")
a = p.parse_args()
url = "http://127.0.0.1:8000/v1" if a.local else outputs()["ApiUrl"]
token = os.environ.get("AASHRAY_ACCESS_TOKEN")
for path in ["/health", "/catalog/shelters?limit=1", "/weather"] + (
    ["/me", "/dashboard"] if token else []
):
    request = urllib.request.Request(
        url + path, headers={"Authorization": "Bearer " + token} if token else {}
    )
    r = urllib.request.urlopen(request, timeout=20)
    d = json.load(r)
    assert r.status == 200 and "data" in d
    print("PASS", path)

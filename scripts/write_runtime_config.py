import argparse
import os
from _common import ROOT, outputs, write

p = argparse.ArgumentParser()
p.add_argument("--map-style-url", default=os.getenv("AASHRAY_MAP_STYLE_URL"))
p.add_argument("--raster-tile-url", default=os.getenv("AASHRAY_RASTER_TILE_URL"))
a = p.parse_args()
o = outputs()
cfg = dict(
    apiUrl=o["ApiUrl"],
    region=o["Region"],
    issuer=o["CognitoIssuer"],
    clientId=o["UserPoolClientId"],
    domain=o["CognitoDomain"],
)
if a.map_style_url:
    cfg["mapStyleUrl"] = a.map_style_url
if a.raster_tile_url:
    cfg["rasterTileUrl"] = a.raster_tile_url
write(ROOT / "frontend/public/runtime-config.json", cfg)
print("Runtime config generated; map style and raster tile URLs enable basemaps.")

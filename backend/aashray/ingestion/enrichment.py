from __future__ import annotations

import html as html_lib
import re

from bs4 import BeautifulSoup

from .dusib import text

_DETAIL_CODE = re.compile(r"Night Shelter Details of Code No\.\s*([A-Za-z0-9-]+)", re.I)
_DETAIL_NAME = re.compile(r'var\s+ns\s*=\s*"([^"]*)"')
_DETAIL_COORDINATE = re.compile(r"var\s+(lat|lng)\s*=\s*(-?\d+(?:\.\d+)?)")


def _normalize_name(value: str) -> str:
    return " ".join(html_lib.unescape(value).split()).strip().casefold()


def parse_detail_coordinates(
    *, page: str, expected_code: str, expected_name: str
) -> dict[str, object]:
    code_match = _DETAIL_CODE.search(page)
    if code_match is None:
        raise ValueError("Missing NS code in detail page")
    if code_match.group(1).strip() != expected_code:
        raise ValueError("NS code mismatch in detail page")
    name_match = _DETAIL_NAME.search(page)
    if name_match is None:
        raise ValueError("Missing shelter name in detail page")
    if _normalize_name(name_match.group(1)) != _normalize_name(expected_name):
        raise ValueError("Shelter name mismatch in detail page")
    values = dict(_DETAIL_COORDINATE.findall(page))
    if "lat" not in values or "lng" not in values:
        raise ValueError("Missing map coordinates in detail page")
    first, second = float(values["lat"]), float(values["lng"])

    def in_lat(value: float) -> bool:
        return 28.2 <= value <= 29.1

    def in_lon(value: float) -> bool:
        return 76.7 <= value <= 77.7

    if in_lat(first) and in_lon(second):
        lat, lon = first, second
    elif in_lon(first) and in_lat(second):
        lat, lon = second, first
    else:
        raise ValueError("Coordinates outside Delhi bounds")
    return {
        "lat": lat,
        "lon": lon,
        "quality": "APPROXIMATE",
        "source": "DUSIB official detail page map",
    }


def detail(html):
    soup = BeautifulSoup(html, "html.parser")
    out = {}
    for r in soup.find_all("tr"):
        cells = r.find_all(["td", "th"], recursive=False)
        if len(cells) != 2:
            continue
        k = text(cells[0]).strip(":").lower()
        v = text(cells[1])
        if k in [
            "purpose",
            "district",
            "type",
            "status",
            "shelter status",
            "operational status",
        ]:
            out[k] = v
    return out


def merge(catalog, overlay):
    for s in catalog["items"]:
        e = overlay.get(s["shelterId"])
        if e and e.get("address") == s["address"] and e.get("reviewed") is True:
            s.update(
                {
                    k: e[k]
                    for k in ["coordinates", "status", "purpose", "district"]
                    if k in e
                }
            )
    return catalog

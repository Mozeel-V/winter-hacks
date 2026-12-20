from bs4 import BeautifulSoup

from .dusib import text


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

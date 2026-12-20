import re
from datetime import datetime
from urllib.parse import urljoin, urlparse
from bs4 import BeautifulSoup
from ..domain.clock import now, iso, IST
from ..errors import AppError, require

URL = "https://www.delhishelterboard.in/occupancy-report/"


def text(x):
    return " ".join(x.get_text(" ", strip=True).split())


def number(s):
    s = s.replace(",", "").strip()
    return int(s) if s.isdigit() else None


def parse(html, fetched=None):
    soup = BeautifulSoup(html, "html.parser")
    table = None
    headers = None
    dates = []
    for t in soup.find_all("table"):
        rows = [r for r in t.find_all("tr") if r.find_parent("table") is t]
        for idx, r in enumerate(rows):
            cells = r.find_all(["td", "th"], recursive=False)
            words = [text(c) for c in cells]
            if (
                len(words) >= 5
                and "ns code" in " ".join(words).lower()
                and "capacity" in " ".join(words).lower()
                and "location" in " ".join(words).lower()
            ):
                ds = [w for w in words if re.fullmatch(r"\d{1,2}/\d{1,2}/\d{4}", w)]
                if ds:
                    table = t
                    headers = idx
                    try:
                        dates = [
                            datetime.strptime(d, "%d/%m/%Y").date().isoformat()
                            for d in ds
                        ]
                    except ValueError as exc:
                        raise AppError(
                            "SCHEMA_DRIFT", "Invalid report date", 503
                        ) from exc
                    break
        if table is not None:
            break
    require(
        table is not None and dates and dates == sorted(set(dates)),
        "SCHEMA_DRIFT",
        "Report table/date headers not recognised",
        503,
    )
    assert table is not None and headers is not None
    rows = [r for r in table.find_all("tr") if r.find_parent("table") is table]
    second = [
        text(c).lower()
        for c in rows[headers + 1].find_all(["td", "th"], recursive=False)
    ]
    require(
        [x for x in second if x in {"day", "night"}] == ["day", "night"] * len(dates),
        "SCHEMA_DRIFT",
        "Day/night header mismatch",
        503,
    )
    out = []
    category = ""
    seen = set()
    skipped = 0
    for row in rows[headers + 2 :]:
        cells = row.find_all(["td", "th"], recursive=False)
        if len(cells) == 1:
            category = text(cells[0])
            continue
        if len(cells) != 4 + 2 * len(dates):
            skipped += 1
            continue
        serial, code = text(cells[0]), text(cells[1])
        if not serial.isdigit() or not re.fullmatch(r"\d+[A-Za-z0-9-]*", code):
            skipped += 1
            continue
        loc = cells[2]
        anchors = loc.find_all("a")
        name = next(
            (
                text(a)
                for a in anchors
                if text(a) and "view more" not in text(a).lower()
            ),
            None,
        )
        if not name:
            # Avoid accidentally exporting embedded contact text.
            name = " ".join(
                s.strip()
                for s in loc.find_all(string=True, recursive=False)
                if s.strip()
            )
        if not name:
            skipped += 1
            continue
        detail = next(
            (
                urljoin(URL, a.get("href", ""))
                for a in anchors
                if "view more" in text(a).lower()
            ),
            None,
        )
        if detail and urlparse(detail).hostname not in {
            "www.delhishelterboard.in",
            "delhishelterboard.in",
        }:
            detail = None
        require(code not in seen, "SCHEMA_DRIFT", "Duplicate shelter code", 503)
        seen.add(code)
        obs = [
            {
                "date": d,
                "day": number(text(cells[4 + 2 * j])),
                "night": number(text(cells[5 + 2 * j])),
            }
            for j, d in enumerate(dates)
        ]
        latest = next((o for o in reversed(obs) if o["night"] is not None), {})
        cap = number(text(cells[3]))
        out.append(
            dict(
                shelterId="dusib:" + code,
                nsCode=code,
                name=name,
                address=name,
                type=category,
                status="UNKNOWN",
                capacity=cap,
                observations=obs,
                latestNightDate=latest.get("date"),
                latestNightOccupancy=latest.get("night"),
                sourceUrl=URL,
                detailUrl=detail,
                sourceKind="OFFICIAL_REPORT",
                retrievedAt=iso(fetched or now()),
            )
        )
    require(out, "SCHEMA_DRIFT", "No shelter rows recognised", 503)
    update = re.search(
        r"Report Last Updated on\s+(\w+,\s+\d+\s+\w+,\s+\d{4})\s+at\s+(\d+:\d+:\d+\s*[ap]m)",
        text(soup),
        re.I,
    )
    updated = None
    if update:
        stamp = " ".join(update.groups())
        for fmt in (
            "%A, %d %B, %Y %I:%M:%S %p",
            "%a, %d %b, %Y %I:%M:%S %p",
        ):
            try:
                updated = iso(datetime.strptime(stamp, fmt).replace(tzinfo=IST))
                break
            except ValueError:
                continue
    return {
        "sourceKind": "OFFICIAL_REPORT",
        "sourceUrl": URL,
        "sourceUpdatedAt": updated,
        "retrievedAt": iso(fetched or now()),
        "items": out,
        "diagnostics": {"rows": len(out), "skipped": skipped},
    }

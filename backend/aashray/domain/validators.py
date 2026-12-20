import math
from .clock import parse, IST
from ..errors import AppError, require

TAGS = {
    "GENERAL",
    "STEP_FREE",
    "WHEELCHAIR_SPACE",
    "FAMILY_TOGETHER",
    "WOMEN_ONLY",
    "OTHER_REVIEW",
}


def integer(v, lo, hi):
    require(
        type(v) is int and lo <= v <= hi, "VALIDATION", f"Expected integer {lo}–{hi}"
    )
    return v


def tags(v):
    require(
        isinstance(v, list)
        and len(v) <= 6
        and all(isinstance(x, str) and x in TAGS for x in v),
        "VALIDATION",
        "Invalid need tags",
    )
    return sorted(set(v))


def coord(v):
    require(
        isinstance(v, dict)
        and set(v) == {"lat", "lon"}
        and all(type(x) in (int, float) and math.isfinite(x) for x in v.values()),
        "VALIDATION",
        "Invalid coordinates",
    )
    require(
        28.2 <= v["lat"] <= 29.1 and 76.7 <= v["lon"] <= 77.7,
        "VALIDATION",
        "Use synthetic coordinates within Delhi",
    )
    return v


def fields(b, allowed, required=()):
    require(
        isinstance(b, dict)
        and set(b) <= set(allowed.split())
        and set(required) <= set(b),
        "VALIDATION",
        "Unknown or missing fields",
    )


def boolean(v):
    require(type(v) is bool, "VALIDATION", "Expected boolean")
    return v


def instant(v):
    try:
        return parse(v)
    except (TypeError, ValueError, AttributeError) as exc:
        raise AppError("VALIDATION", "Expected ISO timestamp with offset") from exc


def grid(v):
    t = instant(v).astimezone(IST)
    require(
        t.second == 0 and t.microsecond == 0 and (t.hour * 60 + t.minute) % 90 == 0,
        "VALIDATION",
        "Use 90-minute IST grid",
    )
    return t

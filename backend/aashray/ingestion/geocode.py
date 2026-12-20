from __future__ import annotations

import re

_ALIASES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bGTB Hospital\b", re.I), "Guru Teg Bahadur Hospital"),
    (re.compile(r"\bRML Hospital\b", re.I), "Dr Ram Manohar Lohia Hospital"),
    (re.compile(r"\bLNJP Hospital\b", re.I), "Lok Nayak Hospital"),
    (
        re.compile(r"\bIHBAS\b", re.I),
        "Institute of Human Behaviour and Allied Sciences",
    ),
    (
        re.compile(r"\bAIIMS\b", re.I),
        "All India Institute of Medical Sciences",
    ),
    (
        re.compile(r"\bGB Pant Hospital\b", re.I),
        "Govind Ballabh Pant Hospital",
    ),
    (
        re.compile(r"\bLady Hardinge(?: Hospital)?\b", re.I),
        "Lady Hardinge Medical College",
    ),
    (
        re.compile(r"\bChacha Nehru Hospital\b", re.I),
        "Chacha Nehru Bal Chikitsalaya",
    ),
    (
        re.compile(r"\bBikaji Kama Place\b", re.I),
        "Bhikaji Cama Place",
    ),
    (re.compile(r"\bChatterpur\b", re.I), "Chhatarpur"),
    (re.compile(r"\bShahdra\b", re.I), "Shahdara"),
    (
        re.compile(r"\bTown Hall Chandni Chowk\b", re.I),
        "Chandni Chowk",
    ),
]

_SEPARATOR = re.compile(
    r"\b(?:near|opposite|behind|under|at|beside|outside|in front of)\b", re.I
)
_STOPWORDS = {
    "delhi",
    "india",
    "new",
    "near",
    "opposite",
    "behind",
    "under",
    "beside",
    "outside",
    "front",
    "ground",
    "floor",
    "first",
    "second",
    "third",
    "fourth",
    "fifth",
    "basement",
    "family",
    "parking",
    "side",
    "gate",
    "no",
    "ns",
    "and",
}


def _strip_units(value: str) -> str:
    value = re.sub(r"\s*[-–]\s*\d+\s*$", "", value)
    if re.search(
        r"\b(?:sector|phase|gate|block|no|part|ward)\s*[.-]?\s*\d+\s*$",
        value,
        re.I,
    ):
        return value
    return re.sub(r"\s+\d+\s*$", "", value)


def _prepare(value: str) -> str:
    text = value.replace("&", " and ")
    text = re.sub(r"\([^)]*\)", " ", text)
    text = re.sub(
        r"\b(?:ground|first|second|third|fourth|fifth)\s+floor\b",
        " ",
        text,
        flags=re.I,
    )
    text = re.sub(r"\bbasement\b", " ", text, flags=re.I)
    text = re.sub(r"\bfamily\b", " ", text, flags=re.I)
    text = re.sub(r"\bporta\s+cabin\s*[- ]?\d*\b", " ", text, flags=re.I)
    text = re.sub(r"\bnear\s+ns\s*[- ]?\d+\b", " ", text, flags=re.I)
    text = re.sub(r"\bns\s*[- ]?\d+\b", " ", text, flags=re.I)
    text = re.sub(
        r"\b(Road|Street|Marg|Lane|Nagar|Colony|Park|Market|Chowk|Bagh|Garden|"
        r"Place|Hospital|Maidan|Vihar|Puri|puram|Enclave|Gate|Block|Bridge|"
        r"Flyover)-\d+\b",
        r"\1",
        text,
        flags=re.I,
    )
    for pattern, replacement in _ALIASES:
        text = pattern.sub(replacement, text)
    text = re.sub(r"[^A-Za-z0-9,./()\- ]+", " ", text)
    text = " ".join(text.split()).strip(" ,.-")
    text = _strip_units(text)
    return " ".join(text.split()).strip(" ,.-")


def query_variants(name: str) -> list[str]:
    full = _prepare(name)
    variants = [full] if full else []
    for part in _SEPARATOR.split(name):
        prepared = _prepare(part)
        if len(prepared) >= 3:
            variants.append(prepared)
    trimmed = re.sub(
        r"\b(?:near|opposite|behind|under|beside|outside)\b.*$",
        "",
        full,
        flags=re.I,
    )
    trimmed = _prepare(trimmed)
    if len(trimmed) >= 3:
        variants.append(trimmed)
    shortened = re.sub(
        r"\b(?:gate|entry|exit|footover|foot over|bridge|community hall|"
        r"parking|hanger|tent|porta)\b.*$",
        "",
        full,
        flags=re.I,
    )
    shortened = _prepare(shortened)
    if len(shortened) >= 3:
        variants.append(shortened)
    for segment in name.split(","):
        prepared = _prepare(segment)
        if len(prepared) >= 4:
            variants.append(prepared)
    seen: set[str] = set()
    result: list[str] = []
    for variant in variants:
        key = variant.casefold()
        if key not in seen:
            seen.add(key)
            result.append(variant)
    return result[:5]


def significant_tokens(value: str) -> set[str]:
    return {
        token
        for token in re.findall(r"[a-z0-9]+", value.casefold())
        if len(token) >= 3 and token not in _STOPWORDS
    }


def token_overlap(query: str, text: str) -> int:
    return len(significant_tokens(query) & significant_tokens(text))

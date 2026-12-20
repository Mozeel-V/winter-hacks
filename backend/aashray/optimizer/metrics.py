from collections import Counter


def score(options):
    c = Counter()
    load = Counter()
    for o in options:
        c[o["urgency"]] += o["partySize"]
        load[o["volunteerId"]] += 1
    cost = sum(
        o["distanceM"] + 30 * o["waitMin"] + (o["coldLoad"] or 0) * 2 for o in options
    ) + 500 * sum(n * n for n in load.values())
    return (c["HIGH"], c["NORMAL"], c["LOW"], len(options), -cost)


def evaluate(options):
    return {
        "persons": sum(o["partySize"] for o in options),
        "groups": len(options),
        "distanceKm": round(sum(o["distanceM"] for o in options) / 1000, 2),
        "travelMin": sum(o["travelMin"] for o in options),
        "waitMin": sum(o["waitMin"] for o in options),
        "coldLoad": (
            None
            if any(o["weatherUnknown"] for o in options)
            else round(sum(o["coldLoad"] for o in options), 2)
        ),
        "score": list(score(options)),
        "unknownCount": sum(o["weatherUnknown"] for o in options),
    }

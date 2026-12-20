from collections import Counter
from ..domain.models import remaining_quota
from ..domain.clock import day


class Resources:
    def __init__(self, p):
        self.quota = {i["intakeId"]: remaining_quota(i) for i in p.intakes}
        self.used = set()
        self.count = Counter(
            (s["volunteerId"], day(s["startsAt"]))
            for s in p.slots
            if s["state"] in {"RESERVED", "COMPLETED"}
        )
        self.limits = {v["volunteerId"]: v["maxSlotsPerDay"] for v in p.volunteers}

    def fits(self, o):
        return (
            o["slotId"] not in self.used
            and self.quota[o["intakeId"]] >= o["partySize"]
            and self.count[o["volunteerId"], day(o["startsAt"])]
            < self.limits[o["volunteerId"]]
        )

    def add(self, o):
        self.used.add(o["slotId"])
        self.quota[o["intakeId"]] -= o["partySize"]
        self.count[o["volunteerId"], day(o["startsAt"])] += 1

    def remove(self, o):
        self.used.remove(o["slotId"])
        self.quota[o["intakeId"]] += o["partySize"]
        self.count[o["volunteerId"], day(o["startsAt"])] -= 1


def ordered(p):
    return sorted(
        p.requests,
        key=lambda r: (
            {"HIGH": 0, "NORMAL": 1, "LOW": 2}[r["urgency"]],
            r["createdAt"],
            r["requestId"],
        ),
    )


def greedy(p, candidates):
    res = Resources(p)
    selected = []
    for r in ordered(p):
        for o in candidates[r["requestId"]]:
            if res.fits(o):
                res.add(o)
                selected.append(o)
                break
    return selected

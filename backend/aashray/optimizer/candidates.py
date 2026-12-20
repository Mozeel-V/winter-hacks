from collections import Counter
from datetime import timedelta
from ..domain.clock import parse, iso, day
from ..domain.models import remaining_quota
from ..services.weather import cold_factor
from .travel import HaversineProvider


def generate(p):
    catalog = {s["shelterId"]: s for s in p.catalog}
    vols = {v["volunteerId"]: v for v in p.volunteers}
    out = {}
    reasons = {}
    counts = Counter(
        (s["volunteerId"], day(s["startsAt"]))
        for s in p.slots
        if s["state"] in {"RESERVED", "COMPLETED"}
    )
    travel = HaversineProvider()
    for r in p.requests:
        rid = r["requestId"]
        opts = []
        why = set()
        needs = set(r["needTags"])
        size = r["partySize"]
        if r["state"] != "VERIFIED" or not r["consent"] or r.get("missionId"):
            out[rid] = []
            reasons[rid] = ["ALREADY_ASSIGNED"]
            continue
        for i in p.intakes:
            s = catalog.get(i["shelterId"], {})
            c = s.get("coordinates", {})
            if i["state"] != "OPEN" or remaining_quota(i) < size:
                why.add("NO_CONFIRMED_INTAKE")
                continue
            if s.get("status") != "ACTIVE" or c.get("quality") != "REVIEWED":
                why.add("NO_COORDINATES")
                continue
            if (
                "OTHER_REVIEW" in needs
                or ("GENERAL" in needs and not i["allowsGeneral"])
                or not (needs - {"GENERAL"}) <= set(i["eligibleNeedTags"])
            ):
                why.add("NO_ELIGIBLE_SHELTER")
                continue
            for slot in p.slots:
                v = vols.get(slot["volunteerId"])
                start = parse(slot["startsAt"])
                end = parse(slot["endsAt"])
                if (
                    not v
                    or not v["enabled"]
                    or slot["state"] != "AVAILABLE"
                    or slot.get("withdrawRequested")
                    or start < p.asOf + timedelta(minutes=2)
                    or counts[v["volunteerId"], day(slot["startsAt"])]
                    >= v["maxSlotsPerDay"]
                ):
                    why.add("NO_AVAILABLE_SLOT")
                    continue
                if size > v["vehicleSeats"] or not (
                    needs & {"STEP_FREE", "WHEELCHAIR_SPACE"}
                ) <= set(v["trainingTags"]):
                    why.add("NO_VEHICLE_CAPACITY")
                    continue
                d1, t1 = travel.estimate(v["base"], r["location"])
                d2, t2 = travel.estimate(r["location"], c)
                d3, t3 = travel.estimate(c, v["base"])
                pickup = start + timedelta(minutes=t1 + 5)
                arrival = pickup + timedelta(minutes=t2 + 5)
                finish = arrival + timedelta(minutes=t3 + 5)
                if (
                    finish > end
                    or arrival < parse(i["startsAt"])
                    or arrival > parse(i["endsAt"]) - timedelta(minutes=5)
                ):
                    why.add("SHIFT_OR_INTAKE_WINDOW")
                    continue
                wait = max(0, round((pickup - p.asOf).total_seconds() / 60))
                cold = (
                    None
                    if not p.forecast.get("retrievedAt")
                    or p.asOf - parse(p.forecast["retrievedAt"]) > timedelta(hours=12)
                    else cold_factor(p.forecast, r["location"], pickup)
                )
                opts.append(
                    dict(
                        requestId=rid,
                        intakeId=i["intakeId"],
                        shelterId=i["shelterId"],
                        volunteerId=v["volunteerId"],
                        slotId=slot["slotId"],
                        partySize=size,
                        urgency=r["urgency"],
                        pickupAt=iso(pickup),
                        arrivalAt=iso(arrival),
                        finishAt=iso(finish),
                        startsAt=slot["startsAt"],
                        endsAt=slot["endsAt"],
                        distanceM=d1 + d2 + d3,
                        travelMin=t1 + t2 + t3,
                        waitMin=wait,
                        coldLoad=None if cold is None else round(cold * wait * size, 2),
                        weatherUnknown=cold is None,
                        estimateKind="ROAD_FACTOR_PROXY",
                    )
                )
        out[rid] = sorted(
            opts,
            key=lambda o: (
                o["distanceM"] + 30 * o["waitMin"],
                o["shelterId"],
                o["slotId"],
            ),
        )
        reasons[rid] = sorted(why or {"NO_CONFIRMED_INTAKE"})
    return out, reasons

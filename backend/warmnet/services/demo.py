from datetime import timedelta
from ..domain.clock import iso, now, IST
from ..domain.models import record
from ..config import WORKSPACE as W


def scenario(t=None, volunteer_id="demo-vol-a", second_volunteer_id="demo-vol-b"):
    t = t or now()
    local = t.astimezone(IST)
    midnight = local.replace(hour=0, minute=0, second=0, microsecond=0)
    start = midnight + timedelta(
        minutes=90 * (int((local - midnight).total_seconds() // 5400) + 1)
    )
    if start - t < timedelta(minutes=10):
        start += timedelta(minutes=90)
    s1 = {"lat": 28.630, "lon": 77.220}
    s2 = {"lat": 28.643, "lon": 77.231}
    r1 = {"lat": 28.631, "lon": 77.220}
    r2 = {"lat": 28.629, "lon": 77.221}
    points = [s1, s2]
    cat = {
        "sourceKind": "SYNTHETIC",
        "retrievedAt": iso(t),
        "items": [
            dict(
                shelterId=f"demo:s{i+1}",
                name=f"Fictional shelter {chr(65+i)}",
                address="Synthetic Delhi pilot point",
                capacity=2,
                status="ACTIVE",
                sourceKind="SYNTHETIC",
                coordinates={**p, "quality": "REVIEWED"},
                observations=[],
            )
            for i, p in enumerate(points)
        ],
    }
    weather = {
        "sourceKind": "SYNTHETIC",
        "source": "Synthetic forecast",
        "retrievedAt": iso(t),
        "locations": [
            {
                "id": "demo",
                "lat": 28.63,
                "lon": 77.22,
                "hours": [
                    {
                        "validAt": iso(start + timedelta(hours=h)),
                        "temperatureC": 8 + h / 4,
                        "apparentC": 6 + h / 4,
                    }
                    for h in range(-3, 25)
                ],
            }
        ],
    }
    items = {
        "META": {"epoch": 0, "workspaceId": "demo", "dataMode": "DEMO", "version": 1}
    }
    for i, p in enumerate(points):
        sid = f"demo:s{i+1}"
        items["INTAKE#" + sid] = record(
            intakeId=f"demo-i{i+1}",
            shelterId=sid,
            startsAt=iso(start - timedelta(minutes=10)),
            endsAt=iso(start + timedelta(hours=4)),
            quota=2,
            held=0,
            arrived=0,
            state="OPEN",
            eligibleNeedTags=["STEP_FREE"] if i == 0 else [],
            allowsGeneral=True,
            confirmedBy="seed",
            confirmedAt=iso(t),
        )
        vid = volunteer_id if i == 0 else second_volunteer_id
        items["VOL#" + vid] = record(
            volunteerId=vid,
            displayName=f"Volunteer {chr(65+i)} (demo)",
            base=s1,
            vehicleSeats=2,
            trainingTags=["STEP_FREE"],
            maxSlotsPerDay=2,
            enabled=True,
        )
        slot = vid + "#" + iso(start)
        items["SLOT#" + slot] = record(
            slotId=slot,
            volunteerId=vid,
            startsAt=iso(start),
            endsAt=iso(start + timedelta(minutes=90)),
            state="AVAILABLE",
            withdrawRequested=False,
        )
        rid = f"demo-case-{i+1}"
        items["CASE#" + rid] = record(
            requestId=rid,
            partySize=2,
            location=[r1, r2][i],
            needTags=["GENERAL"] if i == 0 else ["STEP_FREE"],
            urgency="NORMAL",
            consent=True,
            state="VERIFIED",
            createdAt=iso(t + timedelta(seconds=i)),
            verifiedAt=iso(t),
            verifiedBy="seed",
            createdBy="seed",
        )
    return cat, weather, items


def seed(
    repo,
    snap,
    t=None,
    volunteer_id="demo-vol-a",
    operator_id=None,
    keep_catalog=None,
    second_volunteer_id="demo-vol-b",
):
    c, w, items = scenario(t, volunteer_id, second_volunteer_id)
    require_empty = repo.get(W, "META") is None
    if not require_empty:
        raise ValueError("Workspace exists; use a new stack for reset")
    if keep_catalog:
        keep_catalog = {
            **keep_catalog,
            "items": [
                s
                for s in keep_catalog["items"]
                if not s["shelterId"].startswith("demo:")
            ]
            + c["items"],
            "retrievedAt": c["retrievedAt"],
        }
        c = keep_catalog
    if operator_id:
        items["OPERATOR#" + operator_id] = record(shelterIds=["demo:s1", "demo:s2"])
    snap.publish("CATALOG", c)
    snap.publish("WEATHER", w)
    repo.transact([(W, k, None, v) for k, v in items.items()])
    return items

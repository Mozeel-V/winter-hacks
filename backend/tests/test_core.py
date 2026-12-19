import pytest
from datetime import datetime, timezone
from warmnet.repositories.memory import MemoryRepository
from warmnet.repositories.snapshots import MemorySnapshots
from warmnet.services.demo import seed
from warmnet.services.operations import Operations
from warmnet.auth import Principal
from warmnet.errors import AppError
from warmnet.api import handle
from warmnet.ingestion.dusib import parse
from uuid import uuid4


@pytest.fixture
def workspace():
    t = datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)
    r = MemoryRepository()
    s = MemorySnapshots(r)
    seed(r, s, t, volunteer_id="v-a", operator_id="op")
    o = Operations(r, s, lambda: t)
    return o, Principal("co", frozenset(["COORDINATOR"]))


def write(o, p, path, b={}, method="POST", key=None):
    return o.dispatch(p, method, path, b, {}, key or uuid4().hex)


def preview(o, p):
    return write(o, p, "/plans")


def approve(o, p, plan, key=None):
    return write(
        o,
        p,
        "/plans/" + plan["planId"] + "/approve",
        {
            "expectedEpoch": plan["epoch"],
            "acknowledgedEstimates": True,
            "acknowledgedWeatherUnknown": True,
        },
        key=key,
    )


def test_counterexample(workspace):
    o, p = workspace
    res = preview(o, p)
    assert res["baselineMetrics"]["persons"] == 2
    assert res["proposedMetrics"]["persons"] == 4
    assert res["proposedMetrics"]["score"] > res["baselineMetrics"]["score"]


def test_commit_replay_and_stale(workspace):
    o, p = workspace
    first = preview(o, p)
    second = preview(o, p)
    key = uuid4().hex
    a = approve(o, p, first, key)
    assert a == approve(o, p, first, key)
    assert len(o.list("MISSION#")) == 2
    assert sum(i["held"] for i in o.list("INTAKE#")) == 4
    with pytest.raises(AppError):
        approve(o, p, second)


def test_pause_and_cancel(workspace):
    o, p = workspace
    approve(o, p, preview(o, p))
    m = o.list("MISSION#")[0]
    i = o.need("INTAKE#" + m["shelterId"])
    write(
        o,
        p,
        "/intakes/" + m["shelterId"] + "/state",
        {"expectedVersion": i["version"], "action": "PAUSE"},
    )
    m = o.need("MISSION#" + m["missionId"])
    assert m["attentionReason"] == "INTAKE_PAUSED"
    write(
        o,
        p,
        "/missions/" + m["missionId"] + "/transition",
        {"expectedVersion": m["version"], "action": "CANCEL"},
    )
    assert o.need("INTAKE#" + m["shelterId"])["held"] == 0
    assert o.need("CASE#" + m["requestId"])["state"] == "VERIFIED"


def test_arrival(workspace):
    o, p = workspace
    approve(o, p, preview(o, p))
    m = next(m for m in o.list("MISSION#") if m["volunteerId"] == "v-a")
    v = Principal("v-a", frozenset(["VOLUNTEER"]))
    op = Principal("op", frozenset(["OPERATOR"]))
    path = "/missions/" + m["missionId"] + "/transition"
    for a in ["ACCEPT", "DEPART", "PICKUP"]:
        m = write(
            o,
            v,
            path,
            {"expectedVersion": m["version"], "action": a, "consentConfirmed": True},
        )
    with pytest.raises(AppError):
        write(
            o,
            p,
            path,
            {
                "expectedVersion": m["version"],
                "action": "CANCEL",
                "safeStopConfirmed": True,
            },
        )
    m = write(
        o,
        op,
        path,
        {"expectedVersion": m["version"], "action": "ARRIVE", "consentConfirmed": True},
    )
    assert m["state"] == "ARRIVED"
    i = o.need("INTAKE#" + m["shelterId"])
    assert i["held"] == 0 and i["arrived"] == 2
    with pytest.raises(AppError):
        write(
            o,
            op,
            path,
            {
                "expectedVersion": m["version"],
                "action": "ARRIVE",
                "consentConfirmed": True,
            },
        )


def test_cross_role(workspace):
    o, p = workspace
    approve(o, p, preview(o, p))
    v = Principal("stranger", frozenset(["VOLUNTEER"]))
    assert o.dispatch(v, "GET", "/missions", {}, {}, None)["items"] == []
    with pytest.raises(AppError):
        o.dispatch(v, "GET", "/requests", {}, {}, None)


def test_source_update_stale(workspace):
    o, p = workspace
    a = preview(o, p)
    w = o.source("WEATHER")[1]
    o.snap.publish("WEATHER", {**w, "changed": True})
    with pytest.raises(AppError):
        approve(o, p, a)


def test_public_no_private(workspace):
    o, p = workspace
    import json

    response = handle(
        {
            "rawPath": "/v1/catalog/shelters",
            "requestContext": {"http": {"method": "GET"}},
        },
        o,
    )
    assert response["statusCode"] == 200
    assert "volunteerId" not in response["body"]
    assert len(json.loads(response["body"])["data"]["items"]) == 2
    assert (
        handle(
            {"rawPath": "/v1/dashboard", "requestContext": {"http": {"method": "GET"}}},
            o,
        )["statusCode"]
        == 401
    )


def test_parser():
    html = """<table><tr><th rowspan="2">S.No.</th><th rowspan="2">NS Code</th><th rowspan="2">Location of Shelter Homes</th><th rowspan="2">Capacity</th><th colspan="2">18/12/2026</th></tr><tr><th>Day</th><th>Night</th></tr><tr><td colspan="6">RCC</td></tr><tr><td>1</td><td>001</td><td><a>Fictional place</a><table><tr><td>Private fake contact</td></tr></table><a href="details?id=1">View more details</a></td><td>20</td><td>0</td><td>NA</td></tr></table>"""
    d = parse(html)
    s = d["items"][0]
    assert (
        s["nsCode"] == "001"
        and s["observations"][0]["day"] == 0
        and s["observations"][0]["night"] is None
    )
    assert "Private fake" not in str(d)


def test_concurrent_approval(workspace):
    from concurrent.futures import ThreadPoolExecutor

    o, p = workspace
    a, b = preview(o, p), preview(o, p)

    def run(x):
        try:
            approve(o, p, x)
            return True
        except AppError:
            return False

    with ThreadPoolExecutor(2) as pool:
        assert sum(pool.map(run, [a, b])) == 1
    assert len(o.list("MISSION#")) == 2


def test_idempotency_mismatch(workspace):
    o, p = workspace
    key = uuid4().hex
    write(o, p, "/plans", {}, key=key)
    with pytest.raises(AppError) as e:
        write(o, p, "/plans", {"requestIds": ["demo-case-1"]}, key=key)
    assert e.value.code == "IDEMPOTENCY_MISMATCH"


def test_weather_timezone():
    from warmnet.ingestion.weather import parse as parse_weather, FIELDS

    raw = {
        "timezone": "Asia/Kolkata",
        "hourly_units": {
            "temperature_2m": "°C",
            "apparent_temperature": "°C",
            "wind_speed_10m": "km/h",
        },
        "hourly": {"time": ["2026-12-19T18:30"], **{k: [8] for k in FIELDS}},
    }
    data = parse_weather(raw, ("Delhi", 28.63, 77.22))
    assert data["hours"][0]["validAt"] == "2026-12-19T13:00:00Z"


def test_withdraw_reserved(workspace):
    o, p = workspace
    approve(o, p, preview(o, p))
    m = next(m for m in o.list("MISSION#") if m["volunteerId"] == "v-a")
    s = o.need("SLOT#" + m["slotId"])
    v = Principal("v-a", frozenset(["VOLUNTEER"]))
    write(
        o,
        v,
        "/slots/v-a",
        {
            "expectedVersion": s["version"],
            "startsAt": s["startsAt"],
            "availability": False,
        },
        method="PUT",
    )
    assert o.need("SLOT#" + m["slotId"])["state"] == "RESERVED"
    assert (
        o.need("MISSION#" + m["missionId"])["attentionReason"] == "VOLUNTEER_WITHDRAWAL"
    )

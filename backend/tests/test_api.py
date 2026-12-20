import json
from datetime import datetime, timezone

import pytest

from aashray.api import handle
from aashray.auth import Principal
from aashray.repositories.memory import MemoryRepository
from aashray.repositories.snapshots import MemorySnapshots
from aashray.services.demo import seed
from aashray.services.operations import Operations


@pytest.fixture
def workspace():
    t = datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)
    repo = MemoryRepository()
    snapshots = MemorySnapshots(repo)
    seed(
        repo,
        snapshots,
        t,
        volunteer_id="v-a",
        operator_id="op",
    )
    ops = Operations(repo, snapshots, lambda: t)
    coordinator = Principal("co", frozenset({"COORDINATOR"}))
    volunteer = Principal("v-a", frozenset({"VOLUNTEER"}))
    operator = Principal("op", frozenset({"OPERATOR"}))
    return ops, coordinator, volunteer, operator


def event(path, method="GET", body=None, headers=None, query=None):
    value = {
        "rawPath": path,
        "requestContext": {"http": {"method": method}},
    }
    if body is not None:
        value["body"] = body if isinstance(body, str) else json.dumps(body)
    if headers is not None:
        value["headers"] = headers
    if query is not None:
        value["queryStringParameters"] = query
    return value


def response(value):
    reply = json.loads(value["body"])
    reply["statusCode"] = value["statusCode"]
    return reply


def test_public_routes_catalog_detail_and_paging(workspace):
    ops = workspace[0]
    health = response(handle(event("/v1/health"), ops))
    assert health["statusCode"] == 200
    assert health["data"] == {"status": "ok", "service": "Aashray", "mode": "DEMO"}
    assert health["meta"]["dataMode"] == "DEMO"

    showcase = response(handle(event("/v1/showcase"), ops))
    assert showcase["statusCode"] == 200
    assert "Sign in" in showcase["data"]["message"]

    weather = response(handle(event("/v1/weather"), ops))
    assert weather["statusCode"] == 200
    assert weather["data"]["sourceKind"] == "SYNTHETIC"
    assert weather["data"]["snapshotVersion"]

    catalog = response(handle(event("/v1/catalog/shelters"), ops))
    assert catalog["statusCode"] == 200
    assert len(catalog["data"]["items"]) == 2
    assert "volunteerId" not in handle(event("/v1/catalog/shelters"), ops)["body"]

    filtered = response(
        handle(
            event("/v1/catalog/shelters", query={"q": "shelter b"}),
            ops,
        )
    )
    assert [x["shelterId"] for x in filtered["data"]["items"]] == ["demo:s2"]

    page_one = response(
        handle(event("/v1/catalog/shelters", query={"limit": "1"}), ops)
    )
    assert len(page_one["data"]["items"]) == 1
    assert page_one["data"]["nextCursor"] == "1"
    page_two = response(
        handle(
            event(
                "/v1/catalog/shelters",
                query={"limit": "1", "cursor": "1"},
            ),
            ops,
        )
    )
    assert [x["shelterId"] for x in page_two["data"]["items"]] == ["demo:s2"]
    assert page_two["data"]["nextCursor"] is None

    detail = response(handle(event("/v1/catalog/shelters/demo:s1"), ops))
    assert detail["statusCode"] == 200
    assert detail["data"]["shelterId"] == "demo:s1"
    missing = response(handle(event("/v1/catalog/shelters/missing"), ops))
    assert missing["statusCode"] == 404
    assert missing["error"]["code"] == "NOT_FOUND"


def test_auth_and_role_boundaries(workspace):
    ops, coordinator, volunteer, operator = workspace
    no_auth = response(handle(event("/v1/dashboard"), ops))
    assert no_auth["statusCode"] == 401
    assert no_auth["error"]["code"] == "UNAUTHENTICATED"

    dashboard = response(handle(event("/v1/dashboard"), ops, coordinator))
    assert dashboard["statusCode"] == 200
    assert len(dashboard["data"]["requests"]) == 2
    assert dashboard["data"]["epoch"] == 0

    forbidden = response(handle(event("/v1/dashboard"), ops, volunteer))
    assert forbidden["statusCode"] == 403
    assert forbidden["error"]["code"] == "FORBIDDEN"
    requests = response(handle(event("/v1/requests"), ops, volunteer))
    assert requests["statusCode"] == 403

    slots = response(handle(event("/v1/slots"), ops, volunteer))
    assert slots["statusCode"] == 200
    assert {x["volunteerId"] for x in slots["data"]["items"]} == {"v-a"}

    me = response(handle(event("/v1/me"), ops, operator))
    assert me["statusCode"] == 200
    assert me["data"]["sub"] == "op"
    assert me["data"]["roles"] == ["OPERATOR"]
    assert me["data"]["shelterIds"] == ["demo:s1", "demo:s2"]

    operator_intakes = response(handle(event("/v1/intakes"), ops, operator))
    assert operator_intakes["statusCode"] == 200
    assert {x["shelterId"] for x in operator_intakes["data"]["items"]} == {
        "demo:s1",
        "demo:s2",
    }

    unassigned_operator = Principal("op2", frozenset({"OPERATOR"}))
    intakes = response(handle(event("/v1/intakes"), ops, unassigned_operator))
    assert intakes["statusCode"] == 200
    assert intakes["data"]["items"] == []
    denied = response(
        handle(
            event(
                "/v1/intakes/demo:s1/state",
                "POST",
                body={"expectedVersion": 1, "action": "PAUSE"},
                headers={"Idempotency-Key": "12345678"},
            ),
            ops,
            unassigned_operator,
        )
    )
    assert denied["statusCode"] == 403
    assert denied["error"]["code"] == "FORBIDDEN"

    cross_volunteer = response(
        handle(
            event(
                "/v1/volunteers/v-b",
                "PUT",
                body={
                    "expectedVersion": 1,
                    "base": {"lat": 28.63, "lon": 77.22},
                    "vehicleSeats": 2,
                    "maxSlotsPerDay": 2,
                },
                headers={"Idempotency-Key": "12345678"},
            ),
            ops,
            volunteer,
        )
    )
    assert cross_volunteer["statusCode"] == 403


def test_mutations_require_idempotency_and_replay(workspace):
    ops, coordinator, _, _ = workspace
    payload = {
        "partySize": 2,
        "location": {"lat": 28.63, "lon": 77.22},
        "needTags": ["GENERAL"],
        "urgency": "NORMAL",
        "consent": True,
    }
    missing_key = response(
        handle(event("/v1/requests", "POST", body=payload), ops, coordinator)
    )
    assert missing_key["statusCode"] == 400
    assert missing_key["error"]["message"] == "Idempotency-Key required"

    short_key = response(
        handle(
            event(
                "/v1/requests",
                "POST",
                body=payload,
                headers={"Idempotency-Key": "short"},
            ),
            ops,
            coordinator,
        )
    )
    assert short_key["statusCode"] == 400

    headers = {"Idempotency-Key": "create-request-1"}
    created = response(
        handle(
            event("/v1/requests", "POST", body=payload, headers=headers),
            ops,
            coordinator,
        )
    )
    assert created["statusCode"] == 200
    request_id = created["data"]["requestId"]
    assert created["data"]["state"] == "REPORTED"
    assert ops.meta()["epoch"] == 1
    assert len(ops.list("CASE#")) == 3

    replay = response(
        handle(
            event("/v1/requests", "POST", body=payload, headers=headers),
            ops,
            coordinator,
        )
    )
    assert replay["statusCode"] == 200
    assert replay["data"]["requestId"] == request_id
    assert ops.meta()["epoch"] == 1
    assert len(ops.list("CASE#")) == 3

    mismatch = response(
        handle(
            event(
                "/v1/requests",
                "POST",
                body={**payload, "urgency": "HIGH"},
                headers=headers,
            ),
            ops,
            coordinator,
        )
    )
    assert mismatch["statusCode"] == 409
    assert mismatch["error"]["code"] == "IDEMPOTENCY_MISMATCH"

    invalid_json = response(
        handle(
            event(
                "/v1/requests",
                "POST",
                body="{",
                headers={"Idempotency-Key": "invalid-json-1"},
            ),
            ops,
            coordinator,
        )
    )
    assert invalid_json["statusCode"] == 400
    assert invalid_json["error"]["message"] == "Invalid JSON"


def test_stale_plan_approval_returns_409(workspace):
    ops, coordinator, _, _ = workspace
    preview = response(
        handle(
            event(
                "/v1/plans",
                "POST",
                body={},
                headers={"Idempotency-Key": "preview-plan-1"},
            ),
            ops,
            coordinator,
        )
    )
    assert preview["statusCode"] == 200
    plan = preview["data"]
    created = response(
        handle(
            event(
                "/v1/requests",
                "POST",
                body={
                    "partySize": 2,
                    "location": {"lat": 28.63, "lon": 77.22},
                    "needTags": ["GENERAL"],
                    "urgency": "NORMAL",
                    "consent": True,
                },
                headers={"Idempotency-Key": "create-after-preview"},
            ),
            ops,
            coordinator,
        )
    )
    assert created["statusCode"] == 200
    stale = response(
        handle(
            event(
                f"/v1/plans/{plan['planId']}/approve",
                "POST",
                body={
                    "expectedEpoch": plan["epoch"],
                    "acknowledgedEstimates": True,
                    "acknowledgedWeatherUnknown": True,
                },
                headers={"Idempotency-Key": "approve-stale-plan"},
            ),
            ops,
            coordinator,
        )
    )
    assert stale["statusCode"] == 409
    assert stale["error"]["code"] == "PLAN_STALE"


def test_validation_and_unknown_route_errors(workspace):
    ops, coordinator, _, _ = workspace
    bad_body = response(
        handle(
            event(
                "/v1/requests",
                "POST",
                body={
                    "partySize": 2,
                    "location": {"lat": 28.63, "lon": 77.22},
                    "needTags": ["GENERAL"],
                    "urgency": "NORMAL",
                    "consent": True,
                    "extra": "field",
                },
                headers={"Idempotency-Key": "bad-body-1"},
            ),
            ops,
            coordinator,
        )
    )
    assert bad_body["statusCode"] == 400
    assert bad_body["error"]["message"] == "Unknown or missing fields"

    unknown = response(handle(event("/v1/unknown"), ops, coordinator))
    assert unknown["statusCode"] == 404
    assert unknown["error"]["code"] == "NOT_FOUND"

import copy
from datetime import datetime, timedelta, timezone

import pytest

from aashray.domain.clock import iso
from aashray.errors import AppError
from aashray.optimizer.candidates import generate
from aashray.optimizer.search import solve
from aashray.optimizer.validate import validate
from aashray.repositories.memory import MemoryRepository
from aashray.repositories.snapshots import MemorySnapshots
from aashray.services.demo import seed
from aashray.services.operations import Operations


@pytest.fixture
def planning_input():
    t = datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)
    repo = MemoryRepository()
    snapshots = MemorySnapshots(repo)
    seed(repo, snapshots, t)
    return Operations(repo, snapshots, lambda: t).planning_input()[3]


def request(p, request_id):
    return next(r for r in p.requests if r["requestId"] == request_id)


def test_solver_counterexample_is_valid_and_deterministic(planning_input):
    p = planning_input
    result = solve(p)
    baseline = result["baselineMetrics"]
    proposed = result["proposedMetrics"]
    assert isinstance(baseline, dict)
    assert isinstance(proposed, dict)
    assert baseline["persons"] == 2
    assert proposed["persons"] == 4
    assert result["solverStatus"] == "EXHAUSTED_RETAINED_SET"
    assert result["candidateTruncated"] is False
    assignments = result["assignments"]
    assert isinstance(assignments, list)
    for item in assignments:
        assert isinstance(item, dict)
    assigned = {o["requestId"]: o for o in assignments}
    assert assigned["demo-case-1"]["shelterId"] == "demo:s2"
    assert assigned["demo-case-2"]["shelterId"] == "demo:s1"
    validate(p, assignments)
    repeated = solve(p)
    repeated_assignments = repeated["assignments"]
    repeated_proposed = repeated["proposedMetrics"]
    assert isinstance(repeated_assignments, list)
    assert isinstance(repeated_proposed, dict)
    assert repeated_assignments == assignments
    assert repeated_proposed == proposed


def test_validator_rejects_duplicate_and_unknown_assignments(planning_input):
    p = planning_input
    result = solve(p)
    assignments = result["assignments"]
    assert isinstance(assignments, list)
    option = assignments[0]
    assert isinstance(option, dict)
    with pytest.raises(AppError) as exc:
        validate(p, [option, option])
    assert exc.value.code == "PLAN_STALE"
    assert exc.value.status == 409
    with pytest.raises(AppError) as exc:
        validate(p, [{**option, "intakeId": "missing"}])
    assert exc.value.code == "PLAN_STALE"


def test_candidate_generation_enforces_tags_coordinates_and_resources(planning_input):
    p = copy.deepcopy(planning_input)
    candidates, _ = generate(p)
    assert candidates["demo-case-1"]
    assert candidates["demo-case-2"]
    assert {o["shelterId"] for o in candidates["demo-case-2"]} == {"demo:s1"}

    request(p, "demo-case-1")["needTags"] = ["OTHER_REVIEW"]
    candidates, reasons = generate(p)
    assert candidates["demo-case-1"] == []
    assert "NO_ELIGIBLE_SHELTER" in reasons["demo-case-1"]

    p = copy.deepcopy(planning_input)
    for volunteer in p.volunteers:
        volunteer["vehicleSeats"] = 1
    candidates, reasons = generate(p)
    assert candidates["demo-case-1"] == []
    assert "NO_VEHICLE_CAPACITY" in reasons["demo-case-1"]

    p = copy.deepcopy(planning_input)
    for shelter in p.catalog:
        shelter["coordinates"]["quality"] = "UNKNOWN"
    candidates, reasons = generate(p)
    assert candidates["demo-case-2"] == []
    assert "NO_COORDINATES" in reasons["demo-case-2"]

    p = copy.deepcopy(planning_input)
    for intake in p.intakes:
        intake["state"] = "PAUSED"
    candidates, reasons = generate(p)
    assert candidates["demo-case-1"] == []
    assert "NO_CONFIRMED_INTAKE" in reasons["demo-case-1"]


def test_candidate_generation_enforces_slots_daily_limits_and_weather(
    planning_input,
):
    p = copy.deepcopy(planning_input)
    for slot in p.slots:
        slot["state"] = "WITHDRAWN"
    candidates, reasons = generate(p)
    assert candidates["demo-case-1"] == []
    assert "NO_AVAILABLE_SLOT" in reasons["demo-case-1"]

    p = copy.deepcopy(planning_input)
    for volunteer in p.volunteers:
        volunteer["maxSlotsPerDay"] = 1
    for slot in list(p.slots):
        p.slots.append(
            {
                **slot,
                "slotId": slot["slotId"] + "#existing",
                "state": "RESERVED",
            }
        )
    candidates, reasons = generate(p)
    assert candidates["demo-case-1"] == []
    assert "NO_AVAILABLE_SLOT" in reasons["demo-case-1"]

    p = copy.deepcopy(planning_input)
    candidates, _ = generate(p)
    assert all(not o["weatherUnknown"] for o in candidates["demo-case-1"])
    assert all(o["coldLoad"] is not None for o in candidates["demo-case-1"])
    p.forecast["retrievedAt"] = iso(p.asOf - timedelta(hours=13))
    candidates, _ = generate(p)
    assert all(o["weatherUnknown"] for o in candidates["demo-case-1"])
    assert all(o["coldLoad"] is None for o in candidates["demo-case-1"])

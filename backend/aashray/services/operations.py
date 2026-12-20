"""Demo workspace orchestration. All writes use one conditional transaction."""

import hashlib
import json
from datetime import timedelta
from ..config import WORKSPACE as W, MAX_ITEMS
from ..domain.clock import now, iso, parse
from ..domain.models import uid, record, revise
from ..domain.validators import fields, integer, tags, coord, grid, instant, boolean
from ..domain.transitions import can_transition, TRANSITIONS, TERMINAL
from ..auth import role
from ..errors import require, AppError
from ..optimizer.types import PlanningInput
from ..optimizer.search import solve
from ..optimizer.validate import validate


class Operations:
    def __init__(self, repo, snapshots, clock=now):
        self.repo = repo
        self.snap = snapshots
        self.clock = clock

    def get(self, key):
        return self.repo.get(W, key)

    def need(self, key):
        x = self.get(key)
        require(x is not None, "NOT_FOUND", "Record not found", 404)
        return x

    def list(self, prefix):
        return self.repo.query_prefix(W, prefix)

    def meta(self):
        return self.need("META")

    def source(self, kind):
        p = self.snap.read_pointer(kind)
        return p, self.snap.read_snapshot(p)

    def owner(self, p, s):
        return p.has("COORDINATOR") or (
            p.has("OPERATOR")
            and s in (self.get("OPERATOR#" + p.sub) or {}).get("shelterIds", [])
        )

    def version(self, b, x):
        require(
            type(b.get("expectedVersion")) is int
            and b["expectedVersion"] == (x["version"] if x else 0),
            "CONFLICT",
            "Version changed; refresh",
            409,
        )

    def change(self, key, old, new):
        return (W, key, old, new)

    def mutate(self, p, key, action, b, fn):
        require(
            isinstance(key, str) and 8 <= len(key) <= 100,
            "VALIDATION",
            "Idempotency-Key required",
        )
        digest = hashlib.sha256(
            json.dumps([action, b], sort_keys=True).encode()
        ).hexdigest()
        ik = "IDEMP#" + p.sub + "#" + key

        def replay(old):
            require(
                old["digest"] == digest,
                "IDEMPOTENCY_MISMATCH",
                "Key reused with different request",
                409,
            )
            return old["result"]

        old = self.get(ik)
        if old:
            return replay(old)
        meta = self.meta()
        result, ops, increment = fn(meta)
        t = iso(self.clock())
        audit = record(
            eventId=uid(),
            at=t,
            actorSub=p.sub,
            action=action,
            entityId=str(
                result.get("missionId")
                or result.get("requestId")
                or result.get("planId")
                or result.get("shelterId")
                or ""
            ),
            entityType=action.split("/")[0],
        )
        idem = record(
            digest=digest,
            result=result,
            expiresAt=int(self.clock().timestamp()) + 86400,
        )
        ops += [
            self.change(ik, None, idem),
            self.change("AUDIT#" + t + "#" + audit["eventId"], None, audit),
        ]
        ops += [
            self.change(
                "META",
                meta,
                (
                    {**meta, "epoch": meta["epoch"] + 1, "updatedAt": t}
                    if increment
                    else None
                ),
            )
        ]
        try:
            self.repo.transact(ops)
        except Exception:
            old = self.get(ik)
            if old:
                return replay(old)
            raise
        return result

    def scoped(self, p, prefix):
        items = self.list(prefix)
        if p.has("COORDINATOR"):
            return items
        if prefix == "INTAKE#" and p.has("OPERATOR"):
            return [x for x in items if self.owner(p, x["shelterId"])]
        if prefix == "MISSION#":
            return [
                x
                for x in items
                if (p.has("VOLUNTEER") and x["volunteerId"] == p.sub)
                or (p.has("OPERATOR") and self.owner(p, x["shelterId"]))
            ]
        if prefix == "SLOT#" and p.has("VOLUNTEER"):
            return [x for x in items if x["volunteerId"] == p.sub]
        raise AppError("FORBIDDEN", "Role not permitted", 403)

    def planning_input(self, ids=None):
        m = self.meta()
        cp, c = self.source("CATALOG")
        wp, w = self.source("WEATHER")
        rows = self.list("CASE#")
        requests = [
            r
            for r in rows
            if r["state"] == "VERIFIED" and (ids is None or r["requestId"] in ids)
        ]
        require(
            ids is None or len(requests) == len(ids),
            "VALIDATION",
            "Selected requests must be verified",
        )
        require(
            len(requests) <= 12, "INPUT_LIMIT", "Select at most 12 verified requests"
        )
        p = PlanningInput(
            requests,
            self.list("INTAKE#"),
            c["items"],
            self.list("VOL#"),
            self.list("SLOT#"),
            self.list("MISSION#"),
            w,
            self.clock(),
        )
        require(
            self.meta()["epoch"] == m["epoch"]
            and self.snap.read_pointer("CATALOG") == cp
            and self.snap.read_pointer("WEATHER") == wp,
            "SNAPSHOT_CHANGED",
            "Inputs changed; retry",
            409,
        )
        return m, cp, wp, p

    def dispatch(self, p, method, path, b, query, key):
        parts = path.strip("/").split("/")
        entity = parts[0]
        eid = parts[1] if len(parts) > 1 else None
        action = parts[2] if len(parts) > 2 else None
        if method == "GET":
            if entity == "me":
                return {
                    "sub": p.sub,
                    "roles": sorted(p.roles),
                    "shelterIds": (self.get("OPERATOR#" + p.sub) or {}).get(
                        "shelterIds", []
                    ),
                }
            if entity == "dashboard":
                role(p, "COORDINATOR")
                return {
                    "epoch": self.meta()["epoch"],
                    "requests": self.list("CASE#"),
                    "intakes": self.list("INTAKE#"),
                    "volunteers": self.list("VOL#"),
                    "slots": self.list("SLOT#"),
                    "missions": self.list("MISSION#"),
                }
            if entity == "plans":
                role(p, "COORDINATOR")
                require(eid is not None, "VALIDATION", "Plan id required")
                assert eid is not None
                x = self.need("PLAN#" + eid)
                return {
                    **x,
                    "stale": x["epoch"] != self.meta()["epoch"]
                    or parse(x["validUntil"]) < self.clock(),
                }
            prefix = {
                "requests": "CASE#",
                "intakes": "INTAKE#",
                "volunteers": "VOL#",
                "slots": "SLOT#",
                "missions": "MISSION#",
                "audit": "AUDIT#",
            }.get(entity)
            require(prefix is not None, "NOT_FOUND", "Unknown endpoint", 404)
            items = self.scoped(p, prefix)
            return {
                "items": (
                    items[-MAX_ITEMS:] if prefix == "AUDIT#" else items[:MAX_ITEMS]
                ),
                "nextCursor": None,
            }

        def work(meta):
            t = self.clock()
            ops = []

            def save(k, old, new):
                ops.append(self.change(k, old, new))
                return new

            if entity == "requests":
                role(p, "COORDINATOR")
                if not eid:
                    fields(
                        b,
                        "partySize location needTags urgency consent",
                        ["partySize", "location", "needTags", "urgency", "consent"],
                    )
                    require(
                        b["urgency"] in ["HIGH", "NORMAL", "LOW"],
                        "VALIDATION",
                        "Invalid urgency",
                    )
                    x = record(
                        requestId=uid(),
                        partySize=integer(b["partySize"], 1, 12),
                        location=coord(b["location"]),
                        needTags=tags(b["needTags"]),
                        urgency=b["urgency"],
                        consent=boolean(b["consent"]),
                        state="REPORTED",
                        createdBy=p.sub,
                    )
                    save("CASE#" + x["requestId"], None, x)
                else:
                    k = "CASE#" + eid
                    old = self.need(k)
                    self.version(b, old)
                    if action == "verify":
                        fields(
                            b,
                            "expectedVersion confirmedUrgency consentConfirmed",
                            ["expectedVersion", "confirmedUrgency", "consentConfirmed"],
                        )
                        require(
                            old["state"] == "REPORTED"
                            and b["consentConfirmed"] is True
                            and b["confirmedUrgency"] in ["HIGH", "NORMAL", "LOW"],
                            "INVALID_STATE",
                            "Consent and verified priority required",
                            409,
                        )
                        x = revise(
                            old,
                            state="VERIFIED",
                            consent=True,
                            urgency=b["confirmedUrgency"],
                            verifiedBy=p.sub,
                            verifiedAt=iso(t),
                        )
                    else:
                        fields(
                            b,
                            "expectedVersion reasonCode",
                            ["expectedVersion", "reasonCode"],
                        )
                        require(
                            action == "close"
                            and old["state"] in ["REPORTED", "VERIFIED"]
                            and b["reasonCode"]
                            in [
                                "DUPLICATE",
                                "WITHDRAWN",
                                "REFERRED_EMERGENCY",
                                "OTHER",
                            ],
                            "INVALID_STATE",
                            "Cannot close active request",
                            409,
                        )
                        x = revise(old, state="CLOSED", reasonCode=b["reasonCode"])
                    save(k, old, x)
            elif entity == "intakes":
                require(eid is not None, "VALIDATION", "Shelter id required")
                assert eid is not None
                require(
                    self.owner(p, eid), "FORBIDDEN", "Shelter ownership required", 403
                )
                k = "INTAKE#" + eid
                old = self.get(k)
                self.version(b, old)
                if action == "state":
                    fields(
                        b,
                        "expectedVersion action reasonCode",
                        ["expectedVersion", "action"],
                    )
                    require(
                        old is not None and b["action"] in ["PAUSE", "RESUME", "CLOSE"],
                        "VALIDATION",
                        "Invalid intake action",
                    )
                    assert old is not None
                    state = {"PAUSE": "PAUSED", "RESUME": "OPEN", "CLOSE": "CLOSED"}[
                        b["action"]
                    ]
                    require(
                        old["state"] != "CLOSED"
                        and (state != "OPEN" or parse(old["endsAt"]) > t),
                        "INVALID_STATE",
                        "Window closed or expired",
                        409,
                    )
                    state = "PAUSED" if state == "CLOSED" and old["held"] else state
                    x = revise(old, state=state)
                    if state != "OPEN":
                        self.flag(ops, lambda m: m["shelterId"] == eid, "INTAKE_PAUSED")
                else:
                    fields(
                        b,
                        "expectedVersion startsAt endsAt quota eligibleNeedTags allowsGeneral confirmation",
                        [
                            "expectedVersion",
                            "startsAt",
                            "endsAt",
                            "quota",
                            "eligibleNeedTags",
                            "allowsGeneral",
                            "confirmation",
                        ],
                    )
                    require(
                        b["confirmation"] is True,
                        "VALIDATION",
                        "Operator confirmation required",
                    )
                    start, end = instant(b["startsAt"]), instant(b["endsAt"])
                    require(
                        end > max(start, t) and end - start <= timedelta(days=2),
                        "VALIDATION",
                        "Invalid intake window",
                    )
                    quota = integer(b["quota"], 0, 500)
                    _, cat = self.source("CATALOG")
                    shelter = next(
                        (s for s in cat["items"] if s["shelterId"] == eid), None
                    )
                    require(
                        shelter and shelter.get("status") == "ACTIVE",
                        "VALIDATION",
                        "Reviewed active shelter required",
                    )
                    assert shelter is not None
                    require(
                        shelter.get("capacity") is None or quota <= shelter["capacity"],
                        "VALIDATION",
                        "Quota exceeds published capacity",
                    )
                    require(
                        not old
                        or old["held"] == 0
                        or (
                            iso(start) == old["startsAt"]
                            and iso(end) == old["endsAt"]
                            and tags(b["eligibleNeedTags"]) == old["eligibleNeedTags"]
                            and b["allowsGeneral"] == old["allowsGeneral"]
                        ),
                        "CONFLICT",
                        "Active holds prevent changing eligibility/window",
                        409,
                    )
                    fresh = not old or old["state"] == "CLOSED"
                    held = 0 if fresh else old["held"]
                    arrived = 0 if fresh else old["arrived"]
                    require(
                        quota >= held + arrived,
                        "CONFLICT",
                        "Quota below commitments",
                        409,
                    )
                    values = dict(
                        intakeId=uid() if fresh else old["intakeId"],
                        shelterId=eid,
                        startsAt=iso(start),
                        endsAt=iso(end),
                        quota=quota,
                        held=held,
                        arrived=arrived,
                        state="OPEN" if fresh else old["state"],
                        eligibleNeedTags=tags(b["eligibleNeedTags"]),
                        allowsGeneral=boolean(b["allowsGeneral"]),
                        confirmedBy=p.sub,
                        confirmedAt=iso(t),
                    )
                    x = revise(old, **values) if old else record(**values)
                save(k, old, x)
            elif entity == "volunteers":
                require(eid is not None, "VALIDATION", "Volunteer id required")
                assert eid is not None
                require(
                    p.has("COORDINATOR") or (p.has("VOLUNTEER") and p.sub == eid),
                    "FORBIDDEN",
                    "Volunteer ownership required",
                    403,
                )
                k = "VOL#" + eid
                old = self.get(k)
                self.version(b, old)
                fields(
                    b,
                    "expectedVersion displayName base vehicleSeats trainingTags maxSlotsPerDay enabled",
                    ["expectedVersion", "base", "vehicleSeats", "maxSlotsPerDay"],
                )
                require(
                    p.has("COORDINATOR")
                    or (
                        old is not None
                        and not {"trainingTags", "enabled", "displayName"} & set(b)
                    ),
                    "FORBIDDEN",
                    "Coordinator-managed fields",
                    403,
                )
                name = b.get("displayName", (old or {}).get("displayName", "Volunteer"))
                require(
                    isinstance(name, str) and 1 <= len(name) <= 40,
                    "VALIDATION",
                    "Invalid display name",
                )
                values = dict(
                    volunteerId=eid,
                    displayName=name,
                    base=coord(b["base"]),
                    vehicleSeats=integer(b["vehicleSeats"], 1, 12),
                    maxSlotsPerDay=integer(b["maxSlotsPerDay"], 1, 8),
                    trainingTags=tags(
                        b.get("trainingTags", (old or {}).get("trainingTags", []))
                    ),
                    enabled=boolean(b.get("enabled", (old or {}).get("enabled", True))),
                )
                active = [
                    m
                    for m in self.list("MISSION#")
                    if m["volunteerId"] == eid and m["state"] not in TERMINAL
                ]
                require(
                    not active
                    or (
                        old
                        and all(
                            values[a] == old[a]
                            for a in [
                                "base",
                                "vehicleSeats",
                                "maxSlotsPerDay",
                                "trainingTags",
                            ]
                        )
                    ),
                    "CONFLICT",
                    "Active assignments prevent changing resources",
                    409,
                )
                x = revise(old, **values) if old else record(**values)
                save(k, old, x)
                if not x["enabled"]:
                    self.flag(
                        ops, lambda m: m["volunteerId"] == eid, "VOLUNTEER_DISABLED"
                    )
            elif entity == "slots":
                require(eid is not None, "VALIDATION", "Volunteer id required")
                assert eid is not None
                require(
                    p.has("COORDINATOR") or (p.has("VOLUNTEER") and p.sub == eid),
                    "FORBIDDEN",
                    "Volunteer ownership required",
                    403,
                )
                self.need("VOL#" + eid)
                fields(
                    b,
                    "startsAt expectedVersion availability",
                    ["startsAt", "expectedVersion", "availability"],
                )
                start = grid(b["startsAt"])
                available = boolean(b["availability"])
                sid = eid + "#" + iso(start)
                k = "SLOT#" + sid
                old = self.get(k)
                self.version(b, old)
                require(
                    not available or start > t, "VALIDATION", "Future slot required"
                )
                require(old or available, "NOT_FOUND", "Slot not found", 404)
                if old and old["state"] == "RESERVED":
                    require(not available, "CONFLICT", "Reserved slot", 409)
                    x = revise(old, withdrawRequested=True)
                    self.flag(ops, lambda m: m["slotId"] == sid, "VOLUNTEER_WITHDRAWAL")
                else:
                    require(
                        not old or old["state"] != "COMPLETED",
                        "CONFLICT",
                        "Completed slot",
                        409,
                    )
                    vals = dict(
                        slotId=sid,
                        volunteerId=eid,
                        startsAt=iso(start),
                        endsAt=iso(start + timedelta(minutes=90)),
                        state="AVAILABLE" if available else "WITHDRAWN",
                        withdrawRequested=False,
                    )
                    x = revise(old, **vals) if old else record(**vals)
                save(k, old, x)
            elif entity == "plans":
                role(p, "COORDINATOR")
                if not eid:
                    fields(b, "requestIds acknowledgeEstimateMode")
                    ids = b.get("requestIds")
                    require(
                        ids is None
                        or (
                            isinstance(ids, list)
                            and 1 <= len(ids) <= 12
                            and all(isinstance(a, str) for a in ids)
                            and len(set(ids)) == len(ids)
                        ),
                        "VALIDATION",
                        "Select up to 12 unique requests",
                    )
                    m, cp, wp, inp = self.planning_input(ids)
                    require(
                        meta["epoch"] == m["epoch"],
                        "SNAPSHOT_CHANGED",
                        "Retry preview",
                        409,
                    )
                    result = solve(inp)
                    x = record(
                        planId=uid(),
                        epoch=m["epoch"],
                        catalogVersion=cp["snapshotVersion"],
                        weatherVersion=wp["snapshotVersion"],
                        state="PREVIEW",
                        validUntil=iso(t + timedelta(minutes=5)),
                        expiresAt=int(t.timestamp()) + 86400,
                        createdBy=p.sub,
                        **result,
                    )
                    save("PLAN#" + x["planId"], None, x)
                    return x, ops, False
                fields(
                    b,
                    "expectedEpoch acknowledgedEstimates acknowledgedWeatherUnknown",
                    ["expectedEpoch", "acknowledgedEstimates"],
                )
                plan = self.need("PLAN#" + eid)
                require(
                    action == "approve"
                    and plan["state"] == "PREVIEW"
                    and parse(plan["validUntil"]) > t
                    and plan["epoch"] == meta["epoch"] == b["expectedEpoch"]
                    and b["acknowledgedEstimates"] is True
                    and (
                        not plan["weatherUnknown"]
                        or b.get("acknowledgedWeatherUnknown") is True
                    ),
                    "PLAN_STALE",
                    "Stale preview or missing acknowledgement",
                    409,
                )
                require(plan["assignments"], "VALIDATION", "No assignments to approve")
                m, cp, wp, inp = self.planning_input(
                    [o["requestId"] for o in plan["assignments"]]
                )
                require(
                    m["epoch"] == meta["epoch"]
                    and cp["snapshotVersion"] == plan["catalogVersion"]
                    and wp["snapshotVersion"] == plan["weatherVersion"],
                    "PLAN_STALE",
                    "Source or workspace changed",
                    409,
                )
                # Recheck feasibility against fresh time; weather/wait cost can change, resource identity must not.
                from ..optimizer.candidates import generate

                fresh, _ = generate(inp)
                actual = []
                for o in plan["assignments"]:
                    match = next(
                        (
                            a
                            for a in fresh[o["requestId"]]
                            if a["slotId"] == o["slotId"]
                            and a["intakeId"] == o["intakeId"]
                        ),
                        None,
                    )
                    require(
                        match is not None,
                        "PLAN_STALE",
                        "Assignment no longer feasible",
                        409,
                    )
                    actual.append(match)
                validate(inp, actual)
                ops.extend(
                    [("SOURCE", "CATALOG", cp, None), ("SOURCE", "WEATHER", wp, None)]
                )
                intake_updates = {}
                missions = []
                for o in actual:
                    r = self.need("CASE#" + o["requestId"])
                    s = self.need("SLOT#" + o["slotId"])
                    k = "INTAKE#" + o["shelterId"]
                    i = intake_updates.get(k) or (self.need(k), 0)
                    intake_updates[k] = (i[0], i[1] + o["partySize"])
                    mid = uid()
                    mission = record(
                        **o,
                        missionId=mid,
                        planId=eid,
                        state="HELD",
                        attentionReason=None,
                    )
                    save("MISSION#" + mid, None, mission)
                    save(
                        "CASE#" + o["requestId"],
                        r,
                        revise(r, state="ASSIGNED", missionId=mid),
                    )
                    save(
                        "SLOT#" + o["slotId"],
                        s,
                        revise(s, state="RESERVED", missionId=mid),
                    )
                    missions.append(mid)
                for k, (i, delta) in intake_updates.items():
                    save(k, i, revise(i, held=i["held"] + delta))
                x = revise(plan, state="COMMITTED", missionIds=missions)
                save("PLAN#" + eid, plan, x)
            elif entity == "missions":
                require(eid is not None, "VALIDATION", "Mission id required")
                assert eid is not None
                fields(
                    b,
                    "expectedVersion action reasonCode consentConfirmed safeStopConfirmed",
                    ["expectedVersion", "action"],
                )
                k = "MISSION#" + eid
                old = self.need(k)
                self.version(b, old)
                a = b["action"]
                c = p.has("COORDINATOR")
                v = p.has("VOLUNTEER") and p.sub == old["volunteerId"]
                op = p.has("OPERATOR") and self.owner(p, old["shelterId"])
                require(
                    (a in ["ACCEPT", "DEPART", "PICKUP"] and v)
                    or (a == "ARRIVE" and (c or op))
                    or (a in ["CANCEL", "CLEAR_ATTENTION"] and c)
                    or (a == "ESCALATE" and (c or v or op)),
                    "FORBIDDEN",
                    "Action not permitted",
                    403,
                )
                require(
                    can_transition(old["state"], a),
                    "INVALID_STATE",
                    "Invalid mission transition",
                    409,
                )
                r = self.need("CASE#" + old["requestId"])
                s = self.need("SLOT#" + old["slotId"])
                i = self.need("INTAKE#" + old["shelterId"])
                vol = self.need("VOL#" + old["volunteerId"])
                valid = (
                    i["state"] == "OPEN"
                    and i["intakeId"] == old["intakeId"]
                    and parse(i["endsAt"]) > t
                    and s["state"] == "RESERVED"
                    and not s.get("withdrawRequested")
                    and vol["enabled"]
                )
                if a in ["DEPART", "PICKUP", "CLEAR_ATTENTION"]:
                    require(
                        valid
                        and (a == "CLEAR_ATTENTION" or not old.get("attentionReason")),
                        "DISRUPTION",
                        "Resolve resource disruption first",
                        409,
                    )
                if a == "PICKUP":
                    require(
                        b.get("consentConfirmed") is True and r["consent"],
                        "VALIDATION",
                        "Confirm consent",
                    )
                    save("CASE#" + r["requestId"], r, revise(r, state="IN_TRANSIT"))
                if a == "ARRIVE":
                    require(
                        b.get("consentConfirmed") is True,
                        "VALIDATION",
                        "Acknowledge arrival",
                    )
                    save("CASE#" + r["requestId"], r, revise(r, state="RESOLVED"))
                    save(
                        "INTAKE#" + i["shelterId"],
                        i,
                        revise(
                            i,
                            held=i["held"] - old["partySize"],
                            arrived=i["arrived"] + old["partySize"],
                        ),
                    )
                    save("SLOT#" + s["slotId"], s, revise(s, state="COMPLETED"))
                if a == "CANCEL":
                    require(
                        old["state"] == "HELD" or b.get("safeStopConfirmed") is True,
                        "VALIDATION",
                        "Confirm safe stop",
                    )
                    rr = revise(r, state="VERIFIED")
                    rr.pop("missionId", None)
                    save("CASE#" + r["requestId"], r, rr)
                    save(
                        "INTAKE#" + i["shelterId"],
                        i,
                        revise(i, held=i["held"] - old["partySize"]),
                    )
                    ss = revise(
                        s,
                        state=(
                            "WITHDRAWN"
                            if s.get("withdrawRequested")
                            else (
                                "AVAILABLE" if parse(s["startsAt"]) > t else "COMPLETED"
                            )
                        ),
                    )
                    ss.pop("missionId", None)
                    save("SLOT#" + s["slotId"], s, ss)
                x = revise(
                    old,
                    state=(
                        "CANCELLED"
                        if a == "CANCEL"
                        else TRANSITIONS[a][1] if a in TRANSITIONS else old["state"]
                    ),
                    attentionReason=(
                        "HUMAN_REVIEW"
                        if a == "ESCALATE"
                        else (
                            None
                            if a == "CLEAR_ATTENTION"
                            else old.get("attentionReason")
                        )
                    ),
                )
                save(k, old, x)
            else:
                raise AppError("NOT_FOUND", "Unknown endpoint", 404)
            return x, ops, True

        return self.mutate(p, key, method + "/" + path, b, work)

    def flag(self, ops, predicate, reason):
        for m in self.list("MISSION#"):
            if m["state"] not in TERMINAL and predicate(m):
                ops.append(
                    self.change(
                        "MISSION#" + m["missionId"],
                        m,
                        revise(
                            m, attentionReason=reason, attentionAt=iso(self.clock())
                        ),
                    )
                )

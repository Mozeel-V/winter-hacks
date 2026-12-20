from uuid import uuid4
from .clock import now, iso


def uid():
    return uuid4().hex


def record(**kw):
    return {"version": 1, "dataMode": "DEMO", "createdAt": iso(now()), **kw}


def revise(item, **kw):
    return {**item, **kw, "version": item["version"] + 1, "updatedAt": iso(now())}


def remaining_quota(i):
    return i["quota"] - i["held"] - i["arrived"]

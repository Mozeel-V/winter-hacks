import json
import logging
from .auth import authenticate
from .errors import AppError, require
from .http import parse_body
from .domain.clock import iso, now
from .domain.models import uid
from .repositories.dynamo import DynamoRepository
from .repositories.snapshots import SnapshotRepository
from .services.operations import Operations
from .services.catalog import public_catalog

LOG = logging.getLogger(__name__)
service = None
PUBLIC = {"/health", "/catalog/shelters", "/weather", "/showcase"}


def handle(event, ops, principal=None):
    ctx = event.get("requestContext", {})
    rid = ctx.get("requestId") or uid()
    meta = {"requestId": rid, "dataMode": "DEMO", "serverTime": iso(now())}
    method = ctx.get("http", {}).get("method", "GET")
    raw = event.get("rawPath", "")
    path = raw[3:] if raw.startswith("/v1/") else raw
    q = event.get("queryStringParameters") or {}
    headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}

    def reply(status, data):
        return {
            "statusCode": status,
            "headers": {
                "Content-Type": "application/json",
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
            },
            "body": json.dumps({**data, "meta": meta}, allow_nan=False),
        }

    try:
        if method == "GET" and (
            path in PUBLIC or path.startswith("/catalog/shelters/")
        ):
            if path == "/health":
                data = {"status": "ok", "service": "WarmNet", "mode": "DEMO"}
            elif path == "/showcase":
                data = {
                    "message": "Sign in to run synthetic planning scenarios. No real dispatch."
                }
            elif path == "/weather":
                p, data = ops.source("WEATHER")
                data = {**data, "snapshotVersion": p["snapshotVersion"]}
            else:
                p, c = ops.source("CATALOG")
                data = public_catalog(c)
                data["snapshotVersion"] = p["snapshotVersion"]
                if path != "/catalog/shelters":
                    data = next(
                        (
                            s
                            for s in data["items"]
                            if s["shelterId"] == path.split("/")[-1]
                        ),
                        None,
                    )
                    require(data is not None, "NOT_FOUND", "Shelter not found", 404)
                else:
                    if q.get("q"):
                        data["items"] = [
                            s
                            for s in data["items"]
                            if q["q"].lower()
                            in (s["name"] + " " + s["shelterId"]).lower()
                        ]
                    if q.get("district"):
                        data["items"] = [
                            s
                            for s in data["items"]
                            if s.get("district") == q["district"]
                        ]
                    limit = max(1, min(500, int(q.get("limit", 50))))
                    start = max(0, int(q.get("cursor", 0)))
                    items = data["items"]
                    data["items"] = items[start : start + limit]
                    data["nextCursor"] = (
                        str(start + limit) if start + limit < len(items) else None
                    )
        else:
            p = principal or authenticate(event)
            data = ops.dispatch(
                p,
                method,
                path,
                parse_body(event) if method != "GET" else {},
                q,
                headers.get("idempotency-key"),
            )
        return reply(200, {"data": data})
    except AppError as e:
        return reply(
            e.status, {"error": {"code": e.code, "message": str(e), "details": {}}}
        )
    except (ValueError, TypeError, KeyError, AttributeError):
        return reply(
            400,
            {
                "error": {
                    "code": "VALIDATION",
                    "message": "Invalid or incomplete input",
                    "details": {},
                }
            },
        )
    except Exception as e:
        LOG.error("Request failed %s %s", rid, type(e).__name__)
        return reply(
            503,
            {
                "error": {
                    "code": "UNAVAILABLE",
                    "message": "Service temporarily unavailable",
                    "details": {},
                }
            },
        )


def handler(event, context):
    global service
    if service is None:
        r = DynamoRepository()
        service = Operations(r, SnapshotRepository(r))
    return handle(event, service)

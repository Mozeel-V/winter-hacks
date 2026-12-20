from dataclasses import dataclass
import re
from .config import ISSUER, CLIENT_ID
from .errors import require


@dataclass(frozen=True)
class Principal:
    sub: str
    roles: frozenset

    def has(self, r):
        return r in self.roles


def authenticate(event):
    c = (
        event.get("requestContext", {})
        .get("authorizer", {})
        .get("jwt", {})
        .get("claims", {})
    )
    require(
        c.get("sub")
        and c.get("token_use") == "access"
        and c.get("iss") == ISSUER
        and c.get("client_id") == CLIENT_ID,
        "UNAUTHENTICATED",
        "Access token required",
        401,
    )
    raw = c.get("cognito:groups", [])
    groups = raw if isinstance(raw, list) else re.findall(r"[A-Z_]+", raw)
    return Principal(
        c["sub"], frozenset(groups) & {"COORDINATOR", "VOLUNTEER", "OPERATOR"}
    )


def role(p, *allowed):
    require(any(p.has(x) for x in allowed), "FORBIDDEN", "Role not permitted", 403)

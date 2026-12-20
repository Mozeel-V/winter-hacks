from .candidates import generate
from .greedy import Resources
from ..errors import require


def validate(p, options):
    candidates, _ = generate(p)
    resources = Resources(p)
    seen = set()
    for o in options:
        rid = o["requestId"]
        require(
            rid not in seen and o in candidates.get(rid, []) and resources.fits(o),
            "PLAN_STALE",
            "Assignment no longer feasible",
            409,
        )
        seen.add(rid)
        resources.add(o)

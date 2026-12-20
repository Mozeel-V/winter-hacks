import time
from .greedy import Resources, greedy, ordered
from .metrics import score, evaluate
from .candidates import generate


def solve(p, budget=1.0, cap=30):
    candidates, reasons = generate(p)
    baseline = greedy(p, candidates)
    best = baseline[:]
    best_score = score(best)
    start = time.monotonic()
    nodes = 0
    timed = False
    truncated = any(len(v) > cap for v in candidates.values())
    res = Resources(p)
    chosen = []
    rows = sorted(
        ordered(p),
        key=lambda r: (
            {"HIGH": 0, "NORMAL": 1, "LOW": 2}[r["urgency"]],
            len(candidates[r["requestId"]]),
            r["requestId"],
        ),
    )

    def dfs(k):
        nonlocal best, best_score, nodes, timed
        nodes += 1
        if time.monotonic() - start > budget:
            timed = True
            return
        s = score(chosen)
        upper = list(s[:3])
        tiers = {"HIGH": 0, "NORMAL": 1, "LOW": 2}
        for r in rows[k:]:
            upper[tiers[r["urgency"]]] += r["partySize"]
        if tuple(upper) < best_score[:3]:
            return
        if k == len(rows):
            if s > best_score:
                best = chosen[:]
                best_score = s
            return
        for o in candidates[rows[k]["requestId"]][:cap]:
            if timed:
                break
            if res.fits(o):
                res.add(o)
                chosen.append(o)
                dfs(k + 1)
                chosen.pop()
                res.remove(o)
        if not timed:
            dfs(k + 1)

    dfs(0)
    done = {o["requestId"] for o in best}
    return dict(
        assignments=best,
        baselineAssignments=baseline,
        unassigned=[
            {
                "requestId": r["requestId"],
                "partySize": r["partySize"],
                "reasonCodes": (
                    ["RESOURCE_COMPETITION"]
                    if candidates[r["requestId"]]
                    else reasons[r["requestId"]]
                ),
            }
            for r in rows
            if r["requestId"] not in done
        ],
        baselineMetrics=evaluate(baseline),
        proposedMetrics=evaluate(best),
        solverStatus="TIME_LIMIT" if timed else "EXHAUSTED_RETAINED_SET",
        candidateTruncated=truncated,
        nodesVisited=nodes,
        elapsedMs=round((time.monotonic() - start) * 1000),
        weatherUnknown=any(o["weatherUnknown"] for o in best),
    )

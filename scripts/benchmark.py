import json
from warmnet.repositories.memory import MemoryRepository
from warmnet.repositories.snapshots import MemorySnapshots
from warmnet.services.demo import seed
from warmnet.services.operations import Operations
from warmnet.optimizer.search import solve

r = MemoryRepository()
s = MemorySnapshots(r)
seed(r, s)
p = Operations(r, s).planning_input()[3]
res = solve(p)
print(
    json.dumps(
        {"scenario": "synthetic constrained two-group counterexample", **res}, indent=2
    )
)

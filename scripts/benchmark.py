import json
import _common  # noqa: F401
from aashray.repositories.memory import MemoryRepository
from aashray.repositories.snapshots import MemorySnapshots
from aashray.services.demo import seed
from aashray.services.operations import Operations
from aashray.optimizer.search import solve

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

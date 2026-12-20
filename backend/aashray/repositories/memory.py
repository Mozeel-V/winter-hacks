from copy import deepcopy
from threading import RLock
from ..errors import AppError


class MemoryRepository:
    def __init__(self):
        self.items = {}
        self.lock = RLock()

    def get(self, pk, sk, consistent=True):
        with self.lock:
            return deepcopy(self.items.get((pk, sk)))

    def query_prefix(self, pk, prefix="", consistent=True):
        with self.lock:
            return [
                deepcopy(v)
                for (p, k), v in sorted(self.items.items())
                if p == pk and k.startswith(prefix)
            ]

    def transact(self, operations, client_token=None):
        with self.lock:
            for pk, sk, old, new in operations:
                if self.items.get((pk, sk)) != old:
                    raise AppError("CONFLICT", "Record changed; refresh", 409)
            for pk, sk, old, new in operations:
                if new is not None:
                    self.items[pk, sk] = deepcopy({**new, "PK": pk, "SK": sk})

    def put(self, pk, sk, item):
        self.items[pk, sk] = deepcopy({**item, "PK": pk, "SK": sk})

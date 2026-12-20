from .dusib import parse, URL
from .fetch import fetch
from ..repositories.dynamo import DynamoRepository
from ..repositories.snapshots import SnapshotRepository


def handler(event, context):
    repo = SnapshotRepository(DynamoRepository())
    data = parse(fetch(URL))
    old = repo.read_pointer("CATALOG")
    if old:
        before = repo.read_snapshot(old)
        if before.get("sourceKind") == "OFFICIAL_REPORT" and len(
            data["items"]
        ) < 0.7 * len(before["items"]):
            raise ValueError("Unexpected report row loss")
        # Keep validated, address-matched overlays and explicitly synthetic pilot shelters.
        from .enrichment import merge

        overlay = {
            s["shelterId"]: {**s, "reviewed": True}
            for s in before["items"]
            if s.get("coordinates", {}).get("quality") in {"REVIEWED", "APPROXIMATE"}
            and s.get("sourceKind") == "OFFICIAL_REPORT"
        }
        merge(data, overlay)
        data["items"] += [
            s for s in before["items"] if s.get("sourceKind") == "SYNTHETIC"
        ]
    return repo.publish("CATALOG", data)

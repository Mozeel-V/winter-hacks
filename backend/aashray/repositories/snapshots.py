import hashlib
import json
import boto3
from ..config import BUCKET
from ..errors import require
from ..domain.clock import iso, now


class SnapshotRepository:
    def __init__(self, repo, bucket=BUCKET):
        self.repo = repo
        self.bucket = bucket
        self.s3 = boto3.client("s3")

    def read_pointer(self, source):
        return self.repo.get("SOURCE", source)

    def read_snapshot(self, pointer):
        require(pointer is not None, "SOURCE_UNAVAILABLE", "Source not published", 503)
        blob = self.s3.get_object(Bucket=self.bucket, Key=pointer["s3Key"])[
            "Body"
        ].read(10_000_001)
        require(
            len(blob) <= 10_000_000
            and hashlib.sha256(blob).hexdigest() == pointer["sha256"],
            "SOURCE_UNAVAILABLE",
            "Snapshot integrity failure",
            503,
        )
        return json.loads(blob)

    def publish(self, source, payload, provenance=None):
        blob = json.dumps(
            payload, sort_keys=True, separators=(",", ":"), allow_nan=False
        ).encode()
        digest = hashlib.sha256(blob).hexdigest()
        key = f"normalized/{source.lower()}/{digest}.json"
        old = self.read_pointer(source)
        retrieved = payload.get("retrievedAt", iso(now()))
        require(
            not old or retrieved >= old["retrievedAt"],
            "STALE_SOURCE",
            "Older snapshot",
            409,
        )
        self.s3.put_object(
            Bucket=self.bucket, Key=key, Body=blob, ContentType="application/json"
        )
        pointer = {
            "snapshotVersion": digest,
            "s3Key": key,
            "sha256": digest,
            "retrievedAt": retrieved,
            "sourceKind": payload.get("sourceKind", "UNKNOWN"),
            "schemaVersion": 1,
        }
        self.repo.transact([("SOURCE", source, old, pointer)])
        return pointer


class MemorySnapshots:
    def __init__(self, repo):
        self.repo = repo
        self.payloads = {}

    def publish(self, source, payload, provenance=None):
        v = hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()
        self.payloads[v] = payload
        p = {
            "snapshotVersion": v,
            "retrievedAt": payload.get("retrievedAt", iso(now())),
            "sourceKind": payload.get("sourceKind"),
        }
        self.repo.put("SOURCE", source, p)
        return p

    def read_pointer(self, source):
        return self.repo.get("SOURCE", source)

    def read_snapshot(self, pointer):
        require(pointer is not None, "SOURCE_UNAVAILABLE", "Source not published", 503)
        return self.payloads[pointer["snapshotVersion"]]

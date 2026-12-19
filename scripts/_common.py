import sys
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))


def outputs(path=None):
    return json.loads(Path(path or ROOT / "outputs.json").read_text())["WarmNetStack"]


def write(path, data):
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n")


def cloud(o):
    import boto3

    boto3.setup_default_session(region_name=o["Region"])
    from warmnet.repositories.dynamo import DynamoRepository
    from warmnet.repositories.snapshots import SnapshotRepository

    r = DynamoRepository(o["OpsTable"])
    return r, SnapshotRepository(r, o["SnapshotBucket"])

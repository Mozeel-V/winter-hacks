from .weather import download
from ..repositories.dynamo import DynamoRepository
from ..repositories.snapshots import SnapshotRepository


def handler(event, context):
    return SnapshotRepository(DynamoRepository()).publish("WEATHER", download())

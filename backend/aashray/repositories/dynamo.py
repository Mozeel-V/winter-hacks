from decimal import Decimal
import boto3
from boto3.dynamodb.types import TypeSerializer, TypeDeserializer
from botocore.exceptions import ClientError
from ..errors import AppError
from ..config import TABLE

S = TypeSerializer()
D = TypeDeserializer()


def dec(v) -> object:
    if isinstance(v, float):
        return Decimal(str(v))
    if isinstance(v, dict):
        return {k: dec(x) for k, x in v.items()}
    if isinstance(v, list):
        return [dec(x) for x in v]
    return v


def plain(v) -> object:
    if isinstance(v, Decimal):
        return int(v) if v == int(v) else float(v)
    if isinstance(v, dict):
        return {k: plain(x) for k, x in v.items()}
    if isinstance(v, list):
        return [plain(x) for x in v]
    return v


def encode(item):
    return {k: S.serialize(dec(v)) for k, v in item.items()}


class DynamoRepository:
    def __init__(self, table=TABLE):
        self.table = table
        self.client = boto3.client("dynamodb")
        self.resource = boto3.resource("dynamodb").Table(table)

    def get(self, pk, sk, consistent=True):
        return plain(
            self.resource.get_item(
                Key={"PK": pk, "SK": sk}, ConsistentRead=consistent
            ).get("Item")
        )

    def query_prefix(self, pk, prefix="", consistent=True):
        from boto3.dynamodb.conditions import Key

        expr = Key("PK").eq(pk)
        expr = expr & Key("SK").begins_with(prefix) if prefix else expr
        args = dict(KeyConditionExpression=expr, ConsistentRead=consistent)
        out = []
        while True:
            page = self.resource.query(**args)
            out += page["Items"]
            key = page.get("LastEvaluatedKey")
            if not key:
                return plain(out)
            args["ExclusiveStartKey"] = key

    def transact(self, operations, client_token=None):
        tx = []
        for pk, sk, old, new in operations:
            key = {"PK": pk, "SK": sk}
            args: dict[str, object] = {"TableName": self.table}
            if old is None:
                args["ConditionExpression"] = "attribute_not_exists(PK)"
            else:
                # Every mutable operational item has version; meta/source have epoch/snapshotVersion.
                field = (
                    "epoch"
                    if sk == "META"
                    else (
                        "snapshotVersion"
                        if pk == "SOURCE"
                        else "version" if "version" in old else None
                    )
                )
                if field is None:
                    raise ValueError("Missing concurrency field")
                args.update(
                    ConditionExpression="#v = :v",
                    ExpressionAttributeNames={"#v": field},
                    ExpressionAttributeValues={":v": S.serialize(dec(old[field]))},
                )
            if new is None:
                tx.append({"ConditionCheck": {**args, "Key": encode(key)}})
            else:
                tx.append({"Put": {**args, "Item": encode({**new, **key})}})
        if len(tx) > 100 or len({(p, k) for p, k, _, _ in operations}) != len(tx):
            raise AppError("TRANSACTION_LIMIT", "Too many or duplicate changes", 409)
        try:
            self.client.transact_write_items(
                TransactItems=tx,
                **({"ClientRequestToken": client_token} if client_token else {}),
            )
        except ClientError as e:
            if e.response["Error"]["Code"] in {
                "TransactionCanceledException",
                "ConditionalCheckFailedException",
                "TransactionConflictException",
            }:
                raise AppError("CONFLICT", "Concurrent change; reload", 409) from e
            raise

    def put(self, pk, sk, item):
        self.resource.put_item(Item=dec({**item, "PK": pk, "SK": sk}))

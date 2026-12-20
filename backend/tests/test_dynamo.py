from decimal import Decimal

import pytest
from botocore.exceptions import ClientError

from aashray.errors import AppError
from aashray.repositories.dynamo import DynamoRepository, dec, plain


class FakeClient:
    def __init__(self, error=None):
        self.calls = []
        self.error = error

    def transact_write_items(self, **kwargs):
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error
        return {}


def repository(client):
    repo = object.__new__(DynamoRepository)
    repo.table = "OpsTable"
    repo.client = client
    repo.resource = None
    return repo


def test_dec_and_plain_are_recursive():
    value = dec({"a": 1.25, "b": [2.5, {"c": 3}]})
    assert isinstance(value, dict)
    assert value["a"] == Decimal("1.25")
    assert value["b"][0] == Decimal("2.5")
    assert value["b"][1]["c"] == 3
    restored = plain({"a": Decimal("2"), "b": [Decimal("2.5")]})
    assert restored == {"a": 2, "b": [2.5]}
    assert isinstance(restored, dict)
    assert isinstance(restored["a"], int)
    assert isinstance(restored["b"][0], float)


def test_transact_builds_conditional_puts_and_checks():
    client = FakeClient()
    repo = repository(client)
    repo.transact(
        [
            ("WS#demo", "CASE#new", None, {"version": 1}),
            ("WS#demo", "CASE#old", {"version": 1}, {"version": 2}),
            ("WS#demo", "META", {"epoch": 3}, None),
            (
                "SOURCE",
                "CATALOG",
                {"snapshotVersion": "v1"},
                {"snapshotVersion": "v2"},
            ),
        ],
        client_token="token-1",
    )
    call = client.calls[0]
    assert call["ClientRequestToken"] == "token-1"
    items = call["TransactItems"]
    assert len(items) == 4
    assert items[0]["Put"]["ConditionExpression"] == "attribute_not_exists(PK)"
    assert {"PK", "SK"} <= set(items[0]["Put"]["Item"])
    assert items[1]["Put"]["ConditionExpression"] == "#v = :v"
    assert items[1]["Put"]["ExpressionAttributeNames"] == {"#v": "version"}
    assert ":v" in items[1]["Put"]["ExpressionAttributeValues"]
    assert items[2]["ConditionCheck"]["ExpressionAttributeNames"] == {"#v": "epoch"}
    assert items[3]["Put"]["ExpressionAttributeNames"] == {"#v": "snapshotVersion"}


def test_transact_omits_empty_client_token():
    client = FakeClient()
    repo = repository(client)
    repo.transact([("WS#demo", "CASE#new", None, {"version": 1})])
    assert "ClientRequestToken" not in client.calls[0]


def test_transact_rejects_missing_concurrency_field():
    repo = repository(FakeClient())
    with pytest.raises(ValueError, match="Missing concurrency field"):
        repo.transact([("WS#demo", "CASE#old", {"foo": 1}, {"version": 2})])


def test_transact_rejects_duplicate_items():
    repo = repository(FakeClient())
    with pytest.raises(AppError) as exc:
        repo.transact(
            [
                ("WS#demo", "CASE#1", None, {"version": 1}),
                ("WS#demo", "CASE#1", None, {"version": 1}),
            ]
        )
    assert exc.value.code == "TRANSACTION_LIMIT"
    assert exc.value.status == 409


@pytest.mark.parametrize(
    "code,expected",
    [
        ("TransactionCanceledException", "CONFLICT"),
        ("ConditionalCheckFailedException", "CONFLICT"),
        ("TransactionConflictException", "CONFLICT"),
    ],
)
def test_transact_maps_conditional_failures(code, expected):
    error = ClientError(
        {"Error": {"Code": code, "Message": "conflict"}}, "TransactWriteItems"
    )
    repo = repository(FakeClient(error=error))
    with pytest.raises(AppError) as exc:
        repo.transact([("WS#demo", "CASE#new", None, {"version": 1})])
    assert exc.value.code == expected
    assert exc.value.status == 409


def test_transact_reraises_other_client_errors():
    error = ClientError(
        {"Error": {"Code": "ValidationException", "Message": "bad input"}},
        "TransactWriteItems",
    )
    repo = repository(FakeClient(error=error))
    with pytest.raises(ClientError):
        repo.transact([("WS#demo", "CASE#new", None, {"version": 1})])

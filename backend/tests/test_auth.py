import pytest

import aashray.auth as auth
from aashray.errors import AppError


def claims(**overrides):
    value = {
        "sub": "user-1",
        "token_use": "access",
        "iss": auth.ISSUER,
        "client_id": auth.CLIENT_ID,
        "cognito:groups": ["COORDINATOR", "VOLUNTEER", "UNKNOWN"],
    }
    value.update(overrides)
    return {"requestContext": {"authorizer": {"jwt": {"claims": value}}}}


def test_authenticate_access_token_and_role_filtering(monkeypatch):
    monkeypatch.setattr(auth, "ISSUER", "https://issuer.example")
    monkeypatch.setattr(auth, "CLIENT_ID", "client-1")
    p = auth.authenticate(claims())
    assert p.sub == "user-1"
    assert p.roles == frozenset({"COORDINATOR", "VOLUNTEER"})
    assert p.has("COORDINATOR")
    assert not p.has("OPERATOR")


def test_authenticate_parses_string_group_claim(monkeypatch):
    monkeypatch.setattr(auth, "ISSUER", "https://issuer.example")
    monkeypatch.setattr(auth, "CLIENT_ID", "client-1")
    p = auth.authenticate(claims(**{"cognito:groups": "OPERATOR,VOLUNTEER"}))
    assert p.roles == frozenset({"OPERATOR", "VOLUNTEER"})


@pytest.mark.parametrize(
    "overrides",
    [
        {"sub": None},
        {"token_use": "id"},
        {"iss": "https://wrong.example"},
        {"client_id": "wrong-client"},
    ],
)
def test_authenticate_rejects_invalid_claims(monkeypatch, overrides):
    monkeypatch.setattr(auth, "ISSUER", "https://issuer.example")
    monkeypatch.setattr(auth, "CLIENT_ID", "client-1")
    with pytest.raises(AppError) as exc:
        auth.authenticate(claims(**overrides))
    assert exc.value.code == "UNAUTHENTICATED"
    assert exc.value.status == 401


def test_role_guard_allows_listed_role_only():
    p = auth.Principal("user-1", frozenset({"VOLUNTEER"}))
    auth.role(p, "VOLUNTEER", "COORDINATOR")
    with pytest.raises(AppError) as exc:
        auth.role(p, "COORDINATOR")
    assert exc.value.code == "FORBIDDEN"
    assert exc.value.status == 403

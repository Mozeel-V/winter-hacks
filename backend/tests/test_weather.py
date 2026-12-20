from datetime import datetime, timezone

import pytest

from aashray.errors import AppError
from aashray.ingestion.weather import FIELDS, POINTS, parse as parse_weather
from aashray.services.weather import cold_factor


def raw_weather(timezone_name="Asia/Kolkata"):
    times = ["2026-12-19T18:30", "2026-12-19T19:30"]
    return {
        "timezone": timezone_name,
        "hourly_units": {
            "temperature_2m": "°C",
            "apparent_temperature": "°C",
            "wind_speed_10m": "km/h",
        },
        "hourly": {
            "time": times,
            **{k: [8, 9] for k in FIELDS},
        },
    }


def test_parse_weather_normalizes_ist_to_utc():
    raw = raw_weather()
    data = parse_weather(raw, ("Delhi", 28.63, 77.22))
    assert data["id"] == "Delhi"
    assert data["lat"] == 28.63
    assert data["hours"][0]["validAt"] == "2026-12-19T13:00:00Z"
    assert data["hours"][1]["validAt"] == "2026-12-19T14:00:00Z"
    assert data["hours"][0]["temperatureC"] == 8


def test_parse_weather_allows_null_values():
    raw = raw_weather()
    raw["hourly"]["temperature_2m"] = [None, 9]
    data = parse_weather(raw, ("Delhi", 28.63, 77.22))
    assert data["hours"][0]["temperatureC"] is None
    assert data["hours"][1]["temperatureC"] == 9


@pytest.mark.parametrize(
    "mutate",
    [
        lambda raw: raw.update(timezone="UTC"),
        lambda raw: raw["hourly"]["temperature_2m"].pop(),
        lambda raw: raw["hourly_units"].update(temperature_2m="K"),
        lambda raw: raw["hourly"]["temperature_2m"].__setitem__(0, "8"),
        lambda raw: raw["hourly"]["temperature_2m"].__setitem__(0, float("nan")),
        lambda raw: raw["hourly"]["temperature_2m"].__setitem__(0, float("inf")),
        lambda raw: raw["hourly"]["time"].__setitem__(0, "2026-12-19T18:30:00Z"),
    ],
)
def test_parse_weather_rejects_invalid_payloads(mutate):
    raw = raw_weather()
    mutate(raw)
    with pytest.raises(AppError) as exc:
        parse_weather(raw, ("Delhi", 28.63, 77.22))
    assert exc.value.code == "SCHEMA_DRIFT"


def forecast():
    return {
        "locations": [
            {
                "id": "near",
                "lat": 28.63,
                "lon": 77.22,
                "hours": [
                    {"validAt": "2026-12-19T12:00:00Z", "apparentC": 4},
                    {"validAt": "2026-12-19T13:00:00Z", "apparentC": None},
                    {"validAt": "2026-12-19T14:00:00Z", "apparentC": 15},
                ],
            },
            {
                "id": "far",
                "lat": 28.9,
                "lon": 77.5,
                "hours": [
                    {"validAt": "2026-12-19T12:00:00Z", "apparentC": 20},
                ],
            },
        ]
    }


def test_cold_factor_uses_nearest_location_and_hour():
    at = datetime(2026, 12, 19, 12, 10, tzinfo=timezone.utc)
    assert cold_factor(forecast(), {"lat": 28.63, "lon": 77.22}, at) == 8
    warm = datetime(2026, 12, 19, 14, 0, tzinfo=timezone.utc)
    assert cold_factor(forecast(), {"lat": 28.63, "lon": 77.22}, warm) == 0


def test_cold_factor_unknown_when_stale_or_missing():
    location = {"lat": 28.63, "lon": 77.22}
    missing = datetime(2026, 12, 19, 13, 0, tzinfo=timezone.utc)
    assert cold_factor(forecast(), location, missing) is None
    far = datetime(2026, 12, 19, 20, 0, tzinfo=timezone.utc)
    assert cold_factor(forecast(), location, far) is None
    assert cold_factor({}, location, accepted_time()) is None


def accepted_time():
    return datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)


def test_weather_points_cover_major_delhi_areas():
    assert len(POINTS) == 9
    assert len({point[0] for point in POINTS}) == 9
    for name, lat, lon in POINTS:
        assert name
        assert 28.2 <= lat <= 29.1
        assert 76.7 <= lon <= 77.7

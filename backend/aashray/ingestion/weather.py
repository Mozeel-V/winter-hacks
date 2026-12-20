from urllib.parse import urlencode
from datetime import datetime
from math import isfinite
from typing import TypedDict
from ..domain.clock import IST, iso, now
from ..errors import require
from .fetch import fetch
import json

FIELDS = {
    "temperature_2m": "temperatureC",
    "apparent_temperature": "apparentC",
    "wind_speed_10m": "windKph",
    "relative_humidity_2m": "humidityPct",
    "precipitation_probability": "precipProbability",
    "weather_code": "weatherCode",
}
POINTS = [
    ("Delhi central", 28.63, 77.22),
    ("Delhi north", 28.72, 77.19),
    ("Delhi south", 28.53, 77.22),
]


class WeatherLocation(TypedDict):
    id: str
    lat: float
    lon: float
    hours: list[dict[str, str | int | float | None]]


def parse(raw, point) -> WeatherLocation:
    require(
        raw.get("timezone") == "Asia/Kolkata",
        "SCHEMA_DRIFT",
        "Unexpected weather timezone",
    )
    h = raw["hourly"]
    times = h["time"]
    require(
        times and all(len(h[k]) == len(times) for k in FIELDS),
        "SCHEMA_DRIFT",
        "Weather arrays mismatch",
    )
    units = raw.get("hourly_units", {})
    require(
        units.get("temperature_2m") == "°C"
        and units.get("apparent_temperature") == "°C"
        and units.get("wind_speed_10m") == "km/h",
        "SCHEMA_DRIFT",
        "Unexpected weather units",
    )
    out = []
    for i, t in enumerate(times):
        dt = datetime.fromisoformat(t)
        require(dt.tzinfo is None, "SCHEMA_DRIFT", "Expected local timestamps")
        row: dict[str, str | int | float | None] = {
            "validAt": iso(dt.replace(tzinfo=IST))
        }
        for k, v in FIELDS.items():
            x = h[k][i]
            require(
                x is None or (type(x) in (int, float) and isfinite(x)),
                "SCHEMA_DRIFT",
                "Invalid weather value",
            )
            row[v] = x
        out.append(row)
    return {
        "id": point[0],
        "lat": point[1],
        "lon": point[2],
        "hours": out,
    }


def download():
    locs = []
    for p in POINTS:
        url = "https://api.open-meteo.com/v1/forecast?" + urlencode(
            dict(
                latitude=p[1],
                longitude=p[2],
                hourly=",".join(FIELDS),
                timezone="Asia/Kolkata",
                forecast_days=2,
            )
        )
        locs.append(parse(json.loads(fetch(url)), p))
    return dict(
        sourceKind="FORECAST",
        source="Open-Meteo",
        retrievedAt=iso(now()),
        timezone="Asia/Kolkata",
        locations=locs,
    )

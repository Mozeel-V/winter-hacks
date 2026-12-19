from ..domain.clock import parse
from ..optimizer.travel import distance


def cold_factor(forecast, location, at):
    locs = forecast.get("locations", [])
    if not locs:
        return None
    loc = min(locs, key=lambda x: distance(location, x))
    hours = loc.get("hours", [])
    if not hours:
        return None
    h = min(hours, key=lambda x: abs((parse(x["validAt"]) - at).total_seconds()))
    if (
        abs((parse(h["validAt"]) - at).total_seconds()) > 3600
        or h.get("apparentC") is None
    ):
        return None
    return max(0, 12 - h["apparentC"])

from math import radians, sin, cos, asin, sqrt, ceil


def distance(a, b):
    p, q = radians(a["lat"]), radians(b["lat"])
    dl = radians(b["lon"] - a["lon"])
    h = sin((q - p) / 2) ** 2 + cos(p) * cos(q) * sin(dl / 2) ** 2
    return round(6371000 * 2 * asin(min(1, sqrt(h)) * 1.0) * 1.3)


class HaversineProvider:
    def estimate(self, a, b):
        d = distance(a, b)
        return d, ceil(d / 1000 / 22 * 60)

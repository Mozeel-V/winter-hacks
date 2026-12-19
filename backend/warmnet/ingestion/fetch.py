from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.parse import urlparse
from ..errors import require

HOSTS = {"www.delhishelterboard.in", "delhishelterboard.in", "api.open-meteo.com"}


def check(url):
    p = urlparse(url)
    require(
        p.scheme == "https"
        and p.hostname in HOSTS
        and not p.username
        and not p.password,
        "INVALID_SOURCE",
        "Source not allowlisted",
    )


class Redirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch(url, limit=5_000_000):
    check(url)
    with build_opener(Redirect()).open(
        Request(
            url,
            headers={
                "User-Agent": "WarmNet educational prototype (manual data import)"
            },
        ),
        timeout=15,
    ) as r:
        data = r.read(limit + 1)
        require(len(data) <= limit, "SOURCE_TOO_LARGE", "Source exceeds limit")
        return data

from datetime import datetime, timezone
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")


def now():
    return datetime.now(timezone.utc)


def parse(v):
    d = datetime.fromisoformat(v.replace("Z", "+00:00"))
    if d.tzinfo is None:
        raise ValueError("Timezone required")
    return d.astimezone(timezone.utc)


def iso(d):
    return (
        d.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    )


def day(v):
    return parse(v).astimezone(IST).date().isoformat()

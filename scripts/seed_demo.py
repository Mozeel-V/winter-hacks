import argparse
from _common import outputs, cloud
from aashray.services.demo import seed

p = argparse.ArgumentParser()
p.add_argument("--volunteer-sub", default="demo-vol-a")
p.add_argument("--operator-sub")
p.add_argument("--second-volunteer-sub", default="demo-vol-b")
p.add_argument("--confirm-demo", action="store_true")
a = p.parse_args()
if not a.confirm_demo:
    p.error("Confirm DEMO-only seeding with --confirm-demo")
r, s = cloud(outputs())
old = s.read_pointer("CATALOG")
cat = s.read_snapshot(old) if old else None
w = s.read_pointer("WEATHER")
items = seed(
    r,
    s,
    volunteer_id=a.volunteer_sub,
    operator_id=a.operator_sub,
    keep_catalog=cat,
    second_volunteer_id=a.second_volunteer_sub,
)
print(
    "Created",
    len(items),
    "synthetic operational records. Invoke weather Lambda after seeding for real weather. Existing workspace reset intentionally unsupported.",
)

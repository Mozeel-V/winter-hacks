# WarmNet + WinterShift

AWS Winter Hacks prototype. WarmNet combines the public shelter catalogue and
weather with a private, synthetic operations workspace for coordinating
confirmed intake quotas and volunteer shifts. It performs constrained
group-to-shelter-and-volunteer assignment, compares against greedy dispatch and
supports human-approved transactional mission workflows.

**DEMO ONLY.** No real beneficiary reporting, emergency dispatch, confirmed
real-world bed availability or medical recommendations. Do not use this
prototype to make real relief decisions.

## Repository

- `frontend/` React/Vite/TypeScript, Cognito OAuth code + PKCE, TanStack Query,
  MapLibre (optional Amazon Location basemap).
- `backend/` Python 3.12 Lambda handlers, domain and planning services, bounded
  search, memory/DynamoDB repositories, source parsers, tests.
- `infra/` TypeScript AWS CDK stack for private S3/CloudFront, Cognito, HTTP
  API, Lambda, DynamoDB, EventBridge (disabled initially).
- `scripts/` local demo, data ingestion, AWS seeding, user management,
  packaging, publishing, benchmarking and smoke test utilities.
- `docs/` original plans, implementation decisions and sources.

## Quick local demo (no AWS account needed)

From the extracted repository root, with Python 3.12, Node 20/22 and npm
installed:

```bash
python -m venv .venv
source .venv/bin/activate  # Windows PowerShell: .venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements-dev.txt
python -m pytest backend/tests -q # set PYTHONPATH=backend first, or use make test
python scripts/benchmark.py
python scripts/local_demo.py
```

The final command binds the API to **127.0.0.1:8000 only**, uses a fresh
in-memory workspace and creates `frontend/public/runtime-config.json` with a
local-only session. Do not deploy that server or its runtime config. In a
separate shell:

```bash
cd frontend
npm install
npm run dev -- --host localhost --port 5173
```

Visit <http://localhost:5173/#/dashboard>. Open Planner, optimise both verified
groups, acknowledge the estimates and approve. Pause an assigned shelter or
withdraw a reserved shift, review the flagged mission, cancel safely before
pickup and replan if other resources are available. Local coordinator also has
volunteer/operator roles for its own seeded volunteer and shelters. Restart the
local API to reset the synthetic scenario. Seeded shifts are relative to server
time; restart if they expire.

## Deploy to AWS (Bash, AWS CLI v2, Python 3.12, Node 20/22)

Read `docs/steps.md` and **`docs/decisions.md`** first. The implementation
runbook here supersedes mismatched illustrative commands in the original plans.
No account was provisioned and nothing has been deployed by the code
generator.

1. Create/activate an AWS account, enable MFA and configure an authorised
   deployment identity (IAM Identity Center preferred). Set cost alerts. Run
   `aws sts get-caller-identity` and set `AWS_REGION=ap-south-1`,
   `AWS_DEFAULT_REGION=ap-south-1`; use a different approved supported region
   if needed.
1. Install Python deps and npm dependencies; generate and commit
   package-lock files after review. Do not commit runtime config, credentials
   or raw private data.

```bash
python -m pip install -r backend/requirements-dev.txt
(cd frontend && npm install)
(cd infra && npm install)
export PYTHONPATH=backend
python -m pytest backend/tests -q
bash scripts/build_backend.sh
(cd infra && npm run build && npm test && npm run synth)
```

1. Review the synthesized resources, IAM permissions and costs before
   deploying. CDK bootstrapping/deploy requires permissions to create
   infrastructure. The following creates billable AWS resources:

```bash
export AWS_REGION=ap-south-1 AWS_DEFAULT_REGION=ap-south-1
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
(cd infra && npx cdk bootstrap "aws://$ACCOUNT/$AWS_REGION")
(cd infra && npx cdk diff)
(cd infra && npm run deploy)
```

`outputs.json` is generated in the repository root. Wait for deployment to
succeed; do not assume a URL exists until the actual stack reports it.

1. Optional official catalogue: review DUSIB data reuse terms/permission
   first; manually download once using the supplied parser, inspect the data and
   publish if permitted. If the website HTML differs, use `--html` on a locally
   acquired private report and update the parser/test. No contacts are
   intentionally exported.

```bash
python scripts/fetch_dusib.py --confirm-permission
python scripts/publish_snapshot.py CATALOG data/private/catalog.json --confirm
```

Optional `python scripts/enrich_catalog.py --confirm-cost --count 5` calls
Amazon Location Places with `IntendedUse=Storage`. Review candidates, manually
prepare a separate overlay of shelter IDs, exact addresses, reviewed
coordinates, status and purpose before `publish_snapshot.py --overlay`. Never
mark a real shelter accessible or active merely because a geocode matched. The
default demo uses synthetic pilot shelters, not real operational claims.

1. Create three approved Cognito users with team-controlled email addresses.
   Temporary passwords are delivered via Cognito email; complete first
   sign-in/password change. Record the volunteer and operator **sub** values
   printed by the script (not passwords). Use actual returned IDs in the seed
   command. For a second authenticated volunteer, create a second user in
   `VOLUNTEER` using the AWS console and pass `--second-volunteer-sub`.

```bash
bash scripts/create_demo_users.sh
python scripts/seed_demo.py --confirm-demo \
  --volunteer-sub 'ACTUAL_VOLUNTEER_SUB' \
  --operator-sub 'ACTUAL_OPERATOR_SUB'
```

Without a second user, the other synthetic volunteer can be assigned or
cancelled by the coordinator but cannot authenticate to accept/pick up
missions. Existing workspace resets intentionally require a new isolated stack
or reviewed administrative cleanup. Seeding generates two synthetic pilot
shelters and a synthetic forecast. If official catalogue already published, it
is retained alongside clearly labelled pilot points.

1. Optional real weather: review Open-Meteo terms and invoke the weather
   ingestion function; inspect response for `FunctionError`, and verify
   `/weather` shows `FORECAST`. Both scheduled jobs are disabled by default.
   Only enable after permission and cost review.

```bash
WEATHER=$(python -c 'import json;print(json.load(open("outputs.json"))["WarmNetStack"]["WeatherFunction"])')
aws lambda invoke --function-name "$WEATHER" --region "$AWS_REGION" /tmp/warmnet-weather-response.json
cat /tmp/warmnet-weather-response.json
```

1. Optional Amazon Location maps: create an expiring browser API key in the
   AWS Location Service console, restrict it to map style/tile/glyph/sprite
   read actions and the CloudFront site origin (and local dev only if needed).
   Never use long-lived IAM access keys in frontend config. See the
   [AWS Location API key documentation][location-api-keys]. If maps cannot be
   enabled, the labelled coordinate schematic and accessible list still
   function. Use a map key with proper cost and referer limits.

```bash
# Replace only with the scoped browser key; do not commit it.
export WARMNET_MAP_STYLE_URL='https://maps.geo.ap-south-1.amazonaws.com/v2/styles/Standard/descriptor?key=YOUR_RESTRICTED_BROWSER_KEY'
bash scripts/deploy_frontend.sh
unset WARMNET_MAP_STYLE_URL
python scripts/smoke.py
```

1. Open `SiteUrl` from `outputs.json`. Test signed-out catalogue/weather,
   Cognito sign-in and role ownership. Run the scenario using separate browser
   profiles; check CloudWatch logs and DynamoDB records. Do not claim cloud
   tests passed until you run them. If needed, set `WARMNET_ACCESS_TOKEN`
   temporarily (access token, not ID token) to run authenticated smoke checks,
   then unset. Never log or publish tokens. The local server is not packaged
   into Lambda.

2. Record the three-minute demonstration and disclose AI-assisted
   implementation. Cite data, dependencies and metrics accurately. Keep
   resources accessible only as long as needed, then revoke demo accounts/map
   key and review resource retention and charges. CDK retains buckets, table
   and user pool by design; `cdk destroy` alone does not remove them.

## Validation performed in generation environment

Python unit/in-memory integration tests passed (see `docs/validation.md`). The
actual synthetic greedy/optimised benchmark plans 2 versus 4 persons. No AWS
credentials, AWS CLI or npm registry installation available here; frontend
build, CDK synth, live parsing and cloud deployment have **not** been verified.
See implementation deviations in `docs/decisions.md`. Treat this as an
implementation starter, not a production-ready rescue system.

[location-api-keys]: https://docs.aws.amazon.com/location/latest/developerguide/using-apikeys.html

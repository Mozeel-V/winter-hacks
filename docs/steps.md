# WarmNet + WinterShift — Build, deployment and submission runbook

**Date:** 19 December 2026 · Winter Hacks 2026  
**Read first:** `plan.md`, then `low_level_plan.md`. This file is an ordered runbook for a human or coding agent. Commands are intended for Bash on Linux/macOS or WSL2 on Windows. Examples are not yet executed in your account. Replace placeholders with actual outputs; never paste credentials into chat, source code or a public repository.

## 0. Mission and sprint constraints

Build a new, functional, AWS-hosted winter relief operations application before the submission cutoff. Official window: Dec 17, 8 AM IST to Sunday Dec 20, midnight IST; verify the form's exact deadline at https://www.wemakedevs.org/aws/winter#schedule. Rules at https://www.wemakedevs.org/aws/winter/rules. Planning and existing libraries allowed; old projects not allowed. Record AI coding tools and licences. Submit public repo, short write-up, and public/unlisted YouTube demo under 3 minutes. Each teammate must register/check in individually and complete student verification. Builder Center verification is separate from AWS billing account.

**Sprint plan (relative to start; adjust to remaining time):**

| Elapsed time | Gate | Outcome |
|---|---|---|
| 0–1.5h | A | Account/service checks, permitted data probe, fresh repo, fixtures |
| 1.5–4h | B | Python domain, parser, weather, AWS infrastructure scaffold and first deploy |
| 4–8h | C | Optimiser, greedy, state transitions, transaction tests, source ingest on AWS |
| 8–14h | D | Frontend core flows, authentication, map/list, planning and missions |
| 14–18h | E | Cloud integration, dynamic replanning, visual polish, benchmark |
| 18–21h | F | Smoke tests, documentation, demo recording and submission |
| Remaining | Buffer | Fix P0 only; avoid optional scope creep; submit early |

If solo, work in this order and reserve at least 2 hours for video/submission. If team, assign data/infra, backend/optimiser, frontend UX, and integration/QA respectively. Everyone uses the same contracts. Start AWS account activation immediately, even in parallel with data probe; it can be a blocking external dependency. Don't defer cloud deployment until the end.

## 1. Set up fresh repo and local tooling (human + agent)

Human: ensure competition registration and student verification, agree on team, choose GitHub repo owner. Create a new repo rather than reusing prior application code. Use legitimate commits during event. Do not manufacture development history. Decide whether to publish repo now or before submission.

Install Python 3.12, Node LTS (22 or supported later LTS), npm, Git, curl, jq, AWS CLI v2 (https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html), and optionally WSL2. Docker not required for selected pure-Python packaging. Check:

```bash
python3.12 --version
node --version
npm --version
git --version
aws --version
curl --version
jq --version
```

```bash
mkdir warmnet && cd warmnet
git init -b main
mkdir -p docs data/private data/fixtures scripts backend frontend infra .build
# Copy the three supplied Markdown files into docs/.
cat > .gitignore <<'GITIGNORE'
.env
.env.*
!.env.example
.venv/
__pycache__/
.pytest_cache/
node_modules/
dist/
.build/
cdk.out/
*.tsbuildinfo
data/private/
frontend/public/runtime-config.json
outputs.json
*.jwt
*.pem
*.key
GITIGNORE
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install beautifulsoup4 boto3 pytest
```

Commit plans and repo scaffolding. Add actual `requirements.txt`/dev files with tested versions, `package-lock.json` for npm packages, and code licence. Never commit raw source HTML or third-party data without appropriate rights. Add `docs/decisions.md` to record changes, timebox and limitations.

**Agent prompt to use with your coding tool:**

> Read docs/plan.md, docs/low_level_plan.md and docs/steps.md completely. Implement P0 in order, using the exact API/schema/state constraints and AWS architecture. First inspect the repo and existing files, then implement the next gate with tests. Do not fabricate external data, credentials, benchmarks or deployment status. Do not change the AWS account/billing plan, create paid resources, send notifications, or bypass source access restrictions without explicit human approval. Use original synthetic fixtures when external dependencies fail, label them in UI, keep all operational data DEMO. Commit actual work incrementally. Maintain docs/decisions.md and report commands/tests/errors. Prefer a working small vertical slice over adding P1 features. Never overwrite unrelated work. Stop adding features early enough to prepare the submission.

## 2. Data acquisition — DUSIB shelter report (start immediately)

### 2.1 Verify the public source and permission

- Official directory: https://delhishelterboard.in/main/?page_id=3346
- Current occupancy report: https://www.delhishelterboard.in/occupancy-report/
- Example detail linked from report: https://www.delhishelterboard.in/occupancy-report/ns-detail.php?nsid=1

The public report was inspected on Dec 19 and contains an update line, NS Code, Location, Capacity and seven day/night pairs. Example code `001` is a specialised shelter; not all facilities are suitable for general intake. The detail page includes status/purpose/type/district and a map section; exact coordinates or public JSON API are NOT established. Start with HTML; don't invent an endpoint. Inspect terms and robots policy, and use only permitted access. Public availability is not a redistribution licence; do not copy staff names/phone numbers, raw HTML or a bulk database into public repo. Keep raw data private. If permission cannot be established, use a small fictional catalogue and source link in demo, request permission for any future real-data pilot. Do not bypass a block or login.

For a permitted one-off public fetch, inspect robots first:

```bash
mkdir -p data/private
curl -L --fail --show-error --max-time 20 \
  'https://www.delhishelterboard.in/robots.txt' \
  -o data/private/dusib-robots.txt
cat data/private/dusib-robots.txt
```

If robots is missing or unclear, that is not blanket permission. Review the official site/terms and ask when required. Only proceed with permitted fetching. Set an identifying user agent; replace contact placeholder with an appropriate project contact if available.

```bash
export DUSIB_URL='https://www.delhishelterboard.in/occupancy-report/'
export SOURCE_USER_AGENT='WarmNetHackathonPrototype/0.1 (contact: YOUR_PROJECT_CONTACT)'
# Single controlled request, no aggressive polling. Stop on denial.
curl --fail --show-error --location --max-redirs 3 --proto '=https' \
  --connect-timeout 10 --max-time 30 --max-filesize 5242880 \
  --user-agent "$SOURCE_USER_AGENT" \
  --dump-header data/private/dusib.headers \
  "$DUSIB_URL" -o data/private/dusib.html
wc -c data/private/dusib.html
file data/private/dusib.html
```

Check the final URL/host and response content (must be expected public HTML, not a challenge page). Do not run infinite retry. A 403/429 or other denial is a stop/review condition. If curl is blocked, use a normal browser to inspect allowed public content; do not automate around the block. The `data/private` directory stays untracked.

### 2.2 Inspect actual HTML structure before writing parser

Run this structural diagnostic (prints header rows and row counts, not nested personal contact details). It is only an inspection script, not the final parser.

```bash
python - <<'PY'
from pathlib import Path
from bs4 import BeautifulSoup
s = BeautifulSoup(Path('data/private/dusib.html').read_bytes(), 'html.parser')
for i,t in enumerate(s.find_all('table')):
    rows = [r for r in t.find_all('tr') if r.find_parent('table') is t]
    heads = []
    for r in rows[:8]:
        cells = r.find_all(['th','td'], recursive=False)
        # Only emit headers containing identifying header terms, not actual data rows.
        labels = [' '.join(c.stripped_strings)[:80] for c in cells]
        if any('ns code' in x.lower() or 'capacity' == x.lower() for x in labels):
            heads.append([(x,c.get('rowspan'),c.get('colspan')) for x,c in zip(labels,cells)])
    if heads:
        print('table',i,'direct rows',len(rows),'headers',heads)
print('detail links',sum('ns-detail.php' in a.get('href','') for a in s.find_all('a')))
PY
```

Agent: implement `scripts/inspect_dusib.py`, `backend/warmnet/ingestion/dusib.py`, and parser tests from low-level spec. Read actual source in private workspace. Inspect the outer table and header colspan/rowspan, verify category/total row handling and nested contact cells. Do not use `pd.read_html` blindly because contact tables may inflate columns. Extract only approved shelter factual fields. Preserve `001` vs `1`, dates, missing occupancy, detail URL. Parse reported timestamp in IST. Don't assume `nsid` equals NS code. Build a synthetic HTML fixture with analogous structure and invented data for tests.

Create controlled script with contract:

```bash
# Implement this script first; this is its required command interface.
PYTHONPATH=backend python scripts/fetch_dusib.py \
  --input-html data/private/dusib.html \
  --out data/private/catalog-unreviewed.json \
  --diagnostics data/private/catalog-diagnostics.json
jq '{count:(.shelters|length),snapshotVersion,sourceUpdatedAt,retrievedAt}' \
  data/private/catalog-unreviewed.json
```

Check at least 5 different rows against source manually: code, capacity, dates, latest non-null night occupancy, unknown values, one specialised shelter. Report actual parsed count; don't hardcode previous counts. Validate schema and uniqueness. No public dump of whole database. If schema not usable, keep the small synthetic fixture and label source unavailable. Do not lose time on scraping.

### 2.3 Enrich a pilot set (8–15 shelters only)

Select candidates that cover multiple Delhi areas and have known general purpose or relevant needs; do not infer suitability from name. For permitted detail fetch, use actual href from parsed row, not sequential brute force. Inspect status and purpose labels. Example one page:

```bash
curl --fail --show-error --location --max-redirs 3 --proto '=https' \
  --max-time 20 --max-filesize 5242880 --user-agent "$SOURCE_USER_AGENT" \
  'https://www.delhishelterboard.in/occupancy-report/ns-detail.php?nsid=1' \
  -o data/private/dusib-detail-example.html
```

The sample may be specialised; use it to test exclusion, not as a general shelter. Inspect map embed only if allowed; no hidden/undocumented API probing. For public address coordinates, use Amazon Location Places after AWS setup (Step 3). If storage of results is needed, request `IntendedUse=Storage`, review applicable terms and pricing. Check actual AWS CLI shape before making calls:

```bash
aws geo-places geocode help
# After setting AWS_PROFILE/AWS_REGION and approval for bounded usage:
aws geo-places geocode --region "$AWS_REGION" \
  --query-text 'REPLACE_WITH_VERIFIED_PUBLIC_SHELTER_ADDRESS, Delhi, India' \
  --intended-use Storage --max-results 3 \
  > data/private/geocode-example.json
```

Review city/address match and coordinate accuracy in AWS map. AWS returns `[longitude, latitude]`; convert correctly. Confirm no private addresses. Keep only necessary approved coordinates with source and reviewed status. Do not assume the first result is exact. Set a hard application limit of at most 15 geocodes initially, never geocode full catalogue without budget/reuse approval. For other shelters, use unmapped list entries. Implement `scripts/enrich_catalog.py --catalog ... --reviewed ... --out ... --max-geocodes 15` with dry-run default; explicit human confirmation before paid calls. If unavailable, use synthetic shelters and synthetic coordinates; do not attach invented coordinates/accessibility to actual shelters.

Output `data/private/catalog-reviewed.json`. Document rights, attribution, timestamps, selection, and limitations in `docs/data_sources.md`. Keep a reviewed metadata overlay separate so future ingestion can merge it by stable shelter code and invalidate changed addresses. Source-derived historical capacity never sets confirmed quotas.

## 3. AWS account, identity and budget (human; parallel with Step 2)

1. Go to https://aws.amazon.com/free/ and create account or use an existing authorised AWS account. AWS Builder Center login alone does not create deployable resources. Verify email/phone and billing requirements through AWS; never give an agent root credentials or payment details. Account activation/Free Tier access may take time.
2. Choose free account plan if available and sufficient. Verify actual supported services (Lambda, HTTP API, DynamoDB, S3, CloudFront, Cognito, EventBridge, Location) and credits in AWS console. Paid plan may charge beyond credits; explicitly approve any upgrade, never assume free. Official account-plan guidance: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html.
3. Enable root MFA, use a separate IAM Identity Center/deployment identity or organisation-approved short-lived role. Give infrastructure deployment permissions needed for CDK/CloudFormation bootstrap and resources, scoped to sandbox account as feasible. The app gets narrower service roles. No root keys, no public S3, no credentials in git. If SSO unavailable use your authorised temporary-role workflow; don't create broad permanent access keys for convenience.
4. In Billing console create a cost budget with actual and forecast alerts (e.g. $5 and $10 according to agreed budget). Budget alerts are delayed notifications, not hard limits. Check credits, region pricing and service quotas. Avoid always-on resources. Disable optional costly operations and schedules initially.
5. Set region Mumbai `ap-south-1`; check Location V2 Maps/Places/Routes with console API Playground and account-specific access, also Cognito and CloudFront. If account has restrictions use an approved account/region or list fallback. Do not silently switch to non-AWS hosting.

Configure CLI (SSO example; fill in actual organisation values when prompted):

```bash
aws configure sso --profile warmnet
aws sso login --profile warmnet
export AWS_PROFILE=warmnet
export AWS_REGION=ap-south-1
export AWS_DEFAULT_REGION="$AWS_REGION"
aws sts get-caller-identity
export AWS_ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
aws configure list
```

Verify account and identity before each deploy. Do not commit account-specific outputs or share screenshots with secrets. Use `aws sso login` again when session expires. If provisioning fails, inspect CloudFormation events and IAM errors; don't grant blanket administrator access to application roles. Create a help ticket/request event credits if necessary via official page. If cloud access cannot be resolved, the competition allows certain AWS OSS tools, but that is a degraded fallback relative to this user's AWS-hosted goal; disclose it honestly.

## 4. Weather feed (agent)

Docs https://open-meteo.com/en/docs and https://open-meteo.com/en/terms. Verify non-commercial use is permitted for this prototype; attribute provider in UI. It is external input only, not hosting. Probe once from local machine, then fetch from scheduled Lambda.

```bash
curl --fail --show-error --max-time 20 --get \
  'https://api.open-meteo.com/v1/forecast' \
  --data-urlencode 'latitude=28.6139' \
  --data-urlencode 'longitude=77.2090' \
  --data-urlencode 'hourly=temperature_2m,apparent_temperature,wind_speed_10m,relative_humidity_2m,precipitation_probability,weather_code' \
  --data-urlencode 'timezone=Asia/Kolkata' \
  --data-urlencode 'forecast_days=2' \
  -o data/private/weather.json
jq '{timezone,hourly_units,hours:(.hourly.time|length),firstTime:.hourly.time[0]}' data/private/weather.json
```

Implement `WeatherParser`, normalise UTC with `zoneinfo`, unit checks and null handling, tests. Store forecast timestamps separately from fetch time. Source fallback is labelled synthetic or stale. Don't call provider on every dashboard load. If API/terms block, use original synthetic weather fixture. Add clear `Weather data by Open-Meteo` link when using it; do not call forecasts official IMD warnings.

## 5. Scaffold code and infrastructure (agent)

Create CDK app and frontend scaffolds in the empty directories. For CDK, use local CLI version consistent with `aws-cdk-lib`, lock versions. Example:

```bash
# From repo root; only initialise if infra/ is empty.
cd infra
npx --yes aws-cdk init app --language typescript
cd ..
# Only initialise if frontend/ is empty.
npm create vite@latest frontend -- --template react-ts
cd frontend
npm install
npm install react-router-dom @tanstack/react-query zod maplibre-gl \
  @aws/amazon-location-utilities-auth-helper recharts lucide-react \
  oidc-client-ts react-oidc-context
npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom
# Pick a current compatible Tailwind/Vite setup from official docs; pin via lockfile.
npm install tailwindcss @tailwindcss/vite
cd ..
```

Tailwind config: for v4 Vite plugin, add `tailwindcss()` to Vite plugins and `@import "tailwindcss";` in CSS; if using a different version follow that version's official docs. Do not install redundant UI libraries. Implement repo structure from low-level spec. For Python, pin `boto3` and compatible `botocore`/BeautifulSoup4 with tested versions, no native solver dependencies. Test packaging on Python 3.12. Build script creates `.build/backend` cleanly, only from known files:

```bash
# scripts/build_backend.sh intended content (agent creates and tests it).
#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
mkdir -p .build/backend
# Remove only this generated output after checking fixed path, not source files.
rm -rf .build/backend
mkdir -p .build/backend
python3.12 -m pip install -r backend/requirements.txt --target .build/backend
cp -R backend/warmnet .build/backend/
```

Create minimal handlers first: health, fixture catalogue/weather, auth claim extraction, error serializer, ingest handler placeholders returning clear `NOT_IMPLEMENTED` diagnostics (no fake success). Set up domain models and basic Dynamo/S3 repos; create original fixtures. Build CDK stack as specified; first synth and deploy as soon as health handler and construct wiring work. Add all explicit route definitions gradually; unknown/unimplemented private actions should error, not mutate.

```bash
chmod +x scripts/build_backend.sh
./scripts/build_backend.sh
cd infra
npm install
npx cdk bootstrap "aws://$AWS_ACCOUNT_ID/$AWS_REGION" --profile "$AWS_PROFILE"
npx cdk synth
npx cdk diff
# Human reviews resources, region, IAM, and estimated cost before approving deploy.
npx cdk deploy WarmNetStack --profile "$AWS_PROFILE" --outputs-file ../outputs.json
cd ..
jq '.WarmNetStack | keys' outputs.json
```

Avoid `--require-approval never` for initial deploy; review IAM diff. CDK stack should use outputs named exactly in low-level spec. If bootstrap is denied, ask account owner to perform authorised bootstrap, not bypass. If CloudFront takes time, continue local work; don't promise a deployment completion time. Check CloudFormation stack status. Set shell output helpers:

```bash
export API_URL="$(jq -r '.WarmNetStack.ApiUrl' outputs.json | sed 's:/$::')"
export SITE_URL="$(jq -r '.WarmNetStack.SiteUrl' outputs.json | sed 's:/$::')"
export TABLE_NAME="$(jq -r '.WarmNetStack.TableName' outputs.json)"
export SNAPSHOT_BUCKET="$(jq -r '.WarmNetStack.SnapshotBucketName' outputs.json)"
export SITE_BUCKET="$(jq -r '.WarmNetStack.SiteBucketName' outputs.json)"
export DIST_ID="$(jq -r '.WarmNetStack.DistributionId' outputs.json)"
export USER_POOL_ID="$(jq -r '.WarmNetStack.UserPoolId' outputs.json)"
export API_FUNCTION="$(jq -r '.WarmNetStack.ApiFunctionName' outputs.json)"
curl --fail --show-error "$API_URL/v1/health" | jq
```

Gate B: live AWS health endpoint, private S3, DynamoDB, Cognito and logs provisioned. No production data. If health fails, inspect `aws logs tail "/aws/lambda/$API_FUNCTION" --since 10m` and API Gateway deployment configuration.

## 6. Implement backend in vertical slices (agent)

Do the following in order, adding tests before expanding scope.

### 6.1 Source repositories and ingestion

- Write `SnapshotRepository` with immutable S3 object and validated pointer. Use SHA-256, schema version and conditional monotonic timestamp. Do not put raw contact data in normalised JSON. Source records never touch operational quota.
- Implement real `shelter_handler` and `weather_handler` using parsers from steps 2/4, timeouts and allowlisted URLs. Implement script `publish_snapshot.py` for allowed pre-reviewed catalogue or synthetic fixture. Schedule remains disabled until rights and operational checks.
- Expose `/v1/catalog/shelters`, `/v1/catalog/shelters/{id}`, `/v1/weather`. Handle missing pointers 503 or explicit synthetic fallback. Include provenance, freshness and unknown values. Verify publicly visible fields contain no contacts or ops data.
- Provide local CLI that uploads normalised JSON and publishes pointer using operator credentials; don't manually mutate table without repository logic. `publish_snapshot.py --source catalog --file ...` should validate and dry-run by default; `--apply` writes S3 + pointer. Example after script exists:

```bash
PYTHONPATH=backend python scripts/publish_snapshot.py \
  --source catalog --file data/private/catalog-reviewed.json --apply
# Fallback if rights or geocoding not established (use this instead of the previous command):
# PYTHONPATH=backend python scripts/publish_snapshot.py --source catalog --file data/fixtures/demo_catalog.json --apply
```

For weather, after code deploy and source terms confirmed, invoke AWS Lambda once and inspect actual result. `--cli-binary-format raw-in-base64-out` is AWS CLI v2 syntax:

```bash
export WEATHER_FN="$(jq -r '.WarmNetStack.WeatherIngestFunctionName' outputs.json)"
aws lambda invoke --function-name "$WEATHER_FN" \
  --cli-binary-format raw-in-base64-out --payload '{}' \
  data/private/weather-invoke.json
jq . data/private/weather-invoke.json
curl --fail "$API_URL/v1/weather" | jq '.data | {sourceKind,retrievedAt}'
```

Check CLI response for `FunctionError` (HTTP invocation status alone is not proof of success). Do analogous shelter invocation only if source access is permitted and code configuration has allowed it; merge the reviewed overlay. Keep schedules disabled if permission unresolved. Configure EventBridge rule status in CDK, deploy after confirming refresh works, review logs and age. If schedules disabled, explicitly state manual source refresh in demo/write-up. No live site calls during demo unless needed; prefetch data.

### 6.2 Operational domain, roles and persistence

- Implement domain models, transitions, validators and repository as described. Tests for consent, roles, version and request body limits.
- Implement request CRUD workflow (create, verify, close); volunteer profiles, slots; intake confirmation, pause/resume. Keep demo-only. Use transaction with workspace epoch and audit record for every state change. Implement idempotency before mutation routes.
- Implement role ownership checks and redacted public responses. Never trust `role`, `workspaceId`, `volunteerId` or `shelterIds` from client to grant permissions.
- Implement mission transitions and resource release logic, especially arrived quota remains consumed and no auto-release after pickup.

### 6.3 Optimiser

- Implement Haversine provider, shared candidate builder, greedy baseline, bounded DFS search, validator and metrics. No network inside solver. Unit-test crafted case 4 vs 2 persons (synthetic). Compare objective, not a made-up score. Include infeasible situations and weather unknown.
- Integrate planning service snapshot reads and epoch/source-version checks. Preview with TTL; only approval writes operational records. Implement approval as one DynamoDB transaction. Verify conditional failure handling and max items. Use independently recomputed constraints before commit.
- Implement disruption workflow: pause intake/withdraw slot, flag affected missions, guard unsafe transitions, coordinator-reviewed release and replan. Preserve other commitments. No after-pickup auto cancellation.
- Implement `/dashboard`, `/audit` and role-specific list endpoints. Add limits and pagination, no unnecessary full scans. Update `docs/api.md` and API contracts.

```bash
source .venv/bin/activate
PYTHONPATH=backend pytest -q backend/tests
PYTHONPATH=backend python scripts/benchmark.py \
  --scenario data/fixtures/demo_scenario.json \
  --out .build/benchmark.json
jq . .build/benchmark.json
```

`benchmark.py` is to be implemented as part of this step. Write seed, data source kind, all metrics, validation and runtime; no claim of actual lives saved. Fix failures before P1. Rebuild and redeploy CDK on actual changes. Gate C: verified solver and transition tests, working live source endpoints (real or labelled synthetic), transaction implementation deployed.

## 7. Cognito and demo seed (human + agent)

### 7.1 Create three role accounts

Create user pool groups `COORDINATOR`, `VOLUNTEER`, `OPERATOR` in CDK. Cognito domain and public OAuth app client configured with authorization code + PKCE, callback/logout exact `https://<CloudFront>/` and `http://localhost:5173/` (localhost only in dev). No fragments in OAuth callback; HashRouter handles app routing after callback. Self-signup off. Use OIDC discovery/issuer `https://cognito-idp.<region>.amazonaws.com/<poolId>`, hosted domain from outputs. Check discovery metadata and Cognito login URL. Do not use ID token as API authorization.

Use private test accounts controlled by team, create through Cognito console or script using admin credentials, add correct group. No real beneficiary names. Use temporary passwords/private values not terminal history or repo. Example group assignment after user creation:

```bash
# Replace username with private test account username, not a beneficiary.
aws cognito-idp admin-add-user-to-group \
  --user-pool-id "$USER_POOL_ID" --username 'DEMO_COORDINATOR_USERNAME' \
  --group-name COORDINATOR
# Repeat for volunteer and operator with their groups.
aws cognito-idp admin-get-user --user-pool-id "$USER_POOL_ID" \
  --username 'DEMO_VOLUNTEER_USERNAME' --query 'UserAttributes[?Name==`sub`].Value | [0]' --output text
```

Script `create_demo_users.sh` should prompt without echo or use console for passwords. Suppress invitation delivery if using purely synthetic accounts (`MessageAction=SUPPRESS` in AdminCreateUser) and verify any user attribute flow required by configured pool. Never mark an actual person's email verified without permission. Human sets permanent demo passwords through approved private flow; do not put them into README or a publicly shared video. Store Cognito sub IDs in gitignored `data/private/demo-identities.json` for seed mapping, not credentials. Use separate browser profiles for role demo.

### 7.2 Seed consistent demo workspace

Implement `seed_demo.py` with explicit `--workspace demo`, data mode validation, `--dry-run`, `--apply` and optional destructive `--reset` requiring human confirmation. Only sandbox account/table, only `WS#demo`. Never delete source pointers or other workspaces. Use batch operations for initial seed with no concurrent app users, initialise `META`, and reject if already seeded unless approved reset. Populate:

- 8–15 reviewed or synthetic shelter catalogue entries, of which 3–5 have **invented** confirmed operational quotas and need tags; ensure source and quota labels distinct.
- 5–8 synthetic waiting groups, mixed sizes/needs/urgency, one created via UI for demo. Relative timestamps based on actual run time, future 90-minute slots aligned to IST; don't hardcode expired Dec 19 values. Include greedy counterexample.
- 3–5 volunteers, one mapped to Cognito sub, synthetic extras; slots and max shifts valid; all future. One operator sub mapping to chosen shelter. Coordinator identity for audit.
- Optionally seed a separate active mission only if needed for disruption test, with ledger/slot/case consistent. Prefer create during demo.

```bash
PYTHONPATH=backend python scripts/seed_demo.py \
  --workspace demo --scenario data/fixtures/demo_scenario.json \
  --identities data/private/demo-identities.json --dry-run
# Review table/account, row count and source mode; then:
PYTHONPATH=backend python scripts/seed_demo.py \
  --workspace demo --scenario data/fixtures/demo_scenario.json \
  --identities data/private/demo-identities.json --apply
```

`--dry-run` prints safe summary, not sensitive locations/credentials. If seed time has aged, regenerate before recording demo with explicit reset. Do not put a reset endpoint on public app.

## 8. Map and frontend implementation (agent)

### 8.1 Map key and runtime configuration (human)

In Amazon Location console (Mumbai), open API keys. Create a map-only key using supported Maps V2 read actions for style, tile, glyph/sprite resources; follow current console guidance at https://docs.aws.amazon.com/location/latest/developerguide/using-apikeys.html. Limit resource to map provider, restrict referring domains to deployed CloudFront hostname and local dev origin if supported, short expiration covering judging; no Places or Routes permissions for browser key. Check usage/pricing. Key is intended for browser use and publicly visible, not a secret IAM credential. Never commit it; rotate after event. Server routes/geocodes use IAM and bounded calls. If key unavailable, list and coordinate plot fallback, not fake map.

Official map example: https://docs.aws.amazon.com/location/latest/developerguide/how-to-display-a-map.html. Use `MapLibre GL JS` with current `@aws/amazon-location-utilities-auth-helper` API; verify style name (e.g. Standard) and descriptor URL in AWS playground. Use helper to transform subsequent tile/sprite/glyph requests, not just descriptor. Include provider attribution. Do not copy map data into repo.

Generate gitignored runtime config from `outputs.json` after deploy. No secrets except restricted browser map key. `scripts/write_runtime_config.py` should prompt for key or read temporary env, write `frontend/public/runtime-config.json` with:

```json
{
  "apiBaseUrl": "https://REPLACE.execute-api.ap-south-1.amazonaws.com",
  "region": "ap-south-1",
  "cognitoIssuer": "https://cognito-idp.ap-south-1.amazonaws.com/REPLACE_POOL",
  "cognitoClientId": "REPLACE_PUBLIC_CLIENT_ID",
  "cognitoDomain": "REPLACE_HOSTED_DOMAIN",
  "siteUrl": "https://REPLACE.cloudfront.net",
  "mapStyle": "Standard",
  "mapApiKey": "REPLACE_RESTRICTED_BROWSER_KEY_OR_EMPTY",
  "dataMode": "DEMO"
}
```

Avoid hardcoding deployed config into source. Fetch it on app startup (no-store) and validate with Zod. Local dev can use same API with CORS and correct callback local root. Map key input should not echo or log. No long-lived AWS credentials in app.

### 8.2 UI build order

1. Global layouts, typography/colors, config, auth provider, API client, protected route, source/status badges. Implement OIDC redirect to root, process authorization code and state via library, restore route, clear private cache on logout. Verify Cognito hosted sign-in actual redirect and API `/v1/me`.
2. Public home + directory/weather, map and list fallback. Render shelter markers and details; display source date, actual reported capacity and advisory estimate separately. Include official control-room link/source. Show real versus synthetic data clearly.
3. Coordinator dashboard with KPI cards, request table/inbox, editable verified reports, intake editor and WinterShift roster. Use mobile layout too. Add consistency and error states; validate field inputs.
4. Planner: `Compare plans` invokes POST `/v1/plans`, show baseline vs proposed persons and travel/exposure metrics with units, unassigned reasons, assignments and route proxy. Show plan age, expiry, source versions and `Approve` confirmation. Handle 409 by refetching and rerunning preview.
5. Missions: role-aware actions, state stepper, progress and flags. Volunteer home on narrow screen. Operator intake and arrival view. Refresh after mutation; no optimistic reservations. Add disruption UI and replan flow. Provide explanation and acknowledgement for safe stop before release. After pickup show escalation only, not cancel.
6. Audit panel, source badge drilldown, optional read-only safe showcase; no public operational endpoints. If time, add Hindi text dictionary and relief module only after all P0 works.

```bash
cd frontend
npm run dev -- --host 127.0.0.1
# In another terminal (same frontend directory):
npm run build
npx vitest run
cd ..
```

Frontend checks: 375px mobile, 768px tablet, desktop; tab navigation; empty/null/stale views; bad credentials; map fallback; role cross-access; no data leak after logout. Do not claim a map or data source works if not tested. Gate D: core end-to-end workflow via local frontend and deployed AWS backend.

## 9. Deploy production-like demo frontend and update backend

Rebuild code and deploy stack with current state. Review diffs before each deploy, especially destructive replacements. Avoid replacing table/pool. Re-export outputs; if outputs changed, regenerate config, CORS and callback settings as needed. CDK code and scripts should be reproducible from README.

```bash
./scripts/build_backend.sh
(cd infra && npx cdk synth && npx cdk diff && \
  npx cdk deploy WarmNetStack --profile "$AWS_PROFILE" --outputs-file ../outputs.json)
# Re-export variables from Step 5 if outputs change.
python scripts/write_runtime_config.py --outputs outputs.json
(cd frontend && npm ci && npm run build)
```

Implement `deploy_frontend.sh` using following approach: upload hashed JS/CSS assets first, HTML and runtime config last. No `--delete` during incremental upload (older index may still reference assets). Set long cache only for hashed assets, no-cache index/config. Private bucket accessible via CloudFront OAC only.

```bash
aws s3 sync frontend/dist/ "s3://$SITE_BUCKET/" \
  --exclude 'index.html' --exclude 'runtime-config.json' \
  --cache-control 'public,max-age=3600'
# Optionally upload dist/assets separately with immutable cache for hash-named files.
aws s3 cp frontend/dist/index.html "s3://$SITE_BUCKET/index.html" \
  --content-type 'text/html' --cache-control 'no-cache,no-store,must-revalidate'
aws s3 cp frontend/dist/runtime-config.json "s3://$SITE_BUCKET/runtime-config.json" \
  --content-type 'application/json' --cache-control 'no-cache,no-store,must-revalidate'
aws cloudfront create-invalidation --distribution-id "$DIST_ID" \
  --paths '/index.html' '/runtime-config.json' '/'
curl --fail --show-error --head "$SITE_URL/"
```

Configure CloudFront cache policy to respect no-cache for index/config (minimum TTL zero); otherwise headers alone may not prevent caching. Ensure OAC denies direct public bucket access. Check signed-out site, API CORS from actual origin, exact callback/logout URLs, and map key referer restriction. Do not open wildcard CORS to fix a bug. If CloudFront config deployment is pending, verify console state and work on tests. Site endpoint should work with browser HTTPS and hash routes; no 403 deep links.

## 10. End-to-end validation and benchmarks (agent + human)

### 10.1 Run automated tests

```bash
PYTHONPATH=backend pytest -q backend/tests
(cd frontend && npx vitest run && npm run build)
(cd infra && npx cdk synth)
PYTHONPATH=backend python scripts/benchmark.py --scenario data/fixtures/demo_scenario.json --out .build/benchmark.json
```

Implement actual AWS integration tests guarded with `RUN_AWS_INTEGRATION=1`, account/table check, DEMO-only, no unsafe deletion; use isolated fixture IDs or explicitly reset test workspace. Test real Dynamo transactions rather than relying only on mocks. Confirm two concurrent attempts for same bed/slot cannot both succeed, duplicate idempotency doesn't change ledger, stale preview fails, arrival doesn't free quota, withdrawal flags, post-pickup cancellation forbidden. Compare with greedy on multiple seeds. If test not implemented, mark incomplete rather than invent pass. Use source metadata and synthetic banner.

### 10.2 Manual smoke (real AWS deployed site)

- Signed out: homepage opens, permitted catalogue/weather or labelled fixture, no private ops data, official link, map/list.
- Coordinator login: create/verify fictional report, edit confirmed intake, add volunteer slot; reload to verify persistence.
- Plan: run baseline/optimiser, inspect unassigned reasons and actual metrics; approve, see held quota/slot reserved. Second approval same key idempotent, stale plan rejected after another mutation.
- Volunteer login separate browser: own mission only, accept/depart/pickup, role can't edit another user's slot. Operator acknowledges arrival, case resolves, arrived count remains consumed.
- Disruption: create next plan, approve a different pre-pickup mission, withdraw its slot or pause shelter, verify flag, cancel with human confirmation if needed, replan. Check existing PICKED_UP mission remains preserved. No notifications sent.
- Attempt missing/bad token and cross-role requests; gateway/server denies. Ensure logs don't expose payload, source snapshot private. Confirm no unauthenticated mutation endpoint.

```bash
curl --fail "$API_URL/v1/health" | jq
curl -s -o /dev/null -w '%{http_code}\n' "$API_URL/v1/dashboard"  # expect 401/403
aws logs tail "/aws/lambda/$API_FUNCTION" --since 10m
# Optional inspect exact demo meta item; no raw case/volunteer dump:
aws dynamodb get-item --table-name "$TABLE_NAME" --consistent-read \
  --key '{"PK":{"S":"WS#demo"},"SK":{"S":"META"}}' \
  --query 'Item.epoch.N' --output text
```

Check AWS Billing cost/credits, Location usage, Lambda errors, schedule enablement, S3 policy. Capture safe screenshots for video (redact account ID if desired, never show tokens). Record actual test outcomes in README. Fix P0 bugs first. No P1 features until these pass. Gate E: real deployed workflow, validated optimiser, concurrency evidence, actual metrics.

## 11. Optional enhancements only if enough time

- Amazon Location Routes V2 for selected mission: inspect `aws geo-routes calculate-routes help`, call using signed IAM from Lambda with actual `[lon,lat]` and approved travel mode, restrict calls, display provider ETA/geometry and retrieval timestamp. Do not silently replace planning baseline with a different estimator; compare like-for-like. Respect Location storage terms and price; avoid full matrices for all shelters/volunteers. If no routing access, keep approximate travel label.
- Relief inventory: add stock/needs/handovers using same transaction guard, no food distribution or real procurement. Link to existing shelter resource workflow. Ensure demo covers if claimed.
- UI localisation, PWA manifest, more weather grid cells; no sensitive offline storage. Read-only showcase. Optional P1 only; don't risk submission for these.

## 12. Public repository, README and write-up

README must include:

- One-sentence problem and solution, intended users, winter relevance, how differs from Rain Basera (coordination not replacement).
- Architecture diagram, AWS services and why, deployment URL if safe, quickstart, required versions, CDK deploy and teardown steps, data sources and terms, permissions caveats.
- Core features actually working, scenario instructions and screenshots with synthetic label. Actual benchmark table with sample size, methodology, known limitations (travel proxy, candidate cap, no clinical cold score, stale occupancy, no field deployment).
- Source attribution and package licences, AI coding tools used, team contributions. No unsupported claim that government/NGO endorses or uses project. No fabricated real-world impact.
- Safe public read-only view or video. Do not publish coordinator credentials; if judges request access, use official private channel and least-privilege account, if permitted. Include deployment proof in video regardless.

Check git before publishing:

```bash
git status --short
git diff --check
git ls-files | grep -E '(^|/)(\.env|data/private|runtime-config\.json|outputs\.json|.*\.pem|.*\.jwt)' || true
# Inspect matches and history; .env.example with placeholders is fine.
# Optional run an installed secret scanner (e.g. gitleaks) against entire history.
git add .
git diff --cached --stat
git diff --cached --check
git commit -m 'Complete AWS demo and validated winter relief workflow'
# Create a GitHub repository via browser or gh CLI after reviewing staged files.
# git remote add origin <YOUR_REPO_URL>
# git push -u origin main
```

If a credential was ever committed, revoke/rotate it and remove from history before publishing. Do not falsely claim scrubbed data by only deleting last commit. Confirm repo is public and accessible signed out. The supplied planning files can stay in `docs/`; don't include private data. Verify licence for third-party code and fixtures.

Short submission write-up (adapt only to completed features):

> WarmNet is a winter relief coordination prototype for Delhi. It connects a shelter directory and hourly weather forecasts with verified intake quotas, volunteer shifts and assistance requests. Rather than treating historical shelter occupancy as live availability, it uses a separate confirmed-capacity ledger. A constraint-aware optimiser compares feasible plans with a greedy baseline, then atomically reserves beds and volunteer slots and supports human-reviewed replanning after disruptions. We host the application on AWS CloudFront/S3, use Cognito, API Gateway, Lambda, DynamoDB and scheduled ingestion. [Mention Amazon Location only if used.] The demonstration uses clearly labelled synthetic operational data; [state actual catalogue/weather sources]. [Insert measured result with sample size.] This is not an official emergency dispatch service.

## 13. Three-minute video (record early enough to re-record)

Prepare seeded scenario and ensure future slots are still valid. Use two/three browser profiles logged in before recording. Do not show credentials. Make source/freshness, synthetic mode and actual AWS usage visible. Aim for 2:40–2:50 rather than exactly 3:00.

| Timestamp | Script / screen |
|---|---|
| 0:00–0:18 | Problem: winter relief teams need to coordinate scarce confirmed intake and volunteer slots; show dashboard with map and forecast. Distinguish official directory vs synthetic ops. |
| 0:18–0:42 | Show one fictional report, one confirmed quota and WinterShift slot grid. Explain stale occupancy isn't live vacancy. |
| 0:42–1:15 | Compare greedy vs optimised plan on same input; display measured persons planned and estimated travel. Explain scarce eligibility case. Approve and show atomic ledger changes. |
| 1:15–1:40 | Volunteer accepts and progresses; operator acknowledges arrival (show held->arrived). |
| 1:40–2:10 | Withdraw another slot or pause shelter, show attention, safe release and replan; preserve other missions, show unmet demand if any. |
| 2:10–2:40 | AWS architecture + real CloudWatch/Lambda invocation or DynamoDB epoch/state, deployed HTTPS URL, source attribution/limitations. |
| 2:40–2:50 | Closing outcome, team name and repo URL. |

Use OBS/other screen recorder, narration or captions, crop out private account data. Show functionality instead of explaining every menu. Upload YouTube public/unlisted, check signed-out viewing and duration. Include repo and video in official submission form once per team. Verify student status per team. Take submission confirmation screenshot and record submitted commit SHA. Freeze judged version at cutoff; do not push extra work for judged project after deadline. Do not assume late submissions accepted.

## 14. Post-submission maintenance and cleanup

Keep deployment reachable for judging if feasible and allowed by rules/account budget. Keep source schedules conservative; disable unnecessary ingest and demo mutations when judging ends. Revoke map key and demo accounts after use. No beneficiary data should exist in this hackathon app. Confirm with team before deleting any resources. Retained resources continue costing money.

Inspect stack and resources before cleanup:

```bash
aws cloudformation describe-stacks --stack-name WarmNetStack --query 'Stacks[0].StackStatus'
aws cloudformation list-stack-resources --stack-name WarmNetStack \
  --query 'StackResourceSummaries[].{Type:ResourceType,Id:PhysicalResourceId}'
# Human confirmation required; destroy only the actual WarmNet sandbox stack.
(cd infra && npx cdk destroy WarmNetStack --profile "$AWS_PROFILE")
```

CDK retain policy may leave DynamoDB and S3 buckets. After explicit confirmation and export only of data you are permitted to retain, remove remaining WarmNet-specific resources in console or scoped CLI. Versioned S3 requires deleting all versions and delete markers before bucket deletion; do not run blanket recursive deletion against unknown bucket. Remove unused Lambda log groups, Location API key and schedules if retained. Do not delete CDK bootstrap stack if shared with other projects. Verify billing dashboard after cleanup, and record what remains.

## 15. Final submission checklist

- [ ] Fresh project built within competition window; registered and verified eligible teammates.
- [ ] Actual AWS-hosted site and API function; source provenance, clear simulated demo labels.
- [ ] Working shelter, weather, request, volunteer shift, confirmed quota, compare/approve, mission and disruption flow.
- [ ] No unsupported bed availability, medical triage, real dispatch or private location publication.
- [ ] Solver validation and actual metrics; concurrency/auth tests run or explicitly documented incomplete.
- [ ] Budget checked, map key restricted, no credentials/raw private data in public Git history.
- [ ] Public repo, README, source/licence and AI disclosures, safe deployment access.
- [ ] YouTube public/unlisted video under 3 min, signed-out check, AWS usage visible.
- [ ] Official form submitted before exact deadline, confirmation captured.

**Known planning blockers:** No AWS account or credentials were provisioned by the planning assistant; shell commands are recipes and must be executed/verified by the agent/human. The DUSIB public page is verified but raw HTML structure, permission/reuse terms, geocoding coordinates and programmatic access from your environment are untested. Forecast and AWS calls are untested in your account. Use the explicit fallback paths instead of fabricating data, success, or test results. The chosen sprint stack and one-mission-per-slot optimisation are deliberate scope decisions; revise only when justified and document deviations.

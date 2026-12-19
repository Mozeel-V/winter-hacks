# WarmNet + WinterShift — Low-level implementation specification

**Version 1.0 · 19 December 2026**  
Companions: `plan.md` (product and architecture), `steps.md` (execution runbook).  
This is the implementation contract for the agent. P0 sections are mandatory; P1 is explicitly marked. Do not invent features or change contracts silently. Record deviations in `docs/decisions.md` and update corresponding tests.

## 1. Repository and packages

```text
warmnet/
├── README.md                       # problem, AWS diagram, deployment, demo, limitations
├── LICENSE                         # choose team-owned code license, e.g. MIT
├── THIRD_PARTY_NOTICES.md           # packages, datasets, attribution and AI coding disclosure
├── .gitignore                      # .env*, runtime config, raw/private data, .build, cdk.out
├── Makefile                        # build, test, synth, deploy, seed, smoke targets
├── docs/
│   ├── plan.md
│   ├── low_level_plan.md
│   ├── steps.md
│   ├── decisions.md
│   ├── data_sources.md
│   ├── api.md
│   └── demo_script.md
├── infra/
│   ├── bin/warmnet.ts               # CDK App, env, stack
│   ├── lib/warmnet-stack.ts         # constructs, explicit HTTP routes, outputs
│   ├── lib/iam.ts                   # policy helpers; optional keep inline for P0
│   ├── package.json, package-lock.json, tsconfig.json, cdk.json
│   └── test/stack.test.ts            # CDK assertions
├── backend/
│   ├── requirements.txt            # pinned boto3/botocore, beautifulsoup4 (pure Python)
│   ├── requirements-dev.txt        # pytest, moto optional
│   ├── warmnet/
│   │   ├── __init__.py
│   │   ├── config.py                # typed settings, environment validation
│   │   ├── api.py                   # Lambda handler, route registry
│   │   ├── auth.py                  # Principal, access token/group checks, RBAC
│   │   ├── errors.py                # AppError, error codes and response serializer
│   │   ├── http.py                  # event parse, body limits, validation, headers
│   │   ├── domain/
│   │   │   ├── models.py            # dataclasses and serialization
│   │   │   ├── enums.py             # CaseState, MissionState, Role, DataMode etc.
│   │   │   ├── validators.py        # typed input and domain validation
│   │   │   ├── transitions.py       # pure state transition guards
│   │   │   └── clock.py             # UTC clock, injected test clock
│   │   ├── repositories/
│   │   │   ├── dynamo.py             # DynamoRepository, pagination and transactions
│   │   │   ├── snapshots.py          # SnapshotRepository (S3 + source pointer)
│   │   │   └── memory.py             # MemoryRepository for unit/local fixtures only
│   │   ├── services/
│   │   │   ├── catalog.py            # public projections, freshness, filters
│   │   │   ├── weather.py            # hourly forecast selection, cold-load
│   │   │   ├── requests.py           # report/verify/close
│   │   │   ├── intake.py             # quota, eligibility, pause/resume
│   │   │   ├── volunteers.py         # availability and slot withdrawal
│   │   │   ├── planning.py           # load consistent snapshot, run solvers, previews
│   │   │   ├── missions.py           # commit, transition, release, disruption flags
│   │   │   ├── dashboard.py          # counts, views and safe public projections
│   │   │   ├── demo.py               # deterministic reset/seed, private only
│   │   │   └── relief.py             # P1 stock and needs
│   │   ├── optimizer/
│   │   │   ├── types.py              # PlanningInput, Option, Result, Metrics
│   │   │   ├── travel.py             # HaversineProvider, optional AWS provider
│   │   │   ├── candidates.py         # feasibility and exclusion reasons
│   │   │   ├── greedy.py             # baseline using shared candidates
│   │   │   ├── search.py             # bounded branch-and-bound, incumbent and stats
│   │   │   ├── validate.py           # independent hard-constraint checks
│   │   │   └── metrics.py            # common evaluation and comparison
│   │   └── ingestion/
│   │       ├── fetch.py              # allowlisted HTTPS, retries, timeout, size cap
│   │       ├── dusib.py              # HTML parser, catalog normalizer
│   │       ├── enrichment.py         # detail parse, geocode + human review (script)
│   │       ├── weather.py            # hourly JSON validation, normalize
│   │       ├── shelter_handler.py    # scheduled/manual Lambda handler
│   │       └── weather_handler.py    # scheduled/manual Lambda handler
│   └── tests/
│       ├── fixtures/                # ORIGINAL synthetic HTML/JSON; no raw scraped PII
│       ├── test_dusib.py, test_weather.py, test_auth.py
│       ├── test_transitions.py, test_candidates.py, test_optimizer.py
│       ├── test_commit.py, test_disruption.py, test_api.py
│       └── test_cloud_integration.py # gated by env; real DynamoDB sandbox only
├── frontend/
│   ├── package.json, package-lock.json, tsconfig.json, vite.config.ts
│   ├── index.html
│   ├── public/                     # icons, generated runtime-config.json excluded from git
│   └── src/
│       ├── main.tsx, App.tsx, index.css
│       ├── config.ts               # fetch runtime config before rendering
│       ├── api/client.ts           # fetch + bearer token, correlation ID, typed errors
│       ├── api/contracts.ts        # Zod schemas / TS types aligned with domain
│       ├── api/queries.ts          # query keys and mutation hooks
│       ├── auth/AuthProvider.tsx, RequireRole.tsx, Login.tsx
│       ├── layouts/PublicLayout.tsx, OpsLayout.tsx
│       ├── pages/Home.tsx, ShelterDirectory.tsx, Showcase.tsx
│       ├── pages/Dashboard.tsx, Requests.tsx, Shelters.tsx, WinterShift.tsx
│       ├── pages/Planner.tsx, Missions.tsx, VolunteerHome.tsx, OperatorHome.tsx
│       ├── pages/Audit.tsx, DemoControls.tsx, Relief.tsx  # last is P1
│       ├── components/map/DelhiMap.tsx, MapLegend.tsx, LayerToggles.tsx
│       ├── components/map/MapFallback.tsx, ShelterPopup.tsx
│       ├── components/weather/WeatherTimeline.tsx, ForecastBanner.tsx
│       ├── components/requests/RequestForm.tsx, RequestCard.tsx, VerifyDialog.tsx
│       ├── components/shelters/IntakeEditor.tsx, ShelterCard.tsx, CapacityBar.tsx
│       ├── components/volunteers/SlotGrid.tsx, VolunteerEditor.tsx, ShiftSummary.tsx
│       ├── components/planner/CompareMetrics.tsx, AssignmentTable.tsx
│       ├── components/planner/UnassignedList.tsx, ApproveDialog.tsx
│       ├── components/missions/MissionStepper.tsx, DisruptionBanner.tsx
│       ├── components/ui/StatusBadge.tsx, SourceBadge.tsx, LoadingState.tsx
│       ├── components/ui/ErrorState.tsx, EmptyState.tsx, ConfirmDialog.tsx
│       ├── lib/time.ts, geo.ts, format.ts, roles.ts
│       └── tests/                 # Vitest/RTL
├── scripts/
│   ├── build_backend.sh           # assemble .build/backend/ with package+deps
│   ├── fetch_dusib.py              # controlled local probe; reuse ingestion parser
│   ├── inspect_dusib.py            # structural diagnostics; no phone output
│   ├── enrich_catalog.py           # pilot only, explicit review + spend cap
│   ├── publish_snapshot.py         # operator CLI, put private S3 + update pointer
│   ├── seed_demo.py                # AWS CLI SDK-authenticated seeding, no public route
│   ├── create_demo_users.sh        # Cognito admin users and groups, prompt passwords
│   ├── write_runtime_config.py     # CDK outputs + restricted map key
│   ├── deploy_frontend.sh          # sync versioned assets, upload config last, invalidate
│   ├── benchmark.py                # greedy vs search on same fixtures, JSON report
│   └── smoke.py                    # public/API/authenticated checks, no secrets logged
└── data/
    ├── README.md                  # sources, permitted usage, synthetic vs official
    ├── fixtures/demo_scenario.json # synthetic actors, constraints and coords
    ├── fixtures/demo_catalog.json  # fictional fallback catalogue
    └── private/                   # gitignored raw and reviewed data
```

Use standard Python modules, not needless OOP for data-only code. Classes below describe boundaries, not mandates for every helper. Backend Lambda handlers have reusable service instances but no global mutable operational state. Do not add FastAPI or Docker for P0. Lock dependencies and verify Python 3.12 / Node LTS compatibility in the actual toolchain.

## 2. Infrastructure contracts

### 2.1 CDK stack `WarmNetStack`

| Construct / logical role | Settings |
|---|---|
| `SiteBucket` | S3 private, block public access, SSE-S3, enforce SSL, versioned optional; retain by default |
| `SnapshotBucket` | Private S3, versioned, SSE-S3, enforce SSL, raw/ expiry 14d, old versions expiry as policy allows |
| `OpsTable` | DynamoDB PK/SK strings, PAY_PER_REQUEST, `expiresAt` TTL for temporary preview/idempotency only, PITR where available, encryption, retain |
| `SiteDistribution` | CloudFront defaultRootObject index.html; S3BucketOrigin.withOriginAccessControl; redirect HTTP->HTTPS; short cache for index/config, immutable versioned assets; no custom domain |
| `UserPool` | Self-signup disabled, strong passwords, named role groups, Cognito managed/classic login domain; no SMS MFA dependency for demo, do not weaken production security |
| `UserPoolClient` | Public OAuth app, no secret, authorization code only, `openid`, `email` scopes; callback/logout CloudFront root and local dev root; no fragment in callback |
| `OpsHttpApi` | HTTP API with explicit public routes and JWT authorizer for private routes; CORS only CloudFront origin and local dev; access logs redacted; default throttling e.g. burst 20/rate 10 (verify quota) |
| `ApiFunction` | Python 3.12, x86_64, `.build/backend` asset, handler `warmnet.api.handler`, 512 MB, 25s timeout, reserved concurrency 5 if account supports it |
| `ShelterIngestFunction` | handler `warmnet.ingestion.shelter_handler.handler`, 512 MB, 60s; private fetch; reserved concurrency 1 if available |
| `WeatherIngestFunction` | handler `warmnet.ingestion.weather_handler.handler`, 256 MB, 30s; reserved concurrency 1 if available |
| `ShelterSchedule` / `WeatherSchedule` | EventBridge rules rate 6h / 1h, disabled by default until source permissions validated; bounded retries; avoid simultaneous runs |
| `LogGroups` | 7-day retention, structured JSON, no raw bodies or actor locations |
| `Alarms` | API 5xx/errors, ingest failures, throttle alarms; optional SNS to owner only after explicit setup |

Create distribution before Cognito app client so callback URL is available, then API CORS and authorizer. Frontend is uploaded after deploy (not embedded in CDK asset) to avoid output dependency cycles. One stack; no VPC. Use `HttpUserPoolAuthorizer` or equivalent JWT issuer/audience with access token `client_id` support; Lambda checks `token_use` and `client_id` separately. Explicit route registration, no unauthenticated catch-all. Disable API result caching of private data. Pin CDK version and run synth tests.

**IAM:** API table Get/Query/Put/Update/TransactWrite restricted to OpsTable and source read prefix of snapshot bucket; no table delete except separate operator scripts. Source functions only write their designated prefixes and source-pointer items (use DynamoDB LeadingKeys where practical), plus logs. `geo-places:Geocode` optional in dedicated operator role on documented provider ARN; `geo-routes:CalculateRoutes` optional for API; no browser IAM creds. Map browser key is created manually after site URL known, restricted to map read actions, provider resources, origin and expiration; never commit it. CDK deployment identity separate from Lambda roles. No real personal data in seed.

**Outputs (stable names):** `ApiUrl`, `SiteUrl`, `SiteBucketName`, `DistributionId`, `TableName`, `SnapshotBucketName`, `UserPoolId`, `UserPoolClientId`, `CognitoDomain`, `ApiFunctionName`, `ShelterIngestFunctionName`, `WeatherIngestFunctionName`, `Region`. Export with `cdk deploy --outputs-file ...`.

**Env:** `TABLE_NAME`, `SNAPSHOT_BUCKET`, `WORKSPACE_ID=demo`, `ALLOW_LIVE_OPERATIONS=false`, `USER_POOL_CLIENT_ID`, `ALLOWED_ORIGINS`, `COLD_REFERENCE_C=12`, `MAX_PLAN_REQUESTS=12`, `MAX_CANDIDATES_PER_CASE=40`, `PLAN_BUDGET_MS=1500`, `SHELTER_FRESH_HOURS=36`, `WEATHER_FRESH_HOURS=3`, `INGEST_ENABLED=false` until approved (enable separately by context/config). No secrets in env except service config; AWS IAM credentials managed by runtime. Use IAM-authenticated CLI for seeding, no production reset API.

## 3. Domain models and field conventions

JSON uses camelCase. DynamoDB items use camelCase plus `PK`, `SK`; Python maps at boundary. UUIDv4 for new IDs; deterministic namespaced IDs for seed. All timestamps ISO-8601 UTC `Z`, UI converts to IST. Preserve source local report date `YYYY-MM-DD` and source timestamp separately. Coordinates `lat`, `lon` as finite numeric values (DynamoDB Decimal), GeoJSON `[lon,lat]`. Require coordinate range; pilot bounding box configurable approx lat 28.3–29.0, lon 76.7–77.5. Don't silently clamp. Integer counts nonnegative, party size 1–20. `version` is integer starting 1. No raw contact info, names or sensitive notes. IDs and role derived from authenticated principal, not body. `null` means unknown, never false or zero. `dataMode`: `DEMO` (operational) or `LIVE` (reserved and disabled); `sourceKind`: `OFFICIAL`, `FORECAST`, `SYNTHETIC`, `OPERATOR_CONFIRMED`, `MANUAL_REVIEWED`.

| Entity | Required fields and important semantics |
|---|---|
| `ShelterCatalogEntry` | `shelterId` e.g. `dusib:001`, `nsCode` string, `name`, `address`, `type?`, `district?`, `status=ACTIVE/INACTIVE/UNKNOWN`, `purpose?`, `capacity:int|null`, `observations:[{date,day:int|null,night:int|null}]`, `latestNightDate?`, `latestNightOccupancy?`, `sourceUrl`, `detailUrl?`, `sourceUpdatedAt?`, `retrievedAt`, `coordinates?:{lat,lon,quality,source,reviewedAt}`, `sourceKind`; no operational quota |
| `IntakeWindow` | `intakeId`, `shelterId`, `startsAt`, `endsAt`, `quota`, `held`, `arrived`, `state=OPEN/PAUSED/CLOSED`, `eligibleNeedTags[]`, `allowsGeneral`, `confirmedBy`, `confirmedAt`, `version`, `dataMode`; `remaining=quota-held-arrived` derived; single active window per shelter in P0 |
| `AssistanceRequest` | `requestId`, `partySize`, `location:{lat,lon}`, `needTags[]`, `urgency=HIGH/NORMAL/LOW`, `consent:bool`, `state`, `createdAt`, `updatedAt`, `verifiedBy?`, `verifiedAt?`, `missionId?`, `reasonCode?`, `version`, `dataMode`, `createdBy`; private only |
| `Volunteer` | `volunteerId` (Cognito `sub` for actual account; seeded extras synthetic), `displayName` pseudonym, `base:{lat,lon}`, `vehicleSeats`, `trainingTags[]`, `maxSlotsPerDay` (IST), `enabled`, `version`, `dataMode` |
| `ShiftSlot` | `slotId`, `volunteerId`, `startsAt`, `endsAt=startsAt+90min`, `state=AVAILABLE/RESERVED/WITHDRAWN/COMPLETED`, `missionId?`, `version`; starts on 90-minute grid relative to midnight IST, no overlapping slots, one mission per slot; withdrawing reserved slot sets `withdrawRequested=true` and flags mission, not free it |
| `Mission` | `missionId`, `requestId`, `shelterId`, `intakeId`, `volunteerId`, `slotId`, `partySize`, `startsAt`, `endsAt`, `etaPickup?`, `etaArrival?`, `distanceKm`, `travelMinutes`, `estimateKind`, `state`, `attentionReason?`, `attentionAt?`, `createdAt`, `updatedAt`, `version`, `planId`, `dataMode`; party/IDs immutable |
| `PlanPreview` | `planId`, `epoch`, `catalogVersion`, `weatherVersion`, `createdAt`, `validUntil`, `expiresAt` TTL, `state=PREVIEW/COMMITTED`, `assignments[]`, `unassigned[]`, `baselineMetrics`, `proposedMetrics`, `solverStatus`, `inputDigest`, `weatherUnknown`, `createdBy`, `dataMode`; immutable assignments |
| `WeatherSnapshot` | `snapshotVersion`, `source`, `retrievedAt`, `timezone`, `locations:[{id,lat,lon,hours:[{validAt,temperatureC,apparentC,windKph,humidityPct,precipProbability,weatherCode}]}]`, `sourceKind` |
| `AuditEvent` | `eventId`, `at`, `actorSub`, `action`, `entityType`, `entityId`, `fromState?`, `toState?`, `reasonCode?`, `requestId` correlation; no coordinates or full body |
| `WorkspaceMeta` | `epoch` monotonic number, `workspaceId`, `dataMode`, `seedVersion`, `updatedAt`; every operational mutation increments epoch exactly once in same transaction |

Need tags allowlist: `GENERAL`, `STEP_FREE`, `WHEELCHAIR_SPACE`, `FAMILY_TOGETHER`, `WOMEN_ONLY` (only if reporter explicitly requests this accommodation), `OTHER_REVIEW`. No inference of sex, health, disability or age. `OTHER_REVIEW` is excluded until operator verifies safe suitability. `GENERAL` requires `allowsGeneral=true`; other tags must be subset of confirmed eligible tags; volunteer training tags must cover any explicitly configured transport assistance requirements. No sensitive reason details in public response. Unknown specialised purpose excludes automatic planning. `HIGH` urgency is human-confirmed operational urgency; emergency redirect/close reason `REFERRED_EMERGENCY` distinct from priority score.

## 4. DynamoDB and S3 design

Single-table, intentionally one bounded workspace for hackathon. `PK=WS#demo` for all operational records; prefixes on `SK` permit Query without Scan, paginate via LastEvaluatedKey. Public source pointers separate `PK=SOURCE`, `SK=CATALOG|WEATHER` (no workspace mutation). No GSI necessary at demo scale (<500 operations items); filter role-specific records server-side within workspace. Production partition by entity type/time and add GSIs only when needed. Source catalogue stored as snapshot JSON, not 370 repeated items in operational partition.

| PK | SK | Item / access pattern |
|---|---|---|
| `WS#demo` | `META` | strongly consistent epoch read; conditional increment |
| `WS#demo` | `CASE#<id>` | get, list Query prefix |
| `WS#demo` | `VOL#<id>` | get, roster |
| `WS#demo` | `SLOT#<volId>#<UTC-start>` | list by volunteer prefix; deterministic key prohibits duplicate start |
| `WS#demo` | `INTAKE#<shelterId>` | one window per shelter; cannot replace until old reservations reconciled; `intakeId` unique per window |
| `WS#demo` | `MISSION#<id>` | status and role-filtered list |
| `WS#demo` | `PLAN#<id>` | immutable preview until committed; TTL 1 day, approval max 5 min |
| `WS#demo` | `AUDIT#<utc>#<id>` | ordered query, `ScanIndexForward=false` |
| `WS#demo` | `IDEMP#<actorSub>#<idempotencyKey>` | request digest, action, result IDs; TTL 24h or longer for safety; replay exact result |
| `WS#demo` | `OPERATOR#<sub>` | authorised `shelterIds[]`, managed by seed/admin |
| `SOURCE` | `CATALOG` or `WEATHER` | `snapshotVersion`, `s3Key`, `sha256`, `retrievedAt`, `sourceUpdatedAt?`, `sourceKind`, `schemaVersion` |
| `WS#demo` | `STOCK#<location>#<item>`, `NEED#<shelter>#<item>` | P1, counts + versions |

`SnapshotRepository` stores `raw/dusib/<UTC>.html` (permission only), `normalized/catalog/<version>.json`, `normalized/weather/<version>.json`, `diagnostics/<source>/<version>.json`. Immutable keys, hash content, write data before conditional pointer update (`retrievedAt` monotonic, reject older snapshot). A last-good pointer remains valid if any stage fails. Private S3 only. Source pointers and epoch strongly consistent for plan load and commit. Public endpoints return whitelisted fields, not presigned raw S3 links. Cache parsed immutable snapshots in Lambda memory keyed by version; TTL short for public HTTP response if needed. `DynamoRepository` uses low-level client for `transact_write_items` with `TypeSerializer`, convert floats safely to Decimal using strings and recursively normalize on output. Avoid expression reserved words via aliases. DDB transaction max 100 distinct items/4 MB; max 12 missions per plan. Do not target the same item twice (aggregate by shelter/volunteer/slot). Query pagination and bounded response; no full table scans.

### 4.1 Consistent planning snapshot and commit

Read `META` strongly consistent -> query operational entities strongly consistent (paginated) -> read source pointers -> read `META` and source pointers again; retry once if epoch/version changed, else 409 `SNAPSHOT_CHANGED`. Preview writing does not increment epoch (no resource state change). Plan generated with no external side effects. Capture same `asOf` for both algorithms; store IDs/versions, metrics and reasons. Approval requires same epoch, source versions, active preview, within validity and future slots; re-check constraints based on current `now` and current confirmed windows. Source pointer changes during approval caught by DynamoDB `ConditionCheck` on `SOURCE` items.

Commit all assignments or none. Build one transaction:

1. Update META `epoch=:expected`, increment once.
2. ConditionCheck source pointers (2 items, only when snapshot is used; fixture pointer also versioned).
3. Update each request condition `state=VERIFIED AND version=:v AND attribute_not_exists(missionId)` to `ASSIGNED` and set missionId.
4. Aggregate held delta per intake, conditional `version=:v`, `state=OPEN`, `endsAt`/`startsAt` valid, stored quota/held/arrived equal read values; ensure computed remaining >= aggregate; update held and version. Do not use unsupported arithmetic in condition; compare prior values and validate delta in Python.
5. Update slots condition `AVAILABLE AND version=:v`, set RESERVED + missionId. Check volunteer enabled and version once per volunteer, enforce daily slot cap counting RESERVED/COMPLETED. Epoch condition protects concurrent mutations. Duplicate same volunteer condition target aggregated.
6. Put mission with `attribute_not_exists(PK)`; plan update PREVIEW -> COMMITTED, condition expected status and expiry; put one audit event and idempotency record with condition not exists. Compute all mission IDs before transaction so replay deterministic.

Failure returns 409 `PLAN_STALE` or `CONFLICT`; no partial commit. If ambiguous timeout, retrieve idempotency record before retry; never blindly duplicate. Idempotency header required on all mutations; check same key/body digest/action, return original result or 409 `IDEMPOTENCY_MISMATCH`. For normal updates use conditional version and epoch. For transaction tests simulate two approvals against one slot/quota; exactly one succeeds. Source updates do not overwrite intake records.

## 5. State machines

### Request

```mermaid
stateDiagram-v2
  [*] --> REPORTED
  REPORTED --> VERIFIED: coordinator confirms consent / eligibility
  REPORTED --> CLOSED: duplicate / withdrawn / emergency referred
  VERIFIED --> ASSIGNED: atomic plan approval
  VERIFIED --> CLOSED: consent withdrawn / manual closure
  ASSIGNED --> VERIFIED: safe mission cancellation before pickup
  ASSIGNED --> IN_TRANSIT: pickup confirmed
  IN_TRANSIT --> RESOLVED: arrival acknowledged
  ASSIGNED --> CLOSED: consent withdrawn only after safe cancellation
```

No auto-close or auto-priority based on weather. Emergency reports aren't dispatched through the optimiser. `CLOSED` reason required. If consent withdrawn during transit, flag attention and human resolution, not unattended release. `RESOLVED` means reported arrival acknowledged in demo, not verified real-world rescue.

### Mission / slot / reservation coupling

| Action | Allowed from -> to | Who | Transaction effects |
|---|---|---|---|
| Approve preview | no mission -> HELD | coordinator | case ASSIGNED; held += party; slot RESERVED |
| Accept | HELD -> ACCEPTED | assigned volunteer | status/version/audit only |
| Depart | ACCEPTED -> EN_ROUTE | assigned volunteer | status/version/audit; block if attention pending, verify intake and slot |
| Pickup | EN_ROUTE -> PICKED_UP | assigned volunteer | case IN_TRANSIT; explicit consent & human confirmation; require no attention pending |
| Arrive | PICKED_UP -> ARRIVED | assigned operator or coordinator with acknowledgement | case RESOLVED; held -= party; arrived += party; slot COMPLETED |
| Cancel | HELD -> CANCELLED | coordinator | case VERIFIED (or CLOSED with reason); held -= party; slot AVAILABLE unless withdrawal requested or elapsed -> WITHDRAWN/COMPLETED |
| Cancel before pickup | ACCEPTED/EN_ROUTE -> CANCELLED | coordinator after safe-stop confirmation | same, require `safeStopConfirmed=true`; volunteer acknowledgement in demo human workflow |
| Escalate | any active state -> same state + attention | assigned volunteer/operator/coordinator | reason, timestamp, audit; no ledger release |
| Clear attention | active state -> same state | coordinator | only after explicit human resolution; block depart/pickup if resource invalid; cannot clear actual closure by flag alone |

`ARRIVED`, `CANCELLED` terminal. After pickup cancellation is forbidden; escalate to human coordination, retain quota/slot until resolution. An arrived intake count is not automatically reusable; operator closes/reconciles old window only when held=0, documents arrived reconciliation and creates fresh confirmed window. Quota update cannot go below held+arrived. Pausing intake prevents new commitments; existing missions not automatically cancelled. Closing with active holds sets PAUSED/attention first; finalize CLOSED only when held=0. Withdraw slot if AVAILABLE -> WITHDRAWN; if RESERVED set `withdrawRequested`, flag affected mission. If picked up, emergency human action only. One transaction per disruption with bounded active mission count; if >12 affected, pause resource first, derive attention from resource state on all reads, then flag in batches; hard action guards must check actual resource state, not only stored attention field. No expired DynamoDB TTL on active missions/intakes/slots. Show overdue holds in dashboard; review manually.

## 6. Service interfaces

```python
# Interfaces are illustrative signatures. Use dataclasses and dependency injection.
@dataclass(frozen=True)
class Principal:
    sub: str
    roles: frozenset[Role]
    workspace_id: str

class DynamoRepository:
    def get(self, pk: str, sk: str, *, consistent: bool = True): ...
    def query_prefix(self, pk: str, prefix: str, *, consistent: bool = True): ...
    def transact(self, operations, *, client_token=None): ...

class SnapshotRepository:
    def read_pointer(self, source: str): ...
    def read_snapshot(self, pointer): ...
    def publish(self, source: str, payload: dict, provenance: dict): ...

class PlanningService:
    def preview(self, actor: Principal, request_ids: list[str], now): ...
    def approve(self, actor: Principal, plan_id: str, expected_epoch: int,
                acknowledged_estimates: bool, idempotency_key: str): ...

class MissionService:
    def transition(self, actor: Principal, mission_id: str, action: str,
                   expected_version: int, payload: dict, idempotency_key: str): ...

class TravelProvider(Protocol):
    def estimate(self, origin, destination) -> TravelEstimate: ...
```

`RequestService`, `IntakeService`, `VolunteerService` implement validation, RBAC and transaction effects above. Pure domain functions: `can_transition`, `remaining_quota`, `slot_fits`, `need_compatible`, `source_freshness`, `cold_factor`. Inject `clock` and repository; no boto3 call in optimiser. HTTP dispatcher maps API Gateway `requestContext.http.method` + `routeKey` to handler; `pathParameters` validated. Use authorizer claims from `requestContext.authorizer.jwt.claims`, never decode an unverified browser token for authority. Validate `token_use=access`, correct client ID and expected issuer, group allowlist; parse group claim robustly per observed API Gateway format. Operator ownership from `OPERATOR#sub`, volunteer from actual sub. `COORDINATOR` may view and mutate demo entities only, `VOLUNTEER` sees own slots/missions, `OPERATOR` sees assigned shelters/intakes/missions. `REPORTER` can create own minimal report in future; P0 coordinator creates fictional reports. Do not support real public reports in hackathon. Public route does not read operational records unless returning anonymous demo aggregates explicitly permitted.

## 7. REST API contract (v1)

Base `/v1`. Success JSON `{ "data": ..., "meta": { "requestId": "...", "dataMode": "DEMO", "serverTime": "..." } }`. Errors `{ "error": { "code": "PLAN_STALE", "message": "...", "details": {} }, "meta": { "requestId": "..." } }`. HTTP 400 validation, 401 unauth, 403 role/ownership, 404 missing, 409 stale/invalid state/capacity/idempotency conflict, 429 rate limit, 503 source unavailable with retry suggestion. No stack traces. Use `Cache-Control: no-store` for operational/private responses; public snapshots short cache only. Body <=32 KiB, max 12 request IDs, reject unknown fields, limit strings, JSON content type. List response `items,nextCursor`; opaque base64 cursor bound to route/workspace, validated, no credentials. UI default page size 50; planner loads all bounded workspace inputs server-side. All mutation requests require `Idempotency-Key: <uuid>` and `expectedVersion` where applicable. Return current entity on success; 409 prompts refetch. Public routes never accept `workspaceId`.

| Method + path | Role | Body/query and response |
|---|---|---|
| GET `/health` | public | status, build revision, service name, no account details |
| GET `/catalog/shelters` | public | `q`, `district`, `limit`, `cursor`; permitted public fields, source timestamps, advisory estimate only |
| GET `/catalog/shelters/{id}` | public | public entry, source/detail URL, no private data |
| GET `/weather` | public | latest forecast, source/version/freshness, explicit synthetic fallback |
| GET `/showcase` | public | optional seeded safe aggregate, no exact request/volunteer pins or mutable public scenario |
| GET `/me` | authenticated | roles, own IDs and authorised shelter IDs |
| GET `/dashboard` | C | counts, recent events, status, private map data + epoch |
| GET `/requests` | C | filter by state, cursor |
| POST `/requests` | C | partySize, location, needTags, urgency, consent, DEMO only |
| POST `/requests/{id}/verify` | C | expectedVersion, confirmedUrgency, consentConfirmed=true; validate state |
| POST `/requests/{id}/close` | C | expectedVersion, reasonCode; no active mission |
| GET `/intakes` | C/O | role-filtered intake windows, source references |
| PUT `/intakes/{shelterId}` | C/O | expectedVersion (0 create), startsAt, endsAt, quota, eligibleNeedTags, allowsGeneral, confirmation=true; operator or coordinator verifies suitability |
| POST `/intakes/{shelterId}/state` | C/O | expectedVersion, action PAUSE/RESUME/CLOSE, reasonCode; flag disruptions |
| GET `/volunteers` | C | roster |
| PUT `/volunteers/{id}` | C / V own limited fields | expectedVersion, base, vehicleSeats, trainingTags (C only), maxSlotsPerDay, enabled (C only); no disabling active mission without attention |
| GET `/slots` | C/V | filter own/volunteerId, date |
| PUT `/slots/{volunteerId}` | C/V own | `startsAt`, `expectedVersion`, availability boolean; slot ID derived; no overlapping; withdrawals follow state guards |
| POST `/plans` | C | `requestIds` optional (select up to 12 verified), `acknowledgeEstimateMode` optional for preview; returns plan + baseline |
| GET `/plans/{id}` | C | preview, expiry, current stale flag |
| POST `/plans/{id}/approve` | C | `expectedEpoch`, `acknowledgedEstimates:true`, `acknowledgedWeatherUnknown` if needed; atomic transaction |
| GET `/missions` | C/V/O | filter role ownership, state, cursor |
| POST `/missions/{id}/transition` | C/V/O per action | expectedVersion, action ACCEPT/DEPART/PICKUP/ARRIVE/CANCEL/ESCALATE/CLEAR_ATTENTION, reasonCode, consentConfirmed/safeStopConfirmed as required |
| GET `/audit` | C | recent redacted events, cursor |
| POST `/missions/{id}/route` | C/V own (P1) | returns one on-demand Location route/ETA, never automatically changes plan; rate limit |
| GET/POST `/relief/...` | C/O (P1) | stock/needs and transaction handovers; define separately before build |

C=coordinator, V=volunteer, O=operator. Internal CLI seed/publish/invoke only; no public reset or mutation bypass. For admin demo reset use separate operator script with explicit confirm and workspace check. API Gateway route definitions include every path exactly. If role switching for video, use distinct authenticated browser profiles; don't implement arbitrary impersonation.

## 8. Optimiser implementation contract

### 8.1 Types and constraints

`PlanningInput`: `requests`, `intakes`, `catalog`, `volunteers`, `slots`, `existingMissions`, `forecast`, `asOf`, `epoch`, source versions, `config`. `Option`: `requestId,intakeId,shelterId,volunteerId,slotId,partySize,urgency,pickupAt,arrivalAt,finishAt,distanceM,travelMin,waitMin,coldLoad,weatherUnknown,estimateKind`. `PlanResult`: options, unassigned `{requestId,partySize,reasonCodes[]}`, metrics, `solverStatus=EXHAUSTED_RETAINED_SET/TIME_LIMIT`, `nodesVisited`, `elapsedMs`, `candidateTruncated`.

For each verified request with consent and no mission, generate eligible intake windows then slots. Filter unknown coords/status/purpose unless operator has manually confirmed relevant suitability (active status still required for official shelter). Synthetic fallback explicitly active. Check startsAt >= asOf+2min buffer, slot available, volunteer enabled, seats >= party, volunteer training constraints, remaining quota, need tags, max slots/day considering existing commitments. Intake must be confirmed and window contain arrival time; planned arrival <= intake endsAt with small 5-minute buffer. Return to base by slot end. Only one mission per slot; round-trip conservative estimate. Compute leg lengths using Haversine (R=6371km), road factor 1.3, velocity 20 km/h; integer minutes ceil, distance metres rounded. pickupAt = slot start + base-to-pickup leg; arrivalAt = pickupAt + 10 min pickup + pickup-to-shelter leg; finishAt = arrivalAt + 10 min drop-off + return leg. `waitMin=max(0,pickupAt-asOf)`; cold load at pickup and drop-off using nearest forecast cell/hour, 10min each × cold factor. For unknown forecast, use fixed labelled conservative penalty (e.g. 10 degree-min per outdoor minute) only for ranking, report actual exposure metric null/unknown for affected options. No claim of clinical validity.

Candidate pruning: for each request, retain nearest 5 eligible intakes by distance (or all <=5) and at most 40 feasible options sorted by estimated wait, travel, then stable IDs; keep at least one option per eligible retained shelter where available to preserve diversity. If truncation occurred, record it; no global-optimal claim. Baseline and search consume exactly same retained options. Cases excluded because input limit must be reported separately, not invisible. Prioritise up to 12 requests by urgency, age, stable ID; show omitted count in UI. Cap input workspace e.g. 50 waiting requests, 40 volunteers, 200 slots; return explicit limit message if exceeded, not silent truncation. Schedule grid generated client and validated server.

### 8.2 Objective and deterministic search

Lexicographically compare tuples `(highPersons,normalPersons,lowPersons,-cost,-tieBreak)` (last implemented via stable sorted assignment IDs, prefer lexicographically smaller). `cost = sum(2*travelMin + waitMin + round(coldLoad/10)) + 10*sum_v(newSlots_v^2 + 2*existingSlots_v*newSlots_v)`; units are weighted planning points, tunable, display raw metrics separately. Objective prioritises people, not group count; explain tradeoff. Use integer values. No person-level scoring beyond confirmed priority. Fairness is duty-slot balancing, not a claim of fair resource distribution.

Greedy baseline: same requests sorted HIGH->NORMAL->LOW, createdAt, stable ID. For each choose feasible option minimising pickup-to-shelter distance then earliest pickup, stable IDs, reserve resources in memory. This reflects nearest eligible shelter heuristic. Search starts with greedy incumbent (never returns worse objective under same candidates). Sort cases by urgency then constrainedness (# options), age, ID. DFS branches feasible options sorted by marginal cost then skip. Maintain residual quota, used slots, volunteer daily count, tuple totals. Undo state after recursion. Prune using optimistic upper bound on remaining persons by tier (ignores conflicts, safe upper bound), only prune when bound lexicographically below incumbent; if equal, cost lower-bound pruning only if mathematically valid (nonnegative incremental costs). Use `time.monotonic()` budget 1500 ms and node cap e.g. 100k; if exhausted return best valid incumbent; if all retained branches explored label `EXHAUSTED_RETAINED_SET`. Always call independent validator against original inputs. If invalid, log and return error rather than unsafe plan. No external API calls in solver; optional P1 road route after assignment.

```python
def optimize(inp):
    candidates, exclusions = build_candidates(inp)
    incumbent = greedy(inp, candidates)
    state = ResidualResources.from_input(inp)
    search_dfs(order_cases(candidates), 0, state, [], incumbent, deadline)
    validate_plan(inp, incumbent.assignments)  # independently recompute constraints
    return build_result(inp, incumbent, exclusions)
```

`validate_plan` must recompute quota aggregate, unique cases/slots, eligibility, time bounds, route/seat constraints, volunteer day limit and fixed missions; do not just check candidate membership. `evaluate` for both results returns planned persons by tier, groups, total distanceKm, travelMin, waitMin, modelled exposure proxy/null, volunteer new slots and imbalance, score, unknown count. Exclusion reason taxonomy: `NO_CONFIRMED_INTAKE`, `NO_ELIGIBLE_SHELTER`, `NO_COORDINATES`, `NO_VEHICLE_CAPACITY`, `NO_AVAILABLE_SLOT`, `SHIFT_OR_INTAKE_WINDOW`, `QUOTA_COMPETITION`, `RESOURCE_COMPETITION`, `REVIEW_REQUIRED`, `INPUT_LIMIT`, `ALREADY_ASSIGNED`. Distinguish no feasible candidate from feasible but not selected. Do not assert counterfactual exact causes for skipped groups; report resource competition and candidate count.

### 8.3 Crafted counterexample fixture

At time T, two future slots with capable volunteers, two verified equal-priority groups A and B, each size 2. S1 quota=2, S2 quota=2; both allow GENERAL, only S1 has STEP_FREE. A general and nearer S1; B requires STEP_FREE and only S1 eligible. Greedy A->S1 leaves B unassigned; search A->S2, B->S1, 4 vs 2 persons planned. Ensure both feasible in slot windows, volunteer seats/training and travel times. Use identical synthetic inputs, not a real accessibility claim. Add another fixture where everyone served but route cost differs and a closure fixture where preserving fixed PICKED_UP mission matters. Include random small cases and brute force oracle to validate search on uncapped tiny candidates.

## 9. Ingestion implementation

`FetchClient.get(url, maxBytes, timeout)` only allowlisted hosts, HTTPS, bounded redirect validation, user agent identifying prototype and contact as appropriate, no credential/cookie harvesting. Cap 5 MB HTML/JSON, 15s timeout, retry only transient failures with bounded exponential backoff, respect `Retry-After`. Disable recurring schedules until permission. Do not fetch detail page for every row automatically; pilot enrichment manually bounded and reviewed.

`DusibParser.parse(html, fetchedAt)` uses BeautifulSoup `html.parser` and actual header inspection. Choose outer report table with NS Code/Capacity/Location and two-level date/day/night headers; only direct row cells (exclude nested contact tables). Normalize NBSP, leading zeros, integer capacity, dates; identify data row by NS code + serial + capacity/unknown. Skip category, total, summer aggregate rows based on explicit observed markup, retain category metadata and all valid actual shelter rows including specialised/inactive marked unknown. Extract shelter name from main anchor excluding detail link; use `urljoin` only same permitted host/path, parse detail URL from actual href, preserve `nsCode` separate from `nsid`. Handle `rowspan`/`colspan` correctly; pair day/night per date using header structure, not trailing index guesses. `NA`, blank, dash -> null; numeric zero -> 0; latest non-null night may precede newest date, display date explicitly. If occupancy > capacity flag anomaly, don't invent vacancy. Parse update line and local dates with `ZoneInfo('Asia/Kolkata')`. Validate unique codes, date ordering, header mapping, row counts vs last-good (e.g. reject unexpectedly >30% loss unless reviewed), source date not implausible. Fail closed on schema drift; diagnostics include counts and skipped reasons, no contact fields. A parser regression fixture must replicate nested table, totals, missing values, leading zeros using original fabricated data. Raw official HTML never enters public repo.

`DetailEnricher` extracts status, purpose, type, district from actual label/value table; don't assume coordinates in HTML. Inspect map embed metadata only if permitted; otherwise use Amazon Location `geo-places.Geocode(QueryText=..., IntendedUse='Storage', MaxResults=...)` after checking SDK shape, filter/review Delhi result and match quality. Don't store raw provider result if unnecessary. `coordinates.quality=REVIEWED/APPROXIMATE/UNKNOWN`; matching only REVIEWED. Geocoding queue capped to pilot count, record source and review. If unavailable, use fictional fallback coordinates and label as such. Persist a private reviewed enrichment overlay keyed by shelterId, merge with new snapshots; source change invalidates incompatible reviewed address.

`WeatherParser` checks `hourly.time` and all requested arrays same length, finite values or null, units °C/km/h, timezone exact, valid timestamps. Convert naive IST timestamps to UTC explicitly, select current and future forecast with freshness. Never parse local timestamps as UTC. If request fails keep old data, report source status; synthetic fallback separate from last-good real forecast. Schedule handlers return diagnostics (count, version, status) and throw on actual failure for CloudWatch alarm. No raw sensitive payloads in logs.

## 10. Frontend state and component responsibilities

Global state only auth session, runtime config and UI preferences (language, map layers, selected time). TanStack Query owns remote state; no duplicate Redux store. Query keys `['catalog',filters]`, `['weather']`, `['dashboard']`, `['requests',filters]`, `['intakes']`, `['slots',volId,date]`, `['missions',role,filters]`, `['plan',id]`. Invalidate affected queries after mutation; refetch dashboard/mission every 15–30s only when visible; no fast poll. Clear private cache on logout and role change. Use explicit `fetch` timeout and error surface; don't auto-retry mutation without same idempotency key. Render skeleton/empty/error/data state. Avoid optimistic capacity mutations: server acknowledgement required.

| Screen/component | Contract |
|---|---|
| `AuthProvider` | OIDC PKCE, callback root URL, session storage for token library state, access token via API client, signout clears cache, no token in logs |
| `DelhiMap` | MapLibre AWS style; separate GeoJSON sources for public shelters and authorised requests/volunteers/missions; toggles, marker legend and keyboard-accessible companion list; approximate route dashed line, no real beneficiary pins publicly |
| `WeatherTimeline` | 24h IST chart of apparent/actual temperature, slider selected time, source/update label, unknown/stale warning |
| `CapacityBar` | Distinguish historical occupancy (advisory) vs operational quota held/arrived/remaining; show unknown; never merge bars misleadingly |
| `RequestForm` | click map or manual coordinate, party size, need tags, consent, urgency; no names/photos/phone; demo warning; client validation mirrors server |
| `IntakeEditor` | confirmed window, quota and need tags; reject below held+arrived; pause/close dialog explains impact |
| `SlotGrid` | 90-min IST slots, available/reserved/withdrawn/completed; max daily slots, seat/training and withdraw action; show existing commitments |
| `Planner` | select requests, run compare, display baseline/proposed counts and cost/exposure, explain eligibility, reasons, expiry countdown, stale warning; approve modal requires acknowledgement; if 409 discard preview/refetch |
| `MissionStepper` | permitted actions by state/role; render attention banner; confirmation dialog for pickup/arrival/safe stop; disable actions while pending |
| `VolunteerHome` | own slots/missions only; compact mobile-first cards, ETA proxy, weather note, escalation and withdrawal |
| `OperatorHome` | own shelter only, intake status, held/arrived counters, incoming groups and arrival acknowledgement |
| `DemoControls` | private links to documented scenario workflow; no real notifications, no public reset; reset via CLI only |

Visual system: 12-col desktop, mobile stacked cards, status chips with label + icon, consistent source badges `Official report`, `Forecast`, `Synthetic demo`, `Operator-confirmed demo`, `Unknown/stale`. Header always shows `DEMO — no real rescue dispatch`. Accessible form labels, focus trap for dialogs, visible focus, aria-live for async errors, reduced motion. Source details accessible by click. Map failure must not block directory or planning.

## 11. Test matrix and definition of done

| Layer | Required tests |
|---|---|
| Parser | two-level date headers, nested contact cells, leading zeros, NA vs zero, totals skipped, missing header, malformed dates, schema drift, source fallback |
| Weather | timezone conversion, null arrays, mismatched lengths, stale data, unknown exposure |
| Optimiser | counterexample 4 vs 2, no group split, capacity/seat/tag/shift constraints, fixed commitments, expired intake, deterministic tie, time budget, brute-force tiny oracle, search objective >= greedy |
| Transaction | duplicate approval, concurrent same quota/slot, idempotency same/different body, stale epoch/source/expiry, arrival ledger, cancel release exactly once, no post-pickup release |
| Auth | public route no private fields, expired/bad token blocked by gateway, access token vs ID token, group checks, volunteer/operator cross-ownership denied, no live mode |
| UI | responsive views, empty/error states, stale preview handling, mutation failure, map fallback, source labels, signout clears private cache |
| AWS smoke | HTTPS site, health, catalogue/weather source versions, CloudWatch logs, Cognito login, full synthetic scenario via real API, DynamoDB transaction persistence after refresh |

Use unit `MemoryRepository` to test domain, not as sole proof of DynamoDB semantics. Moto may not faithfully emulate all transaction behaviours; perform actual cloud integration tests on demo workspace, no real data. CDK tests assert private buckets, authorizer routes, log retention, schedule state, Lambda env and IAM. Benchmark script prints JSON/CSV computed metrics, seed, runtime, source and solver quality; no fabricated claims. Ensure package and tests runnable from README. Final acceptance: all P0 features demonstrated, actual deployment, no secrets/raw scraped data in repo, public/unlisted <3min video, short write-up and source/AI-tool credits. P1 may be omitted; list honest limitations.

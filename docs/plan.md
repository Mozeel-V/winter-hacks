# WarmNet + WinterShift — High-level product and architecture plan

**Version:** 1.0 · 19 December 2026 · Winter Hacks 2026  
**Companion specifications:** `low_level_plan.md` (implementation contracts), `steps.md` (execution runbook).  
**Target:** a working, AWS-deployed Delhi winter-relief operations web application, not a slideware concept or an AI chatbot.

## 1. Product thesis

> Every cold night, relief teams have to decide whom to help, where to take them, which volunteers can safely respond, and how to react when beds or volunteers become unavailable. WarmNet turns fragmented shelter reports, weather forecasts and field updates into one coordinated, explainable action plan.

**WarmNet** handles shelter discovery, requests, bed allocation, outreach dispatch, tracking, and relief demand. **WinterShift** is its integrated volunteer scheduling and workload/exposure optimisation module. It is not a separate product. Delhi is the pilot because DUSIB publishes shelter occupancy and operates a winter rescue programme. WarmNet complements the official Rain Basera app; it is not an official DUSIB system, does not replace emergency responders, and has no existing partnership unless independently secured.

### Users and jobs to be done

| User | Problem | Primary workflow |
|---|---|---|
| NGO relief coordinator | Fragmented requests, uncertain beds, limited teams | Monitor city, review reports, confirm resources, optimise, approve, replan |
| Field volunteer / driver | Conflicting pickups, unclear destination and shift | Set availability, see assigned mission and destination, accept and update progress |
| Shelter operator | Uncertain incoming demand / capacity | Confirm an operational intake quota, view incoming groups, acknowledge arrivals, close intake |
| Resident / outreach reporter | Doesn't know where to seek help | Find public shelter information, contact official services, share a consent-based request with an authorised team |
| Judge / evaluator | Needs to understand the solution quickly | Open read-only showcase and watch a real AWS-backed synthetic operational scenario |

The beneficiary need not have a smartphone or account. Outreach workers can enter a minimal, consent-based report. Provide public shelter addresses, language-friendly instructions and an official helpline link. Do not publish exact beneficiary locations or volunteer locations.

## 2. Requirements and scope

The plan specifies the full product shape while protecting the hackathon's critical path. **P0 is mandatory for submission; P1 only after P0 is working on AWS; P2 is future work.** Default implementation is one Delhi demo workspace, one responsive web app, synthetic operational actors, real source-linked shelter/weather data when retrieval and usage are permitted. No real transport dispatch in the hackathon.

| ID | Priority | Feature / acceptance |
|---|---|---|
| F01 | P0 | Official shelter catalogue with source, NS code, location, capacity, historical night occupancy, report date and freshness; missing values are unknown, never zero |
| F02 | P0 | Map and searchable shelter directory, status/purpose/accessibility filters, detail panel, map/list fallback; no unverified shelter eligibility claims |
| F03 | P0 | Weather intelligence: hourly temperature, apparent temperature, wind, precipitation, cold exposure indicator; chart and forecast time slider, clear model timestamp |
| F04 | P0 | Coordinator report inbox with consent, party size, approximate/private location, requested needs, self-reported urgency, assignment status; verify/reject/close |
| F05 | P0 | Volunteer profiles and WinterShift availability: 90-minute slot selection, capacity, training tags, base, shift limits and workload; mobile-friendly mission list |
| F06 | P0 | Shelter intake confirmation: staff enter a separate confirmed intake quota with expiry and supported needs, see held/arrived counts, pause intake |
| F07 | P0 | Optimisation preview: eligible shelter + volunteer + slot assignments, reasons for exclusions, unassigned groups, greedy baseline, comparable metrics |
| F08 | P0 | Coordinator approval atomically holds beds, volunteer slots and cases; mission accept, depart, pickup, arrive, cancel (with state-aware rules) |
| F09 | P0 | Disruption workflow: volunteer withdrawal or shelter closure flags affected missions and allows safe manual release/replan of not-yet-picked-up groups; preserve active pickups |
| F10 | P0 | Authenticated roles, isolated demo data, structured audit trail, timestamps, accessibility, loading/error/empty states; AWS deployment and demo video |
| F11 | P1 | Relief stock: blankets/clothing needs by shelter, inventory, allocation and handover; don't implement a second marketplace |
| F12 | P1 | Road routing and travel estimates with Amazon Location, on-demand directions for chosen mission, optional verified low-cost route matrix |
| F13 | P1 | Hindi UI dictionary for citizen/volunteer essential labels, installable PWA, in-app reminders, printable summary |
| F14 | P1 | Weather-aware proactive outreach zones using aggregate authorised report counts and apparent temperature; no claims about actual homeless population distribution |
| F15 | P2 | Verified organisation onboarding, multiple workspaces, partner API agreements, approved live data ingestion, verified phone/SMS alerts, human escalations, multi-trip vehicle routing and safe offline sync |

### Non-goals

- No LLM for choosing whom to help, medical triage, or deciding whether a shelter is eligible. No mandatory Bedrock usage; cloud services already solve the real problem. Do not add decorative AI.
- No automatic emergency calls, SMS, NGO messages, live bookings, or claims of available government beds from yesterday's occupancy. No scraping behind logins or bypassing access controls.
- No facial recognition, names, Aadhaar, health diagnoses, biometrics, public photos, continuous tracking or individual-level public heatmaps. Do not collect beneficiary data merely for the demo.
- No Kubernetes, RDS, VPC/NAT, expensive model training, or separate mobile native app for the sprint.

## 3. Product experience

### Information architecture

- **Public:** home, shelter directory and detail, how to get help, source/provenance, read-only showcase (optional if time permits; if absent video is self-contained). Official DUSIB shelter control room is listed as 14461 on its public page; link to the source and verify before publishing. For immediate danger direct the user to official emergency services, not this prototype.
- **Coordinator:** dashboard/map, requests, shelters/intake, WinterShift roster, optimiser, missions, audit, relief (P1), demo controls (private).
- **Volunteer:** My shifts, My missions, mission details, status actions, withdrawal and escalation, weather advisory.
- **Shelter operator:** intake quota, service eligibility, incoming/arrived groups, closure/escalation, relief needs (P1).

Desktop: left navigation, top source/freshness status, map and split-side panel, KPI cards, filterable table. Mobile: bottom or compact navigation, list-first presentation, large action targets, simple status steps. Use calm navy/slate and warm amber accents; red only for urgent escalation or errors; text/icons alongside colour. Contrast, keyboard navigation, ARIA labels and responsive map fallback matter. Never use decorative graphs to imply unsupported precision.

### Hero workflow for the three-minute demo

1. Coordinator opens a real AWS-hosted dashboard. Delhi shelter points and occupancy source/date visible; weather chart highlights the upcoming colder hours. Demo banner clearly distinguishes synthetic requests/volunteers/quota from actual public data.
2. Enter or open 5–8 fictional requests, some larger parties, mixed eligibility and urgency. A few volunteer slots and confirmed simulated shelter quotas create a realistic constrained allocation problem.
3. Run **Compare plans**. Show greedy versus optimiser on identical inputs, persons planned, unassigned, estimated travel minutes and volunteer cold-load proxy. Explain one group placed slightly farther away to preserve a scarce accessible intake slot for another group. No fabricated improvement; use actual computed metrics.
4. Approve proposed missions. Switch to volunteer view: accept a mission and update progress. Show operator view: held beds and arrival acknowledgement.
5. Withdraw a different volunteer or pause intake at a shelter before pickup. Show stale-plan warning and affected mission flag, release affected holds with coordinator review, then re-optimise while preserving ongoing missions. Show new feasible plan or explicit unmet demand.
6. Close with AWS CloudWatch logs / Lambda invocation, DynamoDB state or AWS console and architecture. Ensure demo duration < 3 minutes and video shows every claimed core feature.

## 4. Architecture decisions

**Decision:** serverless modular monolith for the transactional API, independent scheduled ingestion and optimisation logic modules. One CloudFormation stack managed through AWS CDK v2 (TypeScript). Keep cloud deployment simple; no Docker required for pure-Python dependencies. Use a separate Lambda for ingestion, a separate Lambda for weather, and one API Lambda for synchronous planning and state transitions. Add a worker/SQS only after load justifies it. All application compute, storage, identity, hosting, map services and scheduling run on AWS; official shelter HTML and Open-Meteo are external **data sources**, not third-party app hosting. No Firebase/Supabase/Vercel or externally hosted inference.

```mermaid
flowchart TB
  U[Browser / mobile PWA] --> CF[CloudFront HTTPS]
  CF --> FE[Private S3 frontend bucket / OAC]
  U --> AUTH[Cognito user pool / managed login + PKCE]
  U --> API[API Gateway HTTP API / JWT authorizer]
  U --> MAP[Amazon Location Maps v2 / restricted map key]
  API --> APP[Lambda API / Python]
  APP --> DDB[(DynamoDB operational table)]
  APP --> STORE[(Private S3 snapshots)]
  APP --> LOC[Amazon Location Places / Routes, optional]
  EB[EventBridge schedules] --> ING[Lambda shelter ingestion]
  EB --> WEA[Lambda weather ingestion]
  ING --> DUSIB[Public DUSIB report]
  WEA --> OM[Open-Meteo forecast feed]
  ING --> STORE
  WEA --> STORE
  ING --> DDB
  WEA --> DDB
  APP --> CW[CloudWatch logs / metrics / alarms]
  ING --> CW
  WEA --> CW
```

### Technology stack and rationale

| Layer | Choice | Why |
|---|---|---|
| Frontend | React + TypeScript + Vite, React Router (HashRouter), Tailwind CSS, TanStack Query, Zod, Recharts, Lucide | Fast development and deployable static SPA; consistent typed contracts and status handling |
| Mapping | MapLibre GL JS + Amazon Location Maps v2 | AWS-hosted basemap; GeoJSON overlay for shelters, weather zones, authorised missions |
| Identity | Cognito User Pool, public OAuth app client, authorization code + PKCE, `oidc-client-ts` or `react-oidc-context` | Managed login, access tokens, role groups, no password storage in app |
| API | API Gateway HTTP API v2 + Python 3.12 Lambda | Secure public/private routes, serverless, simple single REST-style dispatcher |
| Domain / validation | Python dataclasses, enums, explicit validators (no heavy web framework) | Small Lambda bundle, straightforward unit tests and pure deterministic optimiser |
| Persistence | DynamoDB on-demand, transactions and optimistic versions | Atomic case/bed/slot reservation, low operational overhead |
| Raw/source snapshots | Private S3 with versioning/lifecycle | Reproducible data provenance, atomic pointer publication, ingest diagnostics |
| Scheduling | EventBridge scheduled rules (hourly weather, 6-hour shelter sync; disabled until permissions and terms verified) | Automated source refresh independent of frontend traffic |
| AWS SDK | boto3/botocore packaged together and pinned | Avoid stale runtime SDK models, use Location V2 `geo-places`, `geo-routes` where needed |
| IaC | AWS CDK v2 / TypeScript + CloudFormation | Reproducible stack, IAM, outputs, easy deployment by coding agent |
| Testing | pytest, Vitest, React Testing Library, optional Playwright; synthetic fixtures | Test domain invariants, UI, end-to-end scenario and cloud smoke tests |
| Observability | CloudWatch structured logs, error/throttle/alarm counters, short retention | Demonstrate AWS usage and detect failures without recording sensitive fields |

Preferred region `ap-south-1` (Mumbai). Verify service access in the actual AWS account before coding deep integrations. CloudFront is global. Use one region for all regional resources. AWS Builder Center identity is not a deployable AWS account. Free-account-plan feature availability varies; verify actual account entitlements, do not silently upgrade billing. If Location is blocked, still deploy AWS app with list view and local SVG coordinate plot, no third-party map backend. If Cognito or CloudFront is blocked, fix account access first; AWS Amplify Hosting is an optional static-hosting substitution with updated CORS and redirect URLs, not a parallel architecture.

## 5. Data intelligence and provenance

### 5.1 DUSIB public shelter data

- Directory and official control room: https://delhishelterboard.in/main/?page_id=3346
- Report: https://www.delhishelterboard.in/occupancy-report/
- Sample detail page linked from report: https://www.delhishelterboard.in/occupancy-report/ns-detail.php?nsid=1

Verified on 19 December 2026: report contains NS code (e.g. `001`), shelter location, capacity, dated day/night pairs, a report update timestamp and links to shelter detail pages. Sample detail page includes status, purpose, type and district. Map section exists but a usable latitude/longitude API is **not** confirmed. No documented machine-readable API/download was established. The runbook gives HTML retrieval/inspection and a parser strategy; implementation must inspect actual markup rather than assume CSS selectors. The source is copyrighted; public access is not proof of a redistribution licence. Check terms/robots and obtain approval when required; avoid bulk mirroring and personal contact details. If permitted, fetch conservatively and keep raw data private. Publish only permitted minimal factual metadata and source links; otherwise use a small manually created synthetic catalogue with an explicit label and a link out to the official source. No bypasses.

**Three separate layers of truth:**

1. `ShelterCatalog`: official identity, reported capacity, reported day/night occupancy and timestamp; source-derived, may be stale, missing or specialised.
2. `ShelterIntake`: coordinator/operator's separately confirmed quota of *additional* people accepted for a specific intake window and need tags. Never populate from historical vacancies automatically.
3. `Reservations`: held and arrived counts against that quota; our operational ledger, not official shelter occupancy.

Historical vacancy estimate `max(0, capacity - reportedNightOccupancy)` is labelled advisory and suppressed when missing or invalid. It is never `availableBeds`. A stale/missing official report may still be browsed, but matching requires a current confirmed intake quota, known location, eligible party and not-paused state. Specialised shelters, unknown purpose, unverified accessibility or missing status default to excluded unless a human verifies relevant eligibility. Don't treat all beds as interchangeable.

Ingest HTML into a timestamped private S3 raw object (short lifecycle); normalise to JSON immutable snapshot; validate count, uniqueness, dates, nulls, capacity and provenance; write new pointer in DynamoDB only after full validation. Keep previous valid snapshot on failure. Detail enrichment limited to selected pilot shelters (8–15) with explicit permission, throttled and cached, not a mass crawl. Geocode only verified public addresses using Amazon Location Places V2 with `IntendedUse=Storage` if keeping coordinates, subject to pricing/terms; manually review ambiguous results and retain coordinate provenance. Leave missing pins unmapped. Keep raw data, geocodes requiring restrictions, and secrets out of public Git.

### 5.2 Forecast and exposure model

Open-Meteo forecast API (`https://api.open-meteo.com/v1/forecast`) provides hourly `temperature_2m`, `apparent_temperature`, `wind_speed_10m`, `relative_humidity_2m`, `precipitation_probability`, `weather_code`; use `timezone=Asia/Kolkata`, `forecast_days=2`. Request Delhi centre initially (28.6139, 77.2090); expand to a small fixed grid only if useful. Include source attribution and distinguish forecast from measured conditions. Cache latest snapshot on AWS, refresh hourly; show retrieved and forecast-valid times. See https://open-meteo.com/en/docs and https://open-meteo.com/en/terms. If non-commercial free usage is not applicable, use properly licensed feed or clearly marked synthetic fixture; no paid account without user consent. Open-Meteo is an external feed, not application infrastructure.

Demo cold-load heuristic, not a medical risk score or an IMD cold-wave declaration: `coldFactor = max(0, 12 - apparentTempC)` and `exposureProxy = outdoorMinutes * coldFactor` (degree-minutes). The 12°C reference is a tunable planning parameter, not a clinical cutoff; show it in the UI and do not recommend unsafe activity. Weather stale > 3h or missing forecast marks the exposure metric unknown; scheduling still respects human-approved availability, but don't silently replace missing temperatures with zero risk. For preview only, use a labelled fixed conservative penalty and require coordinator acknowledgement before approval. No volunteer assignment should override their availability, opt-out or explicit maximum duty constraints. Urgent requests remain high priority regardless of weather.

### 5.3 Synthetic demo dataset

Fictional request IDs, no names, artificial map positions around public landmarks, invented volunteer bases and capacities, mock operator intake quotas. Use deterministic seed and explicit `dataMode=DEMO`. Keep demo operations isolated from any future live workspace; no external notifications. Avoid placing pins at actual private homes. UI banner and demo video disclose this. Public directory can show permitted actual official data separately with `source=OFFICIAL`; demo scenario may reference 8–15 verified public shelter points with invented operational quotas explicitly marked. If source data is unavailable use entirely fictional shelters, not misleading near-real substitutes.

## 6. Optimisation and WinterShift

### Problem definition

Input: verified groups requesting shelter and consenting to assistance, party size, need tags, human-confirmed urgency, location; current operator intake quotas and eligibility; volunteers with training, approved slots, base, vehicle capacity, max assignments; forecast and travel estimates. Each mission is one pickup group -> one eligible shelter -> return to base, occupying one 90-minute slot. A party is never split in MVP. No concurrent missions per volunteer. This conservative one-mission-per-slot model is a scope choice, not multi-stop vehicle routing. Later implement dynamic routing with actual shifts and locations.

Hard constraints:

- Each request gets at most one mission, only if verified, consented, waiting and not already reserved.
- Whole party fits a shelter quota and transport seat capacity; eligibility and relevant accessibility verified by operator.
- Slot inside volunteer availability, starts in future, fits estimated round trip + pickup/drop-off buffers, ends before intake closes, meets maximum shift count; existing commitments fixed.
- No closed/paused/expired intake, missing required tags or unknown routing coordinates. If road routing unavailable, estimated travel is a labelled proxy only; human review required.
- Never automatically reassign after pickup or treat an emergency as a normal shelter request. Escalate human-reviewed emergencies to official services.

Soft objective (lexicographic): maximise assisted persons in urgency order (HIGH, NORMAL, LOW); then minimise estimated travel, time to pickup, exposure and imbalance. Keep hard constraints separate from score. Show objective and reasons in plain language; avoid black-box AI. Urgency is coordinator-confirmed, not inferred medical vulnerability.

### Implementation choice

Pure Python deterministic bounded branch-and-bound over feasible `(request, shelter, volunteer, slot)` options for small scenario, greedy feasible incumbent, stable ID tie-breaking. Candidate pruning (nearest eligible shelters and available slots) is heuristic; do not claim global optimality outside retained candidates. For larger cases return best feasible result before deadline; distinguish search exhausted vs time-limited. Add optional stronger solver later, not required for AWS runtime. Compare to deterministic greedy nearest feasible allocation using identical inputs, candidate set and hard constraints. Report metrics calculated from output, not hand-picked marketing values. Validate every plan independently before showing or committing.

Travel P0: Haversine distance × configurable road factor (default 1.3), estimated 20 km/h, 10 min pickup + 10 min drop-off. Explicitly approximate, not navigation. Volunteers use approved transport in demo only. P1: Amazon Location Routes V2 on-demand selected mission road geometry and ETA; inspect quotas/pricing and data retention before caching. Do not block plan on external calls. For travel-time improvement comparisons use same estimator in both algorithms.

### Dynamic replanning

Preview is read-only, versioned by operational epoch and source snapshot versions. Approving it atomically reserves quota and slots. Changes to intake or availability invalidate previews and flag affected committed missions. Coordinator reviews unstarted missions, releases them and requests a new preview. Accepted/en-route missions require human confirmation that they can stop; after pickup never release automatically. Arrival consumes quota until operator reconciles the intake window; do not free beds on arrival. Existing unaffected assignments are preserved and factored into residual capacity. UI shows unassigned demand instead of overbooking.

## 7. AWS implementation and security

- CloudFront + private encrypted S3 frontend with OAC, no public bucket, HTTPS only. HashRouter avoids SPA rewrite issues. No custom domain required.
- API Gateway explicit public read routes, JWT protected operations, CORS restricted to CloudFront URL and local dev. Cognito group and resource ownership verified server-side; public SPA client has no secret, access tokens not ID tokens for API authorization. Group claims not user input. Disable self-signup for internal roles. No long-lived AWS credentials in frontend.
- Map key is intentionally browser-visible and **map-only**, domain/referrer-restricted, expiration configured, never use places/routes write privileges in key. Server calls signed via IAM. Rotate after event. Use runtime config rather than committing account-specific values.
- DynamoDB encryption and point-in-time recovery where available; atomic conditional transactions for workflow. S3 versioning, lifecycle, encryption, public access block. Scoped least-privilege Lambda roles, no wildcards except documented provider scope; IAM for infrastructure separate from application roles. No sensitive fields in logs.
- Use a single private demo workspace and named demo users. Public routes return only catalogue fields and safe aggregate showcase; never expose mutation endpoints without JWT. Real organisation onboarding and multi-tenant pilot require additional controls and consent review; keep real dispatch disabled (`ALLOW_LIVE_OPERATIONS=false`).
- API rate limits and bounded body size, allowlisted enums, validated coordinates, no free-form sensitive data. No URL fetch from user input; fixed ingestion hosts. Budget alerts (not hard caps), Lambda concurrency caps and route/geocode caps. No costly always-on resources.
- Schedule retries with bounded backoff. Source failure retains last-good snapshot and shows age; AWS errors use structured request IDs. Avoid automated notifications to real people. Audit actions with actor sub and entity ID, not exact beneficiary coordinates.

## 8. Measurement and judging

| Metric | Definition |
|---|---|
| Persons planned | Sum of party sizes for feasible planned missions (not people actually rescued) |
| Priority service | Persons planned per urgency tier / eligible waiting persons |
| Unassigned persons | Eligible waiting persons not allocated; reason breakdown |
| Travel proxy | Sum of base -> pickup -> shelter -> base estimated distance/minutes |
| Cold exposure proxy | Sum of modelled outdoor pickup/drop-off degree-minutes; unknown forecast labelled |
| Volunteer workload | Slots used per volunteer, max and dispersion; no medical interpretation |
| Plan feasibility | Zero violated hard constraints; independent validator |
| Plan latency | Wall-clock execution and result quality flag |
| Transaction integrity | No double-booked slot, duplicate assignment or over-held confirmed quota under concurrency |
| Usability | Task completion feedback from consenting testers; report sample size, no claim of field deployment |

Compare 3+ deterministic fixtures including a crafted greedy counterexample, random seeded test, and closure case. For percentage reduction use `(baseline - proposed)/baseline` only for nonzero baseline; don't compare cost without showing people served. Distinguish simulation results from real-world impact. A working system and honest evidence score better than unsupported impact claims.

| Official judging area | Evidence to demonstrate |
|---|---|
| Idea and impact | Cold-night coordinator bottleneck; real source and clear intended beneficiary |
| Built on AWS | Live CloudFront/API/Lambda/DynamoDB/Location/weather schedule; AWS console evidence |
| Design and usability | One coherent map-based workflow and role-specific views |
| Execution | Validated optimiser, transactional approval, disruption handling, deployable repo |
| Demo | One short story with computed before/after metrics and visible caveats |

## 9. Delivery priorities and cost

Build P0 thin vertical slice first: source snapshot + auth + map/list + case/slot/intake setup + optimiser + transaction + mission lifecycle. Ship to AWS early. Then polish and add P1 if time. Approximate 20–25 hour solo sprint (timebox, not promise): setup and data 2–3h, backend and solver 5–6h, frontend 5–6h, cloud integration 3–4h, testing and video 3–4h, buffer. Parallelise if a team is available, but share contracts. Reserve last 2h for submission. The official window closes Sunday 20 Dec 2026 at midnight IST; verify the exact form deadline. No new project work after cutoff for the judged submission.

Low-volume demo should be inexpensive but **not guaranteed free**. Avoid VPC NAT, SMS, large route matrices, repeated stored geocodes and paid AI inference. Check account plan and region pricing. Set budget alerts (e.g. $5/$10, adjust for account), log retention 7 days, API throttles, ingest schedules disabled initially, one small workspace and route request caps. Keep deployed long enough for permitted judging; then revoke demo access and delete resources after exporting allowed data. CDK destroy does not necessarily delete retained/versioned buckets or tables; follow runbook.

## 10. Primary references (verified for planning, not runtime-tested)

- Competition overview: https://www.wemakedevs.org/aws/winter#schedule
- Competition rules (updated Dec 16): https://www.wemakedevs.org/aws/winter/rules
- DUSIB directory/report/detail URLs in §5.1; official directory identifies existing Rain Basera app and winter rescue organisations.
- AWS CDK: https://docs.aws.amazon.com/cdk/v2/guide/home.html
- CloudFront private S3 OAC: https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_cloudfront_origins-readme.html
- HTTP API JWT authorizer: https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html
- Cognito PKCE: https://docs.aws.amazon.com/cognito/latest/developerguide/using-pkce-in-authorization-code.html
- Location interactive maps: https://docs.aws.amazon.com/location/latest/developerguide/how-to-display-a-map.html
- Location map-key authentication: https://docs.aws.amazon.com/location/latest/developerguide/using-apikeys.html
- Location geocode storage: https://docs.aws.amazon.com/location/latest/developerguide/geocode.html
- Location routes: https://docs.aws.amazon.com/location/latest/developerguide/routes.html
- AWS account plans: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html
- Open-Meteo forecast documentation: https://open-meteo.com/en/docs

**Planning limitations:** actual credentials, account permissions, source HTML structure, reuse rights, geocoding accuracy, AWS charges and field workflow have not been tested. This specification is deliberately a simulated relief-operations prototype, not a validated emergency dispatch service. The implementation agent must preserve the safety, source provenance and state integrity requirements even if cutting features.

# Aashray | Bringing Warmth Within Reach

![Aashray workflow overview](assets/overview.svg)

**An intelligent winter relief and resource coordination platform powered by AWS.**

Aashray connects a public shelter directory and weather forecast with a private,
synthetic operations workspace for confirmed intake quotas, volunteer shifts
and human-approved mission dispatch.

[Live Demo](https://yywh7fsmwl.execute-api.ap-south-1.amazonaws.com) ·
[Features](#features) · [Built on AWS](#built-on-aws) ·
[Safety and data](#safety-and-data)

## Features

### Shelter and weather intelligence

- Browse a searchable shelter directory with provenance, freshness, reported
  capacity and historical occupancy.
- Explore mapped official DUSIB shelter locations on a live
  OpenStreetMap-based map with a non-WebGL raster fallback and an accessible
  coordinate fallback if map tiles fail to load.
- Inspect hourly apparent and actual temperature, cold exposure estimates and
  stale or unknown forecast states.
- Keep historical public reports clearly separate from confirmed operational
  intake quotas.

### Coordinator workspace

- Review fictional assistance requests with consent, party size, needs, urgency
  and private approximate location.
- Confirm shelter intake windows with quota, eligible need tags and operating
  hours.
- Manage volunteers, 90-minute availability slots, vehicle seats, training tags
  and daily limits.
- Compare a greedy nearest-shelter baseline against a constraint-aware planner
  on identical inputs.
- See assigned groups, unassigned groups, exclusion reasons, travel estimates,
  waiting time, cold-load proxy and solver status before approving anything.

### Transactional missions and replanning

- Approve a plan atomically so quotas, slots and requests are reserved together.
- Track missions through accept, depart, pickup and arrival with role-specific
  actions for coordinators, volunteers and shelter operators.
- Pause intake or withdraw a reserved shift to flag affected missions while
  preserving other commitments.
- Cancel safely before pickup with human confirmation. After pickup, missions
  can only be escalated for human coordination.
- Keep arrived quota consumed and expose a redacted audit timeline.

### Access and safety controls

- Cognito authentication with coordinator, volunteer and operator roles.
- Server-side ownership checks for volunteer schedules and operator shelters.
- Idempotent mutations, optimistic versions and conditional transactions to
  prevent duplicate reservations and stale approvals.
- Clear demo labels, synthetic operational data and explicit unknown states.

## Built on AWS

- **API Gateway and AWS Lambda** serve the responsive single-page application,
  public catalogue and weather routes, and authenticated operations routes.
- **DynamoDB** stores workspaces, confirmed quotas, missions, audit events and
  idempotency records with conditional transactions.
- **Private S3 snapshots** store versioned, checksummed catalogue and weather
  data.
- **Cognito** provides hosted login, PKCE authorization code flow and role
  groups.
- **EventBridge** schedules weather and shelter ingestion when enabled.
- **MapLibre and OpenFreeMap** render OpenStreetMap-based basemap tiles with
  on-map attribution.

## Safety and data

Aashray keeps three layers separate: public DUSIB shelter reports, confirmed
intake quotas and reservation ledgers. Public reports are historical and are
never treated as live vacancy.

The hosted operations workspace uses fictional requests, volunteers, quotas,
shifts and missions. Public shelter coordinates are approximate and intended
for discovery only, not navigation. Weather comes from Open-Meteo. Travel,
waiting and cold-load figures are planning proxies, not routing, medical or
emergency guidance.

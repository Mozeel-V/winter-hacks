# API

See section 7 of `low_level_plan.md` for route names and payloads. This implementation exposes `/v1` routes declared in `infra/lib/warmnet-stack.ts`. Public GET routes: health, catalog/shelters, catalog/shelters/{id}, weather and showcase. All other routes require Cognito access tokens in cloud deployments. Every mutation requires an Idempotency-Key. Errors use `{error:{code,message,details},meta:{requestId,dataMode,serverTime}}`; success uses `{data,meta}`. The demo workspace is fixed; P1 routes are not implemented. See decisions.md for pagination and validation deviations.

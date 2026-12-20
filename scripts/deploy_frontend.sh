#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python scripts/write_runtime_config.py
(cd frontend && npm run build)
readarray -t O < <(python - <<'PY'
import json
x=json.load(open('outputs.json'))['AashrayStack']
for k in ('SiteBucket','DistributionId','Region'):print(x[k])
PY
)
aws s3 sync frontend/dist/ "s3://${O[0]}/" --exclude index.html --exclude runtime-config.json --cache-control 'public,max-age=31536000,immutable' --region "${O[2]}"
aws s3 cp frontend/dist/index.html "s3://${O[0]}/index.html" --cache-control no-cache --content-type text/html --region "${O[2]}"
aws s3 cp frontend/dist/runtime-config.json "s3://${O[0]}/runtime-config.json" --cache-control no-store --content-type application/json --region "${O[2]}"
aws cloudfront create-invalidation --distribution-id "${O[1]}" --paths '/' '/index.html' '/runtime-config.json'

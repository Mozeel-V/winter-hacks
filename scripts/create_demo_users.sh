#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
POOL=$(python -c 'import json;print(json.load(open("outputs.json"))["WarmNetStack"]["UserPoolId"])')
REGION=$(python -c 'import json;print(json.load(open("outputs.json"))["WarmNetStack"]["Region"])')
for GROUP in COORDINATOR VOLUNTEER OPERATOR; do
  read -rp "$GROUP email (controlled by your team): " EMAIL
  aws cognito-idp admin-create-user --region "$REGION" --user-pool-id "$POOL" --username "$EMAIL" --user-attributes "Name=email,Value=$EMAIL" Name=email_verified,Value=true --query User.Username --output text
  aws cognito-idp admin-add-user-to-group --region "$REGION" --user-pool-id "$POOL" --username "$EMAIL" --group-name "$GROUP"
  aws cognito-idp admin-get-user --region "$REGION" --user-pool-id "$POOL" --username "$EMAIL" --query 'UserAttributes[?Name==`sub`].Value | [0]' --output text
done
printf '%s\n' 'Cognito sends temporary passwords by email. Record volunteer/operator sub values for seed_demo.py.'

#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf .build/backend
mkdir -p .build/backend
python -m pip install --target .build/backend --platform manylinux2014_x86_64 --implementation cp --python-version 3.12 --only-binary=:all: -r backend/requirements.txt
cp -R backend/warmnet .build/backend/
find .build/backend -type d -name __pycache__ -prune -exec rm -rf {} +

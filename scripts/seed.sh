#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/env.sh
docker compose exec -T app node src/cli/seed.ts

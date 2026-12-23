#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/env.sh

args=(--remove-orphans)
[[ "${1:-}" == "--clean" ]] && args+=(--volumes)
docker compose down "${args[@]}"
docker compose -p "${COMPOSE_PROJECT_NAME}-gates" -f compose.gates.yaml down --volumes --remove-orphans

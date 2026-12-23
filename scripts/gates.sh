#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/env.sh

compose=(docker compose -p "${COMPOSE_PROJECT_NAME}-gates" -f compose.gates.yaml)
trap '"${compose[@]}" down --volumes --remove-orphans >/dev/null 2>&1' EXIT

echo "== documentos"
node scripts/check-docs.mjs --final
echo "== lint, tipos e testes"
"${compose[@]}" build --quiet gates
"${compose[@]}" run --rm gates
echo "== gates: OK"

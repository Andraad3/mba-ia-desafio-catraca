#!/usr/bin/env bash
# Formata o código e aplica correções de lint, em container.
set -euo pipefail
cd "$(dirname "$0")/.."
docker build -q --target deps -t catraca-deps . >/dev/null
docker run --rm -u "$(id -u):$(id -g)" -v "$PWD":/work -w /work catraca-deps /app/node_modules/.bin/biome check --write .

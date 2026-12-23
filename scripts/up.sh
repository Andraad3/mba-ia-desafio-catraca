#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/env.sh

if ! docker compose up -d --build --wait --wait-timeout 300; then
  docker compose logs --tail 40 >&2
  echo "Falha na subida. Se a porta ${WEB_PORT} estiver em uso, rode com WEB_PORT=<outra>." >&2
  exit 1
fi
echo "Catraca no ar"
echo "  WEB: $WEB"
echo "  API: $API"

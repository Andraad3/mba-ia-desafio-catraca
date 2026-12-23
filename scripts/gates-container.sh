#!/bin/sh
# Roda dentro do container de gates: lint, tipos e testes ao mesmo tempo. Falha se qualquer um falhar.
logs="$(mktemp -d)"
npm run lint >"$logs/lint" 2>&1 & lint=$!
npm run typecheck >"$logs/tipos" 2>&1 & types=$!
(node src/cli/migrate.ts && npm test) >"$logs/testes" 2>&1 & tests=$!

status=0
wait "$lint" || { status=1; echo "FALHOU: lint"; }
wait "$types" || { status=1; echo "FALHOU: tipos"; }
wait "$tests" || { status=1; echo "FALHOU: testes"; }
for name in lint tipos testes; do echo "--- $name"; cat "$logs/$name"; done
exit "$status"

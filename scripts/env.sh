# Define projeto Compose e porta. Valores já exportados têm precedência.
_branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || true)"
if [[ "$_branch" =~ ^feat/F0([1-9])- ]]; then
  export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-catraca-f0${BASH_REMATCH[1]}}"
  export WEB_PORT="${WEB_PORT:-308${BASH_REMATCH[1]}}"
else
  export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-catraca}"
  export WEB_PORT="${WEB_PORT:-3080}"
fi
export WEB="http://localhost:${WEB_PORT}"
export API="$WEB"
export KEY="catraca-parceiro-local"
unset _branch

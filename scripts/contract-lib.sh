# Funções dos contratos. Use com: source scripts/contract-lib.sh
_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$_root/scripts/env.sh"
JARS="${JARS:-$(mktemp -d)}"

login() { curl -s -o /dev/null -w '%{http_code} %header{location}\n' -c "$JARS/$1" --data-urlencode "email=$2" --data-urlencode "password=${3:-catraca123}" "$WEB/auth/login"; }
get() { curl -s -b "$JARS/$1" "$WEB$2"; }
code() { curl -s -o /dev/null -w '%{http_code} %header{location}\n' -b "$JARS/$1" "$WEB$2"; }
post() {
  local who="$1" path="$2" args=(); shift 2
  for field in "$@"; do args+=(--data-urlencode "$field"); done
  [[ ${#args[@]} -eq 0 ]] && args=(-d "")
  curl -s -o /dev/null -w '%{http_code} %header{location}\n' -b "$JARS/$who" -c "$JARS/$who" "${args[@]}" "$WEB$path"
}
new_event() {
  local starts; starts="$(node -e 'console.log(new Date(Date.now()+30*864e5).toISOString().slice(0,10)+"T20:00")')"
  post "$1" /organizador/eventos "name=$2" "startsAt=$starts" "venue=Bar do Teste" "capacity=$3" "price=$4" | grep -o 'evt_[a-z0-9]*'
}
sql() { (cd "$_root" && docker compose exec -T db psql -U catraca -d catraca -At -c "$1"); }
buy() { (cd "$_root" && docker compose exec -T app node src/cli/purchase.ts "$@"); }
visible() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g," ").replace(/<!--.*?-->/g,"").replace(/<[^>]+>/g," ").replace(/&nbsp;|\u00a0/g," ").replace(/\s+/g," ").trim()))'; }

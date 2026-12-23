#!/usr/bin/env bash
# Avalia uma feature contra o contrato em uma sessão nova do Codex, sem o contexto de quem implementou.
# Uso: ./scripts/evaluate.sh F03
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/env.sh

feature="${1:?uso: evaluate.sh F0N}"
dir="$(node -p "JSON.parse(require('fs').readFileSync('docs/state.json')).features['$feature'].dir")"
[[ -z "$(git status --porcelain)" ]] || { echo "Commite a implementação antes de avaliar." >&2; exit 1; }

commit="$(git rev-parse HEAD)"
report="$dir/evals/$(date -u +%Y-%m-%dT%H-%M-%SZ).md"
tool="$(codex --version)"
model="${EVAL_MODEL:-gpt-6.1-sol}"
effort="${EVAL_EFFORT:-medium}"
mkdir -p "$dir/evals"

./scripts/up.sh

# O sandbox do avaliador não escreve em ~/.docker.
BUILDX_CONFIG="$(mktemp -d)"
export BUILDX_CONFIG

codex exec --model "$model" -c model_reasoning_effort="$effort" \
  -s workspace-write -c sandbox_workspace_write.network_access=true - <<PROMPT
Você é o avaliador independente da feature $feature. Você não a implementou e não deve confiar em quem implementou.
Seu trabalho é tentar reprovar: um item só passa com evidência que você mesmo produziu.

Leia AGENTS.md, docs/brief.md, docs/contract-env.md e $dir/contract.md.
Exercite TODOS os itens do contrato, por completo, contra o produto no ar em $WEB (projeto Compose $COMPOSE_PROJECT_NAME).
O produto já está no ar; se um item derrubar o ambiente desta pasta, suba de novo.

Regras:
- O único arquivo que você pode criar nesta pasta é $report. Não altere código, testes, contratos, estado nem Git.
- Arquivos temporários e clones ficam fora do repositório, em \$(mktemp -d). Remova containers que você criar.
- Se o produto diverge do brief dentro do assunto de um item, reprove o item, mesmo que o texto do contrato passe.
- Se não conseguiu executar uma verificação, o item é REPROVADO, com o motivo. Nunca deduza o resultado lendo o código.

Escreva $report em português exatamente neste formato:

# Avaliação de $feature

- **Data:** <data e hora UTC>
- **Commit avaliado:** $commit
- **Ferramenta:** $tool
- **Modelo:** $model (esforço $effort)
- **Veredito:** APROVADO ou REPROVADO

## Itens

### C01 — APROVADO ou REPROVADO
<uma frase com o que foi verificado>
\`\`\`text
<comandos relevantes e saída real, resumida>
\`\`\`

(uma seção por item do contrato, na ordem; o título é só o código do item, travessão e o veredito)

O veredito geral só é APROVADO se todos os itens forem.
PROMPT

[[ -f "$report" ]] || { echo "O avaliador não gerou relatório." >&2; exit 1; }
extra="$(git status --porcelain --untracked-files=all | grep -vF "$report" || true)"
[[ -z "$extra" ]] || { echo "O avaliador alterou outros arquivos: $extra" >&2; exit 1; }

verdict="$(grep -oP '^- \*\*Veredito:\*\* \K\w+' "$report")"
status=$([[ "$verdict" == APROVADO ]] && echo done || echo rejected)
sed -i.bak -E "/\"$feature\":/ s#\"status\": \"[^\"]*\", \"report\": [^ ]+#\"status\": \"$status\", \"report\": \"$report\"#" docs/state.json
rm -f docs/state.json.bak
git add "$report" docs/state.json
git commit -qm "test($feature): registrar avaliação — $verdict"
echo "$feature: $verdict ($report)"
[[ "$verdict" == APROVADO ]]

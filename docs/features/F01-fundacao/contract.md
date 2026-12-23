# F01 — Contrato

Pré-requisitos: [preparação comum](../../contract-env.md).

| Item | Critérios | Verificação | Resultado esperado |
|---|---|---|---|
| C01 | AC-F01-1 | Clone a branch em uma pasta temporária vazia; nela, exporte `COMPOSE_PROJECT_NAME=catraca-clone WEB_PORT=3099` e rode só `./scripts/up.sh`. Consulte `/api/health` na porta 3099. | Saída 0 sem outro passo; 200 com `"status":"ok"` e `"gateway":"simulated"`; nenhuma variável de chave de pagamento em `compose.yaml` |
| C02 | AC-F01-2 | No mesmo clone, `./scripts/down.sh`; confira a porta 3099 e `docker ps` filtrado por `catraca-clone`. Suba de novo e entre com as três contas da seed. Ao fim, `./scripts/down.sh --clean`. | Depois de derrubar, a conexão é recusada e não há container; a segunda subida sai com 0; os três logins respondem 303 para destino diferente de `/entrar` |
| C03 | AC-F01-3 | `./scripts/gates.sh; echo $?` | Lint, tipos, testes e documentos passam; código 0; a saída mostra testes executados |
| C04 | AC-F01-3 | No clone temporário, crie `tests/quebrado.test.ts` com um teste que falha e rode `./scripts/gates.sh`. | Código diferente de 0 |
| C05 | AC-F01-4 | `./scripts/seed.sh` duas vezes; `sql "select email, role, count(*) from users where email like '%@catraca.test' group by 1,2"` | Saída 0 nas duas; duas contas `organizer` e uma `participant`, cada uma com contagem 1 |
| C06 | AC-F01-5 | Cadastre conta nova em `/auth/cadastro` (`name`, `email`, `password`), veja `/`, saia por `/auth/sair`, reutilize o cookie antigo e entre de novo por `/auth/login`. | O cadastro já entra e a página mostra o nome; depois de sair, o cookie antigo não dá sessão; o novo login funciona |
| C07 | AC-F01-5 | Cadastre o mesmo e-mail com outra caixa de letras; entre com senha errada; cadastre com nome vazio e com e-mail mal formado. | Todos rejeitados com mensagem na página, sem sessão e sem conta nova |
| C08 | AC-F01-6 | Cadastre enviando também `role=organizer`; consulte o papel com `sql`; com essa conta e depois como `anon`, abra `/organizador`. | Papel `participant`; as duas requisições redirecionam para fora da área |

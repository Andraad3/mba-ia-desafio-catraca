# F01 — Spec: Fundação, harness e contas

## Decisões
- **Stack:** Next.js (App Router) com TypeScript e PostgreSQL. Um processo serve vitrine, área de organizador e API, então há um só endereço e uma só porta (`3080`).
- **Banco:** driver `pg` com SQL explícito, sem ORM. As garantias do produto dependem de travas e de `UPDATE` condicional, e ficam mais claras em SQL. Migrações são arquivos `.sql` numerados, aplicados uma vez e registrados em `schema_migrations`.
- **Schema completo já em F01:** `users`, `sessions`, `events`, `tickets` e `gateway_responses`. Evita que as features da wave paralela disputem migrações.
- **Subida:** o container aplica migrações, roda a seed e inicia o Next. `up.sh` só retorna com o healthcheck verde. O banco não publica porta no host.
- **Seed idempotente:** `INSERT … ON CONFLICT (email) DO UPDATE` restaura nome, senha e papel, e mantém o id.
- **Gates:** lint, tipos e testes rodam em container, com um PostgreSQL próprio em memória e em outro projeto Compose. Não interferem no produto no ar. A checagem de documentos roda no host, porque lê o histórico do Git.
- **Senha:** `scrypt` do Node, com sal por usuário e comparação em tempo constante.
- **Sessão:** token aleatório em cookie `HttpOnly`, `SameSite=Lax`, 7 dias. O banco guarda só o SHA-256 do token. Sair apaga a sessão no servidor.
- **Papéis:** `participant` e `organizer`. O cadastro grava sempre `participant` e ignora qualquer papel enviado.
- **Proteção:** visitante vai para `/entrar`, participante vai para `/`. A verificação ocorre em cada página e em cada rota.
- **Formulários:** `POST` com redirect 303. Erros voltam como código na URL e viram texto por uma tabela fixa; texto livre da URL nunca é exibido como mensagem.

## Interfaces providas
| Módulo | O que oferece |
|---|---|
| `#server/db.ts` | `query`, `withTransaction` |
| `#server/session.ts` | `createSession`, `deleteSession`, `findUserByToken`, `userFromRequest` |
| `#server/auth.ts` | `currentUser`, `requirePageRole` (páginas) |
| `#server/http.ts` | `redirect`, `requireRouteRole`, `text` (rotas) |

| Rota | Método | Resultado |
|---|---|---|
| `/entrar`, `/cadastro` | GET | formulários |
| `/auth/login`, `/auth/cadastro`, `/auth/sair` | POST | 303 |
| `/api/health` | GET | 200 `{"status":"ok","gateway":"simulated"}` |

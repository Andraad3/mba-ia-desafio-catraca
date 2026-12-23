# Preparação comum dos contratos

Pré-requisitos de ambiente: Linux ou macOS, Docker com Compose v2, Git, Node LTS, `curl`. Nenhuma chave de pagamento.

```bash
./scripts/up.sh                  # sobe o produto desta branch
source scripts/contract-lib.sh   # define $WEB, $API, $KEY e as funções abaixo (bash)
```

| Função | O que faz |
|---|---|
| `login <nome> <email>` | entra com a senha da seed; guarda o cookie em `$JARS/<nome>` |
| `get <nome> <caminho>` | GET com a sessão; imprime o HTML |
| `post <nome> <caminho> [campo=valor…]` | POST de formulário; imprime `<status> <Location>` |
| `code <nome> <caminho>` | GET com a sessão; imprime só o status HTTP |
| `new_event <nome> <título> <lotação> <preço>` | cria evento para daqui a 30 dias; imprime o id |
| `buy <evento> <cartão> [n]` | chama a operação de compra dentro do container, `n` vezes em paralelo; uma linha JSON por compra |
| `sql <consulta>` | executa SQL no banco do produto |
| `visible` | filtro: lê HTML e imprime só o texto visível |

Use `anon` como `<nome>` para visitante. Contas: `org.a@catraca.test`, `org.b@catraca.test` e `participante@catraca.test`, senha `catraca123`.

Efeitos observáveis valem mais que o código-fonte: um item só passa se o comando foi executado e o resultado conferido.

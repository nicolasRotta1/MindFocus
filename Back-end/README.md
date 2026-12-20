# API do MindFocus

O serviço de hábitos atende em `http://localhost:8080/api` por padrão. Os [testes de contrato](../infra/tests/flows.mjs) usam dados sintéticos e as portas indicadas no [guia de execução](../README.md#executar-as-verificações).

## Cadastro e login

`POST /api/auth/register` recebe nome de 3 a 80 caracteres, senha de pelo menos 8 caracteres e pelo menos um contato. O telefone aceita de 10 a 15 dígitos com `+` opcional. O cadastro responde com HTTP 200 e texto de confirmação.

```json
{ "nome": "Teste API", "email": "api@example.test", "senha": "<senha de teste>" }
```

`POST /api/auth/login` recebe o e-mail ou telefone em `identificador` e devolve `{"token":"<JWT>"}`. Os testes também exercitam o login com `+5511900000002` em uma conta cadastrada só com telefone.

```json
{ "identificador": "api@example.test", "senha": "<senha de teste>" }
```

### Sessões

Nas rotas privadas, envie `Authorization: Bearer <token>`. Cada login cria uma sessão independente. O JWT informa o UUID do usuário em `sub`, o da sessão em `jti` e os instantes de emissão e expiração em `iat` e `exp`. A validade padrão é de 24 horas a partir da emissão, com precisão de segundos e independente do fuso da JVM.

A [V4 de hábitos](habito-service/src/main/resources/db/migration/V4__sessoes.sql) cria a tabela compartilhada `sessoes`. O serviço de hábitos grava os dois IDs e a expiração em segundos Unix. O serviço de notificações só consulta a tabela. As duas APIs exigem um JWT válido e uma sessão ativa da mesma conta. As APIs retornam HTTP 401 para sessões ausentes ou expiradas e para tokens anteriores à V4. O próximo login limpa as sessões vencidas.

`POST /api/auth/logout` recebe o Bearer da sessão atual, remove essa sessão e responde com HTTP 200. Novas requisições com o mesmo token recebem 401 nas duas APIs, inclusive depois de reiniciar os serviços. Se a solicitação falhar antes de chegar à API, o frontend apaga o token do navegador, mas a sessão continua ativa no servidor até expirar ou ser revogada. Outros logins continuam ativos. A exclusão da conta remove todas as sessões por chave estrangeira com exclusão em cascata.

## Perfil

`GET /api/usuarios/atual` retorna o perfil da sessão. `PUT /api/usuarios/atual` substitui nome e contatos. Envie o conjunto completo. Um contato omitido, vazio ou nulo é removido, desde que reste outro válido. Senha e outros campos desconhecidos geram HTTP 400. O PUT retorna o perfil salvo em JSON. Respostas omitem campos nulos.

O GET e o PUT bem-sucedidos retornam o cabeçalho `ETag`. Envie o valor completo, inclusive as aspas, em `If-Match` no PUT. Requisições válidas sem essa condição recebem HTTP 428. Se os dados mudaram, a API retorna HTTP 412 e mantém o perfil atual. Recarregue, confira as alterações e envie a nova revisão. A comparação e a atualização ocorrem sob bloqueio da linha na mesma transação.

```json
{ "nome": "Teste API", "email": "api@example.test", "telefone": "+5511900000001" }
```

`GET /api/usuarios/{id}` aceita somente o próprio ID. `DELETE /api/usuarios/atual` retorna HTTP 204 e remove conta, sessões, hábitos e seus registros na mesma transação. As notificações ficam armazenadas no outro serviço com o UUID original.

## Erros do serviço de hábitos

As respostas de validação incluem mensagens por campo. Nos demais erros, `errors` é um objeto vazio. O cliente usa 401 em uma rota privada de hábitos para encerrar a sessão. Erros de rede ou 5xx permitem nova tentativa.

```json
{
  "timestamp": "13/12/2026 - 12:00",
  "status": 400,
  "error": "Bad Request",
  "message": "Dados inválidos.",
  "errors": { "contato": "Informe um e-mail ou telefone." }
}
```

## Hábitos

`POST /api/habitos` cria um hábito e retorna HTTP 201. UUIDs e horários variam por execução.

```json
{ "nome": "Leitura", "tipo": "SIM_NAO", "frequencia": "DIARIO" }
```

```json
{
  "id": "4acdc4cf-31e7-45f6-bb28-79d146388a12",
  "nome": "Leitura",
  "tipo": "SIM_NAO",
  "frequencia": "DIARIO",
  "concluido": false,
  "progresso": 0,
  "streakAtual": 0,
  "status": "PENDENTE",
  "registradoHoje": false,
  "revisao": "\"4acdc4cf-31e7-45f6-bb28-79d146388a12:2026-12-13:0\"",
  "dataConsulta": "2026-12-13",
  "inicioPeriodo": "2026-12-13",
  "fimPeriodo": "2026-12-13",
  "criadoEm": "2026-12-13T12:00:00",
  "atualizadoEm": "2026-12-13T12:00:00"
}
```

`GET /api/habitos` lista os hábitos do usuário. Em `/api/habitos/{id}`, use GET para consultar, PUT para editar e DELETE para remover.

### Revisão do hábito

Cada item da lista inclui `revisao`. A criação, o GET individual e o PUT também retornam esse valor no cabeçalho `ETag`. Envie a revisão recebida, incluindo as aspas, em `If-Match` no PUT, DELETE e nos POSTs de `/concluir` e `/desconcluir`. Por exemplo, ao registrar pela primeira vez o hábito acima, envie `If-Match: "4acdc4cf-31e7-45f6-bb28-79d146388a12:2026-12-13:0"`.

O servidor verifica o dono e compara a revisão após bloquear a linha. A revisão muda a cada gravação e na virada do dia do serviço. Uma requisição válida sem revisão recebe HTTP 428. Uma revisão antiga recebe HTTP 412. Recarregue o hábito após registrar ou desfazer. Em caso de conflito, confira o dia, a unidade e o progresso antes de enviar outra vez.

### Edição

O POST e o PUT recebem `nome` (obrigatório), `tipo`, `frequencia`, `metaValor` e `unidade`. O servidor ignora `progresso`, `concluido` e `status` enviados nessas duas operações. Um hábito novo começa pendente, com progresso zero. Na criação, o tipo padrão é `SIM_NAO` e a frequência padrão é `DIARIO`.

Para renomear, basta enviar `{"nome":"Ler um livro"}` no PUT. Os campos omitidos são preservados. Se já houver 4 de 10 páginas registradas hoje, o cartão continuará mostrando 4 páginas e 40%.

Hábitos quantitativos precisam de uma meta positiva. A unidade é opcional. Para removê-la, envie uma string vazia. Ao mudar a meta na mesma unidade, o serviço preserva o valor e recalcula o percentual. A comparação da unidade ignora espaços nas extremidades.

Se `registradoHoje` for verdadeiro, trocar o tipo ou a unidade exige confirmação, inclusive para valor zero. O PUT sem confirmação recebe HTTP 409 e preserva todos os dados. Após a confirmação, use `PUT /api/habitos/{id}?descartarRegistroHoje=true` com a mesma revisão. A edição remove apenas o registro incompatível do período atual e o hábito volta a ficar pendente. As datas anteriores preservam os valores e configurações. Sem registro no período atual, a troca é livre. Mudar para `SIM_NAO` remove a meta e a unidade.

```json
{ "nome": "Ler um livro", "tipo": "QUANTITATIVO", "frequencia": "DIARIO", "metaValor": 10, "unidade": "páginas" }
```

## Registro por período

O serviço usa um `Clock` com fuso `America/Sao_Paulo` por padrão. A propriedade Spring `mindfocus.fuso` aceita outro identificador, como `UTC`. A data de referência é a mesma para todos os usuários. O campo `dataConsulta` usa `YYYY-MM-DD`. Os campos `criadoEm` e `atualizadoEm` usam data e hora locais em ISO 8601, sem deslocamento. O serviço calcula a situação atual pelos registros, mesmo se o resumo persistido ainda refletir o último período.

| Frequência | Período | Reinício |
| --- | --- | --- |
| `DIARIO` | Dia local | À meia-noite |
| `SEMANAL` | Segunda-feira a domingo | Segunda-feira |
| `MENSAL` | Primeiro ao último dia do mês | Dia 1 |

`inicioPeriodo` e `fimPeriodo` são inclusivos. O primeiro período começa na criação ou na troca de frequência. A troca transfere o registro aberto compatível e inicia uma nova sequência. O calendário preserva as frequências e as metas dos períodos encerrados. Excluir o hábito remove também o histórico.

A lista e a consulta individual mantêm os campos `registradoHoje` e `valorHoje` para indicar o registro do período aberto. A rota `/concluido-hoje` e o campo `concluidoHoje` das estatísticas também consideram esse período. No reinício, o hábito volta a aparecer pendente e sem valor até a próxima gravação.

Para registrar ou corrigir o período atual, faça um único `POST /api/habitos/{habitoId}/concluir`. O serviço valida o dono, bloqueia o hábito e salva o registro e o resumo na mesma transação. O banco usa a data de fechamento em `habitos_concluidos.date`. A chave única de hábito e data mantém um só registro por período. A resposta mostra em `data` o dia da operação.

- Em `SIM_NAO`, omita `valor`. A presença de um registro indica conclusão.
- Em `QUANTITATIVO`, envie o total do período, por exemplo `?valor=4`. Um novo envio substitui o anterior. O valor deve ser finito e não negativo. Zero mantém um registro parcial. Valores acima da meta ficam salvos integralmente.
- Para apagar o registro do período atual, use `POST /api/habitos/{habitoId}/desconcluir`. Repetir a operação mantém o período pendente e sem registro.

Exemplo de resposta para 4 de 10 páginas.

```json
{
  "mensagem": "Progresso registrado.",
  "conclusaoId": "4acdc4cf-31e7-45f6-bb28-79d146388a12",
  "data": "2026-12-15",
  "valor": 4,
  "progresso": 40,
  "concluido": false,
  "streakAtual": 0
}
```

A lista e a consulta individual retornam o valor quantitativo em `valorHoje` quando registrado, inclusive zero. A sequência `streakAtual` conta períodos consecutivos concluídos na frequência vigente, a partir do atual. Uma meta atual pendente zera a sequência. Apenas quem atingiu a meta recebe 100%. Um registro de 1 em 3 mantém o valor 1 e aparece como 33%. Um valor abaixo da meta fica em até 99%.

O filtro `status` aceita `PENDENTE` ou `CONCLUIDO`. Valores desconhecidos retornam HTTP 400. Os filtros `status` e `concluido`, as estatísticas, o histórico de conclusões e os totais do dashboard seguem a mesma regra. Consulte `GET /api/habitos/{habitoId}/historico-progresso?de=2026-12-01&ate=2026-12-15` para incluir registros parciais. Cada período encerrado aparece uma vez no fechamento. O aberto aparece na data de hoje, se ela estiver no intervalo. Com meta prevista, a resposta traz `previsto: true` e `frequencia`. Os demais dias recebem `previsto: false` e ficam fora da taxa. Dias sem registro têm progresso zero e omitem `valor`, `tipo`, `metaValor` e `unidade`. Um dia com registro traz o tipo salvo. Em hábitos quantitativos, a resposta inclui também a meta, o valor informado e a unidade, quando houver. O exemplo mostra dois itens de `historico` após mudar a configuração entre os dias.

```json
[
  { "data": "2024-12-31", "previsto": true, "frequencia": "DIARIO", "progresso": 40, "valor": 4, "tipo": "QUANTITATIVO", "metaValor": 10, "unidade": "páginas" },
  { "data": "2025-01-01", "previsto": true, "frequencia": "DIARIO", "progresso": 100, "valor": 20, "tipo": "QUANTITATIVO", "metaValor": 20, "unidade": "minutos" }
]
```

## Verificar se a meta atual foi atingida

```
GET /api/habitos/{habitoId}/concluido-hoje
Authorization: Bearer <token>
```

**Response**

```json
{
  "concluidoHoje": true
}
```

---

## Estatísticas do hábito

```
GET /api/habitos/{habitoId}/stats
Authorization: Bearer <token>
```

**Response (exemplo)**

```json
{
  "habitoId": "4acdc4cf-31e7-45f6-bb28-79d146388a12",
  "nomeHabito": "Leitura",
  "streakAtual": 1,
  "concluidoHoje": true,
  "totalConclusoes": 1,
  "concluidasEsteMes": 1,
  "historico": ["2026-12-13"],
  "dataConsulta": "2026-12-13"
}
```
---

## Histórico de conclusão por período

Os históricos de progresso e do dashboard incluem `dataConsulta` e `msAteProximoDia` na raiz da resposta. Esses campos indicam a data atual do serviço e o tempo até a próxima meia-noite, inclusive ao consultar um intervalo passado.

Os históricos de conclusão, progresso e dashboard aceitam datas ISO `AAAA-MM-DD` desde o ano 1000 até hoje no fuso do serviço. O período inclui as duas datas. A API retorna HTTP 400 para datas inválidas, ausência de uma das datas, intervalos invertidos ou consultas com mais de 3.660 dias. Para períodos maiores, divida a consulta em intervalos menores.

```
GET /api/habitos/{habitoId}/historico?de=2025-01-01&ate=2025-01-31
Authorization: Bearer <token>
```

**Response**

```json
{
  "habitoId": "uuid-do-habito",
  "periodo": {
    "de": "2025-01-01",
    "ate": "2025-01-31"
  },
  "datasConcluidas": [
    "2025-01-01",
    "2025-01-03",
    "2025-01-04",
    "2025-01-10"
  ]
}
```

---

## Dashboard (estatísticas globais)

O painel Hoje e o gráfico usam o resumo de todos os hábitos do usuário, independentemente dos filtros. O campo `streakAtual` representa a maior sequência atual em número de períodos. `concluidosHoje` e `percentualHoje` consideram as metas abertas. `concluidosSemana` conta as conclusões com data de referência desde segunda-feira, incluindo as metas abertas já atingidas. `concluidasEsteMes` nas estatísticas segue a mesma regra desde o dia 1. As rotas `/dashboard/usuario` e `/dashboard/overview` retornam o mesmo resumo.

`msAteProximoDia` informa quantos milissegundos faltam para a próxima meia-noite no fuso do serviço. A API usa o mesmo instante para calcular esse intervalo e `dataConsulta`. Assim, o painel pode agendar a atualização mesmo se o navegador estiver em outro fuso.

```
GET /api/habitos/dashboard/overview
Authorization: Bearer <token>
```

**Response**

```json
{
  "usuarioId": "e6694f92-9ed0-4e8a-8579-d9d02f052174",
  "totalHabitos": 19,
  "concluidosHoje": 1,
  "concluidosSemana": 3,
  "percentualHoje": 5,
  "streakAtual": 1,
  "dataConsulta": "2025-01-20",
  "msAteProximoDia": 43200000
}
```

### Histórico do dashboard

`GET /api/habitos/dashboard/historico` retorna os últimos 31 dias, incluindo hoje no fuso do serviço. A rotina usa `periodo.de` e `periodo.ate` para inicializar os filtros. Para consultar outro intervalo, envie as duas datas, como em `GET /api/habitos/dashboard/historico?de=2026-12-18&ate=2026-12-18`.

```json
{
  "dataConsulta": "2026-12-18",
  "msAteProximoDia": 43200000,
  "periodo": { "de": "2026-12-18", "ate": "2026-12-18" },
  "historico": [
    { "data": "2026-12-18", "concluidos": 1, "totalHabitos": 2, "percentual": 50, "comProgresso": 2 }
  ]
}
```

Em cada data, `totalHabitos` conta somente hábitos da conta com meta prevista naquele dia, a partir da criação. `concluidos` conta as metas atingidas. `comProgresso` inclui os registros de sim ou não e os quantitativos com valor maior que zero, mesmo abaixo da meta. No exemplo, uma meta foi atingida e a outra teve progresso parcial. O percentual usa a divisão inteira de `100 × concluidos` por `totalHabitos`. Quando não há metas, os quatro campos valem zero e a interface exclui a data do cálculo da taxa. A rotina considera completo o dia com pelo menos uma meta e todas atingidas.

## Códigos de resposta

| Código | Descrição                       |
| ------ | ------------------------------- |
| 200    | OK                              |
| 201    | Criado                          |
| 204    | Excluído sem corpo de resposta  |
| 400    | Erro de requisição              |
| 401    | Não autorizado (token inválido) |
| 403    | Acesso negado                   |
| 404    | Não encontrado                  |
| 409    | Conflito de dados              |
| 412    | Revisão desatualizada           |
| 428    | Revisão ausente                 |
| 500    | Erro interno                    |

---

## Configuração local

Os dois projetos compilam para Java 17. Para executar com o Maven Wrapper, use JDK 17 ou 21 e siga o [guia da raiz](../README.md#desenvolvimento-fora-dos-contêineres). Para o ambiente completo, o [Compose](../infra/docker-compose.yml) já injeta as variáveis nos dois serviços.

Ao iniciar o Java diretamente, configure o ambiente de cada processo. O arquivo `infra/.env` é lido pelo Compose. O Maven não carrega esse arquivo automaticamente.

| Variáveis do Spring | Uso |
| --- | --- |
| `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` | Banco MySQL comum aos serviços. O padrão local aponta para `localhost:3306/mindfocus`. |
| `SPRING_RABBITMQ_HOST`, `SPRING_RABBITMQ_PORT`, `SPRING_RABBITMQ_USERNAME`, `SPRING_RABBITMQ_PASSWORD` | Mesmo broker nas duas aplicações. O padrão local é `localhost:5672` no vhost `/`. O Compose publica AMQP em 5673 no host. |
| `JWT_SECRET`, `JWT_ISSUER` | Defina uma chave aleatória comum aos dois serviços. O emissor padrão é `mindfocus-backend`. |
| `MINDFOCUS_CORS_ORIGINS` | Origens do frontend separadas por vírgula. Por padrão, as duas APIs aceitam HTTP em `localhost` e `127.0.0.1` nas portas 5173 e 4173. |
| `JWT_EXPIRATION_HOURS` | Validade do token emitido pelo serviço de hábitos, 24 horas por padrão. |

As duas APIs expõem apenas `GET /actuator/health` pelo Actuator, sem autenticação e sem detalhes dos componentes. O navegador envia o token por `Authorization`. A API de hábitos aceita `If-Match` e expõe `ETag` nas respostas para permitir edições com controle de revisão.

Use bancos e filas exclusivos para dados fictícios. Mantenha senhas e tokens fora dos arquivos versionados e das saídas de diagnóstico.

## Notificações internas

O JWT identifica a conta. A lista vem em ordem decrescente de criação. O campo `criadaEm` representa o instante em que o serviço criou o aviso, em UTC com o sufixo `Z`. Por exemplo, `2027-01-01T01:05:00Z` corresponde a 22h05 de 31/12/2026 em São Paulo. O instante de entrega pode ser posterior ao evento quando a fila acumula mensagens. O campo `lida` indica se a pessoa já marcou o aviso. As novas mensagens são texto simples.

| Método | Rota | Resultado |
| --- | --- | --- |
| GET | `/api/notifications` | Lista da conta, incluindo as lidas |
| GET | `/api/notifications/unread/count` | Número de avisos ainda não lidos |
| GET | `/api/notifications/{id}` | Um aviso da conta |
| PUT | `/api/notifications/{id}/read` | HTTP 200, inclusive ao repetir a leitura |

Consultar ou marcar um aviso de outra conta retorna HTTP 403. Um ID inexistente retorna HTTP 404.

## Integração com RabbitMQ

Após o commit da transação, o [produtor](habito-service/src/main/java/com/example/habito_service/rabbitmq/HabitoProducer.java) tenta publicar um evento `CRIADO`, `ATUALIZADO` ou `DELETADO` no exchange `mindfocus.event.exchange`. Os dois serviços declaram a mesma fila durável `habito.criado.listener.queue`, ligada pela chave `habito.criado` para as três ações. Se apenas o consumidor parar, os eventos ficam na fila para processamento quando ele voltar. Concluir uma meta não publica evento. O consumidor ainda aceita `CONCLUIDO` por compatibilidade.

Se a publicação lançar `AmqpException`, o produtor registra um aviso no log. A gravação do hábito já foi confirmada e não há fila local de reenvio. A fila de erros do consumidor só cobre mensagens que chegaram ao broker e foram entregues ao consumidor.

O JSON de `HabitoEvent` inclui `versao` (1), `eventoId` (UUID por evento), `habitoId`, `usuarioId`, `nome`, `evento` e `timestamp` local. O produtor deixou de enviar o e-mail da conta. O consumidor ignora o campo opcional `userEmail` de mensagens antigas. A gravação da notificação interna usa o UUID do evento como chave primária. Reentregas mantêm o estado de leitura. Mensagens antigas sem versão nem ID usam um UUID calculado a partir de usuário, hábito, ação, instante e nome. Dois eventos legados idênticos são indistinguíveis. A regra só vale para mensagens processadas pelo novo consumidor.

Após três tentativas de processamento, o listener envia a mensagem à fila durável `habito.criado.listener.queue.errors`. Ele exige confirmação de publicação e roteamento antes de liberar a entrega original. Para reprocessar, corrija a causa, confira a versão e republique na fila de entrega preservando o ID. Confirme a gravação antes de retirar a cópia da fila de erros. O [teste de recuperação](../infra/tests/recovery.mjs) usa apenas o broker descartável.

Se o broker estiver indisponível durante a publicação, o hábito pode ser salvo sem gerar a notificação. O projeto acadêmico aceita essa limitação. Uma outbox transacional fica como extensão opcional.

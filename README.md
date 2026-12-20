# MindFocus

Projeto acadêmico de Nicolas Rotta para acompanhar hábitos. A interface em React e TypeScript usa duas APIs em Spring Boot. O MySQL guarda contas, sessões, hábitos, progresso e avisos. O RabbitMQ entrega ao serviço de notificações os eventos de criação, edição e exclusão.

## Início rápido

Use Docker Compose com contêineres Linux e Node.js 22.12 ou mais recente. O Vite também aceita Node 20 a partir de 20.19. O Compose compila o Java dentro dos contêineres. Execute na raiz do repositório.

```sh
node infra/init-env.mjs
docker compose -f infra/docker-compose.yml config --quiet
docker compose -f infra/docker-compose.yml up -d --build --wait
```

Abra o [MindFocus](http://localhost:5173). O primeiro comando gera as senhas e a chave JWT em `infra/.env` sem sobrescrever um arquivo existente. Se tiver um arquivo antigo, confira os quatro campos do [modelo](infra/.env.example). Guarde o arquivo junto do ambiente local. Consulte as [portas e os volumes](#execução-com-docker-compose) e os [cuidados com as credenciais](infra/README.md).

## Roteiro de apresentação

1. Na página inicial, experimente os botões de leitura. Clique em **Começar agora**, cadastre uma conta fictícia e entre.
2. Em **Hoje**, escolha **Adicionar hábito**. Dê o nome “Ler”, selecione **Quantitativo**, defina a meta de 10 páginas e mantenha a frequência diária.
3. Em **Registrar progresso**, informe 4. O hábito mostra 40% e ainda está pendente. Edite o nome para “Ler antes de dormir” e confira que o valor foi preservado.
4. Em **Corrigir progresso**, informe o total 10. Confira a conclusão, teste os filtros e abra o histórico pelo ícone de relógio. Recarregue a página e confira 10/10. Visite **Rotina**.
5. Volte a **Hoje**, abra o sino, marque um dos dois avisos como lido e confira o contador. Abra **Perfil**, saia da conta e tente abrir [Rotina](http://localhost:5173/rotina) novamente. O login deve aparecer.

Para repetir o [ensaio automatizado](infra/tests/demo.mjs) em 1.280 e 390 px, use Chrome e Docker. Na pasta `infra`, rode `npm ci` e `npm run test:demo`. O ensaio cria um Compose temporário com banco vazio e remove seus recursos ao terminar. Execute separadamente dos [outros testes integrados](#fluxos-completos-e-medições-com-docker).

## Executar as verificações

### Serviços Java

Use o JDK 17 ou 21. O wrapper baixa o Maven e as dependências na primeira execução. A suíte padrão roda sem Docker, MySQL ou RabbitMQ instalados.

No PowerShell, a partir da raiz, execute os comandos abaixo. Para repetir a verificação de isolamento, execute o bloco uma segunda vez.

```powershell
Push-Location Back-end/habito-service
.\mvnw.cmd test
Pop-Location
Push-Location Back-end/notification-service
.\mvnw.cmd test
Pop-Location
```

No Linux, execute `./mvnw test` dentro de cada uma dessas pastas.

Cada `contextLoads` inicia o Spring com um banco H2 exclusivo e uma simulação do RabbitMQ em memória. O teste consulta a tabela e a fila do serviço e verifica que começam vazias. Os recursos existem apenas durante a execução da JVM de teste.

Os testes opcionais `*IT` verificam a integração com MySQL e RabbitMQ via Testcontainers. Para executá-los em um ambiente com Docker, use `.\mvnw.cmd "-Dtest=*IT" test` no Windows ou `./mvnw '-Dtest=*IT' test` no Linux, dentro da pasta de cada serviço.

### Fluxos completos e medições com Docker

Use Docker Compose com contêineres Linux, Node 20.19 na série 20 ou 22.12+ e Chrome. Na pasta `infra`, execute os comandos abaixo em sequência. Reserve as portas locais 18080 e 18090 para as APIs de teste.

```sh
npm ci
npm test
npm test -- --local
```

Cada execução cria um projeto Compose exclusivo com três usuários fictícios, banco e filas próprios. O teste cobre cadastro e login por e-mail ou telefone, edição do perfil em duas abas, exclusão, isolamento entre contas, falhas de rede, expiração simulada, logout, hábitos e histórico. Os [testes de progresso](infra/tests/progress.mjs) conferem o total único por período, trocas de frequência, gravações concorrentes, correções, cliques repetidos e reversão da transação quando o MySQL rejeita uma atualização. O [teste do painel](infra/tests/dashboard.mjs) atrasa o gráfico, simula uma falha e verifica a recuperação e a mudança de dia com a aba em segundo plano. O [teste de calendário](infra/tests/calendar.mjs) verifica a troca de meta, unidade e tipo entre datas, com o Chrome em UTC no perfil `default` e em `America/Sao_Paulo` no perfil `docker`. O [teste de notificações](infra/tests/recovery.mjs) interrompe o consumidor, verifica os eventos na fila e reinicia o serviço. Também cobre a leitura repetida, falhas na gravação, reentrega, envio à fila de erros e reprocessamento. Consulte os [contratos HTTP](Back-end/README.md) e o [comportamento do cliente](Front-end/README.md#autenticação). A limpeza remove os recursos do projeto de teste ao final, inclusive em caso de falha.

`npm test` usa o perfil Spring `docker` e mede as consultas do dashboard e da rotina no build de produção. O teste limita os GETs e SELECTs por rota e compara o custo com 1 e 50 hábitos, na abertura das duas telas e nas trocas de período de 7 e 30 dias com 50 hábitos. `npm test -- --local` repete os fluxos com o perfil padrão dos serviços, apontando para o mesmo tipo de infraestrutura descartável. Para usar o Edge, defina `BROWSER_CHANNEL=msedge`. Consulte as [medições da etapa 4](PLAN.md#4-dashboard-e-histórico) e os [limites atuais por rota](PLAN.md#7d-interface-desempenho-e-regressão).

### Migrações MySQL

Cada serviço usa Flyway na inicialização e o Hibernate valida o resultado com `ddl-auto=validate`. A suíte H2 é a única exceção. As duas aplicações usam o mesmo banco MySQL 8.0.

| Serviço | Histórico | Tabelas gerenciadas |
| --- | --- | --- |
| [Hábitos](Back-end/habito-service/src/main/resources/db/migration/V1__initial.sql) | `flyway_habito_history` | `usuarios`, `sessoes`, `habitos`, `habitos_concluidos`, `frequencias_anteriores` |
| [Notificações](Back-end/notification-service/src/main/resources/db/migration/V1__initial.sql) | `flyway_notification_history` | `notificacoes` |

Use um banco exclusivo do MindFocus. A linha de base 0 permite que cada serviço aplique sua V1 mesmo quando o outro já criou tabelas. O Flyway verifica as migrações aplicadas e executa as pendentes. O Hibernate confere o mapeamento das entidades. A aplicação não verifica se existem tabelas de outros projetos nesse banco.

A [V2 de hábitos](Back-end/habito-service/src/main/resources/db/migration/V2__configuracao_diaria.sql) guarda tipo, meta e unidade em cada registro diário. Para registros já existentes, usa a configuração do hábito no momento da migração. As configurações anteriores não estavam armazenadas.

A [V3 de hábitos](Back-end/habito-service/src/main/resources/db/migration/V3__revisao_habito.sql) adiciona um contador de revisão e exige o vínculo de cada registro diário com o hábito. Atualize o frontend e a API de hábitos juntos. Clientes antigos precisam enviar a [revisão do hábito](Back-end/README.md#revisão-do-hábito) ao editar, excluir, registrar ou desfazer.

A [V4 de hábitos](Back-end/habito-service/src/main/resources/db/migration/V4__sessoes.sql) registra as sessões no MySQL. Atualize as duas APIs juntas e entre novamente após a atualização. Os tokens anteriores não têm o identificador da sessão. As rotas privadas de notificações precisam da V4 de hábitos aplicada no banco comum.

A [V5 de hábitos](Back-end/habito-service/src/main/resources/db/migration/V5__frequencias.sql) guarda o histórico de frequências. Antes dela, todos os registros eram diários. Em hábitos semanais ou mensais com registros, a V5 mantém os anteriores como diários e usa o último valor como total do período correspondente. Para hábitos sem registros, a frequência cadastrada vale desde a criação. Atualize o frontend e a API de hábitos juntos para exibir os [períodos e dias sem meta](Front-end/README.md#histórico).

Para mudar uma tabela, crie o próximo arquivo SQL na pasta `src/main/resources/db/migration` do serviço responsável, por exemplo `V6__descricao.sql` em hábitos. Preserve os arquivos já aplicados para evitar divergências de checksum. Cada serviço tem sua própria numeração.

Em `infra`, após `npm ci`, execute `npm run test:migrations`. O [teste](infra/tests/migrations.mjs) cria um MySQL descartável, inicia os dois serviços, verifica as tabelas e confere se os históricos permanecem iguais após o reinício. O mesmo MySQL recebe uma base separada com registros diários, semanais e mensais para conferir a passagem da V4 para a V5. O [cenário de sessões](infra/tests/sessions.mjs) usa o mesmo reinício para verificar uma sessão ativa e outra encerrada nas duas APIs. Execute separadamente de `npm test`, pois as suítes usam as mesmas portas. Para trocar as portas, defina `TEST_HABITO_PORT` e `TEST_NOTIFICATION_PORT`.

#### Recriar a demonstração do zero

Os dados acadêmicos são fictícios. Se quiser recomeçar ou se o banco local ficar incompatível após mudanças no esquema, execute na raiz do repositório após o [início rápido](#início-rápido). **O primeiro comando remove os volumes de MySQL e RabbitMQ deste Compose, inclusive contas, hábitos e mensagens.** Para apenas parar a aplicação, omita `--volumes`.

```sh
docker compose -f infra/docker-compose.yml down --volumes
docker compose -f infra/docker-compose.yml up -d --build --wait
```

O Flyway recria as tabelas na inicialização. Cadastre uma nova conta para usar a aplicação. Se o navegador ainda tiver uma sessão antiga, saia e faça login novamente.

### Frontend

Use Node 20.19 na série 20 ou 22.12+ e npm na pasta `Front-end`.

```sh
npm ci
npm run lint
npm run build
```

O lint exige zero avisos. O build executa o TypeScript antes de gerar os arquivos de produção em `dist`.

### Integração contínua

O [workflow de CI](.github/workflows/ci.yml) verifica pushes e pull requests com mudanças além de Markdown. Ele executa a suíte padrão de cada serviço duas vezes no Windows e no Linux com JDK 17. No Linux, também verifica o lint e o build do frontend, executa os testes com Testcontainers e valida as migrações e os fluxos HTTP e Chrome nos dois perfis da aplicação. O ensaio de apresentação (`npm run test:demo`) continua local.

## Execução com Docker Compose

O [Compose de desenvolvimento](infra/docker-compose.yml) usa o projeto `mindfocus-local` e volumes persistentes próprios. Siga o [início rápido](#início-rápido). Versões anteriores com o nome `infra` têm volumes separados. Pare a pilha antiga se ela ainda ocupar as portas. Ao trocar `MYSQL_DATABASE`, ajuste também `SPRING_DATASOURCE_URL`. O padrão é `mindfocus`.

| Serviço | Porta no contêiner | Acesso local padrão |
| --- | --- | --- |
| MySQL 8.0 | 3306 | Apenas na rede do Compose |
| RabbitMQ | 5672 e 15672 | AMQP em 5673 no host e [painel](http://localhost:15672) |
| Hábitos | 8080 | [API de hábitos](http://localhost:8080) |
| Notificações | 8090 | [API de notificações](http://localhost:8090) |
| Frontend | 80 | [Aplicação](http://localhost:5173) |

Para parar a pilha preservando os volumes, execute `docker compose -f infra/docker-compose.yml down`.

## Desenvolvimento fora dos contêineres

Use JDK 17 ou 21, MySQL 8.0 e RabbitMQ. Crie o banco de desenvolvimento e configure as conexões **antes** de iniciar os serviços. Confira `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` e as [variáveis do broker e do JWT](Back-end/README.md#configuração-local) nos dois processos. Mantenha valores pessoais fora do Git.

Em terminais separados, entre em `Back-end/habito-service` e `Back-end/notification-service`. Em cada pasta, execute `.\mvnw.cmd spring-boot:run` no Windows ou `./mvnw spring-boot:run` no Linux.

Em `Front-end`, use Node 20.19 na série 20 ou 22.12+ e execute `npm ci` e `npm run dev`. Consulte a [configuração das duas APIs no Vite](Front-end/README.md#configuração-de-ambiente).

## Mensageria

Crie, edite e exclua um hábito. Abra o [sino no dashboard](Front-end/README.md#notificações-internas) para conferir um aviso por ação e marcar um deles como lido. Registrar progresso ou concluir uma meta não gera aviso. O [contrato do RabbitMQ](Back-end/README.md#integração-com-rabbitmq) descreve a entrega e a recuperação de mensagens.

Em um broker novo, o projeto declara apenas `habito.criado.listener.queue` e `habito.criado.listener.queue.errors`. Volumes antigos preservam as filas duráveis e os vínculos anteriores. No [painel local](http://localhost:15672), em **Exchanges → mindfocus.event.exchange → Bindings**, use **Unbind** nos vínculos antigos de `mindfocus.notification.queue`, `mindfocus.habito.queue`, `mindfocus.audit.queue` e `mindfocus.schedule.queue`, se existirem. Isso interrompe as cópias sem apagar as mensagens ou alterar o MySQL. Mantenha o vínculo com `habito.criado.listener.queue`.

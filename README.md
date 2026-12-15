# MindFocus - Sistema de Gerenciamento de Hábitos

## Integrantes do Grupo
- Nicolas Rotta (Front-end, Back-end, Mensageria e Docker)

## Descrição do Sistema
O MindFocus permite criar e acompanhar hábitos, registrar progresso diário, consultar sequências e receber notificações internas sobre alterações nos hábitos.

**Público Alvo**: Pessoas interessadas em desenvolvimento pessoal, produtividade e bem-estar, como profissionais ocupados, estudantes ou qualquer um buscando hábitos saudáveis (ex: exercícios, leitura, hidratação).

## Tecnologias Usadas
- **Back-end**: Spring Boot (Java 17), Spring security para segurança, validation para validações, JPA/Hibernate para persistência, RabbitMQ para mensageria assíncrona.
- **Front-end**: React TS (com Vite para build), Axios para chamadas API.
- **Banco de Dados**: MySQL.
- **Mensageria**: RabbitMQ para eventos (produzidos pelo habito-service e consumidos pelo notification-service).
- **Containerização**: Docker e Docker Compose para deploy e ambiente de desenvolvimento.
- **Outros**: JWT para autenticação, Spring Mail para emails, SLF4J para logs.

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

Use Docker Compose com contêineres Linux, Node 20.19+ e Chrome. Na pasta `infra`, execute os comandos abaixo em sequência. Reserve as portas locais 18080 e 18090 para as APIs de teste.

```sh
npm ci
npm test
npm test -- --local
```

Cada execução cria um projeto Compose exclusivo com três usuários fictícios, banco e filas próprios. O teste cobre cadastro e login por e-mail ou telefone, edição do perfil em duas abas, exclusão, isolamento entre contas, falhas de rede, expiração simulada, logout, hábitos e histórico. Também simula falhas na gravação das notificações, reentrega, envio à fila de erros e reprocessamento. Consulte os [contratos HTTP](Back-end/README.md) e o [comportamento do cliente](Front-end/README.md#autenticação). A limpeza remove os recursos do projeto de teste ao final, inclusive em caso de falha.

`npm test` usa o perfil Spring `docker` e mede as consultas do dashboard e da rotina no build de produção. `npm test -- --local` repete os fluxos com o perfil padrão dos serviços, apontando para o mesmo tipo de infraestrutura descartável. Para usar o Edge, defina `BROWSER_CHANNEL=msedge`. Consulte os resultados de referência na [etapa 1B](PLAN.md).

### Migrações MySQL

Cada serviço usa Flyway na inicialização e o Hibernate valida o resultado com `ddl-auto=validate`. A suíte H2 é a única exceção. As duas aplicações usam o mesmo banco MySQL 8.0.

| Serviço | Histórico | Tabelas da versão 1 |
| --- | --- | --- |
| [Hábitos](Back-end/habito-service/src/main/resources/db/migration/V1__initial.sql) | `flyway_habito_history` | `usuarios`, `habitos`, `habitos_concluidos` |
| [Notificações](Back-end/notification-service/src/main/resources/db/migration/V1__initial.sql) | `flyway_notification_history` | `notificacoes` |

**Confira o banco de destino antes da implantação.** Os serviços usam um bloqueio MySQL por banco durante a validação e a migração. Aceitam um banco vazio, tabelas reconhecidas do outro serviço ou o legado de `d966de4`. Um conjunto parcial de tabelas de um serviço ou uma tabela desconhecida interrompe a inicialização antes da criação do histórico. A linha de base 0 permite aplicar a V1 em um banco reconhecido já ocupado.

O Flyway valida o histórico e os checksums de cada serviço. Antes e depois da migração, a aplicação compara os metadados do MySQL com o contrato da versão instalada. As duas cópias de `db/schema/V1.txt` descrevem as quatro tabelas originais. Com versões diferentes, cada serviço exige o contrato exato de suas tabelas e verifica se o outro preservou a estrutura da V1 e tem histórico sem falhas.

**Para expandir o esquema**, mantenha os arquivos aplicados intactos. Gere o contrato `db/schema/V<versão>.txt` a partir do resultado de `db/schema/metadata.sql` em uma cópia de teste migrada. Una as duas colunas com um espaço por linha, sem espaços finais. Revise a diferença. Publique primeiro uma versão compatível com as duas estruturas, com o novo contrato. Ensaie o avanço, o retorno ao binário compatível e dois reinícios antes de implantar a migração. A versão `ce155cb` exige a estrutura V1 e falha ao reiniciar sobre a expansão de teste.

**Para recuperar uma migração interrompida**, suspenda as gravações e preserve o banco afetado, os logs e os dois históricos. Uma operação DDL pode ter sido efetivada antes da falha. Restaure o backup anterior em outro banco isolado, compare os dados e os históricos com os registros do backup e reconcilie gravações posteriores. Valide os dois serviços na versão compatível e ensaie a migração corrigida na cópia antes de retomar as gravações. Evite apagar o histórico, executar reparos automáticos ou ativar `ddl-auto=update`.

**Para reproduzir**, use um clone com o commit `d966de4`, Docker com contêineres Linux, Git e Node. Em `infra`, após `npm ci`, execute `npm run test:migrations`. O [ensaio](infra/tests/migrations.mjs) usa `git archive` para compilar os serviços antigos. A V2 só existe nos contêineres descartáveis. Para repetir uma parte, acrescente `-- fresh`, `-- legacy` ou `-- recovery`. Por padrão, as suítes usam 18080 e 18090. Execute em sequência ou reserve portas distintas com `TEST_HABITO_PORT` e `TEST_NOTIFICATION_PORT`.

### Frontend

Use Node 20.19+ e npm na pasta `Front-end`.

```sh
npm ci
npm run lint
npm run build
```

O [registro do ESLint](Front-end/eslint-suppressions.json) limita as ocorrências existentes por arquivo e regra. Novos avisos, contagens maiores ou permissões que sobraram após uma correção fazem o lint falhar. Depois de corrigir uma ocorrência, execute `npm run lint -- --prune-suppressions`, confira a redução no diff e inclua o registro atualizado no commit. Execute `npm run lint` novamente.

### Integração contínua

O [workflow de CI](.github/workflows/ci.yml) verifica pushes e pull requests com mudanças além de Markdown. Executa a suíte padrão de cada serviço duas vezes no Windows e no Linux, com JDK 17. Os jobs Linux também executam os testes de integração e os fluxos completos com Docker. O frontend passa por instalação, lint e build.

## Execução com Docker Compose

O [Compose de desenvolvimento](infra/docker-compose.yml) utiliza volumes persistentes. Confira a configuração local e leia as [orientações de migração](#migrações-mysql) antes de iniciá-lo. Se alterar `MYSQL_DATABASE`, ajuste também o banco em `SPRING_DATASOURCE_URL`. Os dois serviços usam a mesma URL, cujo padrão aponta para `mindfocus`.

Na raiz do repositório, valide o arquivo e inicie a aplicação.

```sh
docker compose -f infra/docker-compose.yml config --quiet
docker compose -f infra/docker-compose.yml up -d --build
```

| Serviço | Porta no contêiner | Acesso local padrão |
| --- | --- | --- |
| MySQL 8.0 | 3306 | Apenas na rede do Compose |
| RabbitMQ | 5672 e 15672 | AMQP em 5672 e [painel](http://localhost:15672) |
| Hábitos | 8080 | [API de hábitos](http://localhost:8080) |
| Notificações | 8090 | [API de notificações](http://localhost:8090) |
| Frontend | 80 | [Aplicação](http://localhost:5173) |

Para parar a pilha preservando os volumes, execute `docker compose -f infra/docker-compose.yml down`.

## Desenvolvimento fora dos contêineres

Use JDK 17 ou 21, MySQL 8.0 e RabbitMQ. Crie o banco de desenvolvimento e configure as conexões **antes** de iniciar os serviços. Confira `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` e as variáveis `SPRING_RABBITMQ_*` de cada serviço. Mantenha valores pessoais fora do Git.

Em terminais separados, entre em `Back-end/habito-service` e `Back-end/notification-service`. Em cada pasta, execute `.\mvnw.cmd spring-boot:run` no Windows ou `./mvnw spring-boot:run` no Linux.

Em `Front-end`, use Node 20.19+ e execute `npm ci` e `npm run dev`. Consulte a [configuração das duas APIs no Vite](Front-end/README.md#configuração-de-ambiente).

## Mensageria

O serviço de hábitos publica eventos de criação, edição e exclusão. O serviço de notificações consome os eventos pelo RabbitMQ e grava notificações internas. A conclusão diária ainda não publica evento. Consulte a [revisão das filas e da recuperação](PLAN.md) para as limitações de entrega.

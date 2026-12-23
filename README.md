# MindFocus

O MindFocus é um diário de hábitos para acompanhar metas diárias, semanais e mensais. Você pode marcar uma atividade como feita ou registrar uma quantidade, como páginas lidas, e consultar o progresso no calendário.

Projeto acadêmico de [Nicolas Rotta](https://github.com/nicolasRotta1), desenvolvido com React, TypeScript e dois serviços Spring Boot.

[Início rápido](#início-rápido) · [Demonstração](#roteiro-de-apresentação) · [Arquitetura](#arquitetura) · [Testes](#executar-as-verificações) · [GitHub Actions](https://github.com/nicolasRotta1/MindFocus/actions/workflows/ci.yml)

![Painel Hoje com dados fictícios. Marina leu 4 de 10 páginas, concluiu a caminhada e manteve uma sequência de 5 dias.](docs/painel.png)

## Início rápido

Use **Git**, **Docker com Compose e contêineres Linux** e **Node.js 22.12+**. A série 20 do Node também funciona a partir da versão 20.19. O Compose compila as aplicações dentro dos contêineres. O Node local gera as credenciais da demonstração.

```sh
git clone https://github.com/nicolasRotta1/MindFocus.git
cd MindFocus
```

Se já clonou o projeto, comece aqui, na raiz do repositório.

```sh
node infra/init-env.mjs
docker compose -f infra/docker-compose.yml config --quiet
docker compose -f infra/docker-compose.yml up -d --build --wait
```

Abra **[localhost:5173](http://localhost:5173)**, clique em **Começar agora** e crie uma conta fictícia com e-mail ou telefone. Depois, entre com o contato cadastrado e a senha.

O [gerador](infra/init-env.mjs) cria `infra/.env` com três senhas e uma chave JWT. Ele preserva arquivos existentes. Se estiver atualizando uma instalação antiga, confira os quatro campos do [modelo](infra/.env.example). Guarde o arquivo enquanto usar os mesmos volumes e mantenha as credenciais fora do Git.

Para encerrar a aplicação e **manter os dados**, execute na raiz do projeto.

```sh
docker compose -f infra/docker-compose.yml down
```

## Como acompanhar uma meta

Em **Hoje**, escolha **Adicionar hábito**. Selecione **Sim ou não** para uma atividade como caminhar ou **Quantitativo** para uma meta como ler 30 páginas por semana.

| Frequência | Período | Quando o progresso reinicia |
| --- | --- | --- |
| Diária | Um dia | À meia-noite |
| Semanal | Segunda-feira a domingo | Segunda-feira |
| Mensal | Do dia 1 ao último dia do mês | Dia 1 do mês seguinte |

Cada período tem **um único total editável**. Se você registrou 12 páginas na segunda e leu mais 8 na terça, use **Corrigir progresso** e informe **20**. O cartão mostrará 20 de 30 páginas. **Desregistrar** remove apenas o total do período atual.

- **Hoje** mostra os cartões, as sequências e o gráfico dos últimos sete dias. Os filtros alteram a lista e preservam o resumo geral.
- **Ver histórico** mostra os valores e as metas de um hábito. A meta em andamento aparece hoje. Depois do encerramento, ela aparece uma vez, na data de fechamento.
- **Rotina** reúne as metas previstas em cada data. Ler 4 de 10 páginas já conta como progresso. Dias sem metas ficam fora da taxa de conclusão. Um dia com metas só conta como completo se todas forem atingidas.
- O **sino de notificações** reúne os avisos de criação, edição e exclusão de hábitos. Registrar progresso ou concluir uma meta não gera aviso.

A API usa o fuso `America/Sao_Paulo` por padrão. Hoje, Rotina e o histórico individual se atualizam na virada do dia ou quando você volta à aba após esse horário. Consulte as [regras de edição e de histórico](Front-end/README.md#progresso-por-período).

## Roteiro de apresentação

1. Na página inicial, experimente o exemplo de leitura. Cadastre uma conta fictícia e faça login.
2. Em **Hoje**, crie o hábito diário “Ler” com meta quantitativa de **10 páginas**.
3. Registre **4 páginas**. Renomeie o hábito para “Ler antes de dormir” e confira que o cartão continua em **40%**.
4. Abra **Rotina**. Em uma conta nova, você verá **1 dia com progresso**, **0 dias completos** e **0% de conclusão**. Volte a **Hoje**.
5. Corrija o total para **10**. Filtre os hábitos concluídos, abra o histórico pelo ícone de relógio e recarregue a página. Confira o registro de **10/10** e visite **Rotina**. Agora a taxa é **100%**.
6. Volte a **Hoje** e abra o sino. Os avisos de criação e edição chegam em segundo plano. Se necessário, reabra o sino para atualizar a lista. Marque um aviso como lido e confira o contador.
7. Saia da conta e tente acessar [Rotina](http://localhost:5173/rotina) novamente. A aplicação deve pedir login.

O [ensaio automatizado](infra/tests/demo.mjs) repete esse percurso no Chrome em telas de 390 e 1.280 px. Veja [como executá-lo](#fluxos-completos-e-medições-com-docker).

## Arquitetura

```mermaid
flowchart LR
    Web["React + TypeScript"] -->|HTTP| H["API de hábitos"]
    Web -->|HTTP| N["API de notificações"]
    H -->|Contas, sessões e hábitos| DB[(MySQL)]
    H -->|Eventos de hábitos| Q[RabbitMQ]
    Q -->|Entrega| N
    N -->|Consulta sessões e grava avisos| DB
```

| Componente | Responsabilidade | Guia |
| --- | --- | --- |
| [Frontend](Front-end) | Interface em React 19, TypeScript e Vite, servida pelo Nginx no Compose | [Telas e configuração](Front-end/README.md) |
| [Serviço de hábitos](Back-end/habito-service) | Cadastro, login, perfil, metas, progresso e estatísticas | [Contratos HTTP](Back-end/README.md) |
| [Serviço de notificações](Back-end/notification-service) | Consumo de eventos, lista de avisos e confirmação de leitura | [API de notificações](Back-end/README.md#notificações-internas) |
| [Infraestrutura](infra) | Docker Compose, MySQL 8.0, RabbitMQ e ambientes de teste | [Configuração local](infra/README.md) |

Cada login cria uma sessão no MySQL. As duas APIs verificam o JWT e a sessão. Quando **Sair** é confirmado pelo servidor, o login atual deixa de valer nas duas APIs. Se o pedido não chegar ao servidor, o navegador remove o token local e a sessão pode continuar válida até expirar. A exclusão da conta encerra todas as sessões. Para evitar que uma aba sobrescreva alterações de outra, a API de hábitos exige a [revisão do hábito](Back-end/README.md#revisão-do-hábito) nas alterações.

### Mensageria

O serviço de hábitos salva a criação, edição ou exclusão antes de tentar publicar o evento no RabbitMQ. Se o serviço de notificações estiver parado, a fila guarda os eventos recebidos até ele voltar. Se o próprio RabbitMQ estiver indisponível na publicação, o hábito continua salvo, mas o aviso pode se perder. Não há reenvio automático pelo produtor. O [guia de mensageria](Back-end/README.md#integração-com-rabbitmq) explica a entrega, as novas tentativas e a recuperação de mensagens.

<details>
<summary>Filas de instalações anteriores</summary>

Um ambiente novo usa `habito.criado.listener.queue` para entrega e `habito.criado.listener.queue.errors` para erros. Volumes antigos podem manter vínculos que geram cópias extras.

No [painel do RabbitMQ](http://localhost:15672), abra **Exchanges → mindfocus.event.exchange → Bindings**. Use **Unbind** somente nos vínculos antigos de `mindfocus.notification.queue`, `mindfocus.habito.queue`, `mindfocus.audit.queue` e `mindfocus.schedule.queue`, se existirem. Isso mantém as mensagens armazenadas. Preserve o vínculo de `habito.criado.listener.queue`.

</details>

## Execução com Docker Compose

O [Compose de desenvolvimento](infra/docker-compose.yml) usa o projeto `mindfocus-local`. Os volumes do MySQL e do RabbitMQ persistem após o comando `down`. Se uma instalação antiga chamada `infra` ocupar as mesmas portas, pare-a antes de iniciar o ambiente atual.

| Serviço | Acesso local padrão |
| --- | --- |
| Aplicação | [localhost:5173](http://localhost:5173) |
| API de hábitos | [Verificar saúde na porta 8080](http://localhost:8080/actuator/health) |
| API de notificações | [Verificar saúde na porta 8090](http://localhost:8090/actuator/health) |
| RabbitMQ | AMQP na porta `5673` do host e [painel na porta 15672](http://localhost:15672) |
| MySQL | Apenas na rede do Compose, em `mysql:3306` |

Se a página não abrir, confira o estado dos cinco serviços e os últimos registros das APIs.

```sh
docker compose -f infra/docker-compose.yml ps
docker compose -f infra/docker-compose.yml logs --tail 50 habito-service notification-service
```

### Recriar a demonstração do zero

> [!WARNING]
> O comando `down --volumes` apaga contas, sessões, hábitos, registros, avisos e mensagens deste ambiente local. Use-o somente para reiniciar a demonstração com dados descartáveis.

```sh
docker compose -f infra/docker-compose.yml down --volumes
docker compose -f infra/docker-compose.yml up -d --build --wait
```

O Flyway recria as tabelas durante a inicialização. Cadastre uma nova conta para continuar.

### Migrações MySQL

Os dois serviços compartilham um banco exclusivo do MindFocus. Cada um aplica suas migrações com o Flyway e valida as entidades com o Hibernate. Se mudar `MYSQL_DATABASE`, ajuste também `SPRING_DATASOURCE_URL`.

| Serviço | Histórico do Flyway | Tabelas gerenciadas |
| --- | --- | --- |
| [Hábitos](Back-end/habito-service/src/main/resources/db/migration) | `flyway_habito_history` | `usuarios`, `sessoes`, `habitos`, `habitos_concluidos`, `frequencias_anteriores` |
| [Notificações](Back-end/notification-service/src/main/resources/db/migration) | `flyway_notification_history` | `notificacoes` |

<details>
<summary>Atualização de bancos existentes e novas migrações</summary>

Atualize a interface e as duas APIs juntas. A linha de base 0 permite que cada serviço aplique sua V1 mesmo quando o outro já criou tabelas.

- A [V2](Back-end/habito-service/src/main/resources/db/migration/V2__configuracao_diaria.sql) guarda tipo, meta e unidade em cada registro. Para registros antigos, usa a configuração disponível na migração.
- A [V3](Back-end/habito-service/src/main/resources/db/migration/V3__revisao_habito.sql) adiciona a revisão do hábito e torna obrigatório o vínculo de cada registro com o hábito.
- A [V4](Back-end/habito-service/src/main/resources/db/migration/V4__sessoes.sql) persiste sessões. Quem usava uma versão anterior precisa entrar novamente.
- A [V5](Back-end/habito-service/src/main/resources/db/migration/V5__frequencias.sql) mantém o histórico de frequências. Em hábitos semanais e mensais, usa o último registro como total do período e preserva os anteriores como diários. Sem registros, a frequência atual vale desde a criação.
- A [V6](Back-end/habito-service/src/main/resources/db/migration/V6__status_habito.sql) converte o antigo status `ATRASADO` em `CONCLUIDO` ou `PENDENTE` conforme o campo `concluido`. Os registros de progresso são preservados.

Para mudar o esquema, crie o próximo SQL na pasta `src/main/resources/db/migration` do serviço responsável. Cada serviço tem numeração própria. Preserve os arquivos já aplicados para evitar divergências de checksum.

</details>

## Desenvolvimento fora dos contêineres

Use JDK 17 ou 21, MySQL 8.0, RabbitMQ e Node.js 22.12+ ou 20.19 na série 20. Crie o banco e configure as [variáveis dos serviços](Back-end/README.md#configuração-local) nos dois processos Java. O Maven não lê `infra/.env` automaticamente.

Abra um terminal por componente. Execute os comandos dentro da pasta indicada.

| Pasta | PowerShell | Linux |
| --- | --- | --- |
| `Back-end/habito-service` | `.\mvnw.cmd spring-boot:run` | `./mvnw spring-boot:run` |
| `Back-end/notification-service` | `.\mvnw.cmd spring-boot:run` | `./mvnw spring-boot:run` |
| `Front-end` | `npm ci` e depois `npm run dev` | `npm ci` e depois `npm run dev` |

Se as APIs usarem endereços diferentes dos padrões, ajuste as [variáveis do Vite](Front-end/README.md#configuração-de-ambiente).

## Executar as verificações

### Frontend

Na pasta `Front-end`, instale as dependências, execute o ESLint e gere o build de produção.

```sh
npm ci
npm run lint
npm run build
```

### Serviços Java

Execute em cada pasta de serviço, `Back-end/habito-service` e `Back-end/notification-service`. O Maven Wrapper baixa as dependências na primeira execução.

| Suíte | PowerShell | Linux |
| --- | --- | --- |
| Testes isolados com H2 e RabbitMQ simulado | `.\mvnw.cmd test` | `./mvnw test` |
| Integração com MySQL e RabbitMQ via Testcontainers, requer Docker | `.\mvnw.cmd "-Dtest=*IT" test` | `./mvnw '-Dtest=*IT' test` |

### Fluxos completos e medições com Docker

Use Docker Compose, Node.js e Chrome. Na pasta `infra`, execute `npm ci` uma vez. Depois, rode os comandos abaixo **um por vez**. Cada suíte cria e remove seu próprio ambiente com dados fictícios.

| Comando | O que verifica |
| --- | --- |
| `npm run test:demo` | Roteiro em celular e desktop, progresso parcial, tempo limite de gravação e saída sem conexão |
| `npm run test:migrations` | Banco vazio, migração da V4 até a V6 com registros e sessões após reinício |
| `npm test` | Fluxos HTTP e Chrome com perfil Spring `docker`, CORS, virada de dia, recuperação do consumidor e medições por rota |
| `npm test -- --local` | Perfil Spring `default`, navegador em UTC e gravação com o RabbitMQ indisponível, em ambiente Docker descartável |

As APIs de teste usam as portas `18080` e `18090`. Para alterá-las, defina `TEST_HABITO_PORT` e `TEST_NOTIFICATION_PORT`. Para usar Edge, defina `BROWSER_CHANNEL=msedge`.

### Desempenho do painel

Na [validação da etapa 8](docs/VALIDACOES.md#validação-local-da-etapa-8), a quantidade de requisições e consultas permaneceu igual com 1 e 50 hábitos. A [suíte de desempenho](infra/tests/flows.mjs) verifica os [limites por rota](docs/VALIDACOES.md#7d-interface-desempenho-e-regressão) no build de produção. O volume de dados retornado pela lista cresce com a quantidade de hábitos.

| Cenário | Requisições GET | Consultas SELECT |
| --- | ---: | ---: |
| Abertura de Hoje | 5 | 14 |
| Abertura de Rotina | 2 | 5 |
| Troca do intervalo para 7 ou 30 dias com 50 hábitos | 1 | 3 |

### Integração contínua

O [workflow de CI](.github/workflows/ci.yml) executa os testes Java duas vezes no Windows e no Linux com JDK 17. No Linux, também executa lint, build, Testcontainers, migrações e os dois perfis dos fluxos integrados. O ensaio de apresentação é local. Alterações exclusivas em Markdown ficam fora do workflow.

[Histórico de execuções no GitHub Actions](https://github.com/nicolasRotta1/MindFocus/actions/workflows/ci.yml) · [Plano de refatoração e resultados](PLAN.md)

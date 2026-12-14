# MindFocus - Sistema de Gerenciamento de Hábitos

## Integrantes do Grupo
- Nicolas Rotta (Front-end, Back-end, Mensageria e Docker)

## Descrição do Sistema
O MindFocus é um aplicativo web para gerenciamento de hábitos diários, projetado para ajudar usuários a construir rotinas consistentes e produtivas. Ele permite criar, rastrear e concluir hábitos, com recursos como streaks (sequências de dias consecutivos). O sistema resolve o problema de falta de motivação e organização em rotinas pessoais, oferecendo notificações para lembretes .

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

Cada execução cria um projeto Compose exclusivo com três usuários fictícios, banco e filas próprios. O teste cobre cadastro e login por e-mail ou telefone, edição e exclusão do perfil, isolamento entre contas, falhas de rede, expiração simulada, logout, hábitos, histórico e entrega de notificação. Consulte os [contratos HTTP](Back-end/README.md) e o [comportamento do cliente](Front-end/README.md#autenticação). A limpeza remove os recursos do projeto de teste ao final, inclusive em caso de falha.

`npm test` usa o perfil Spring `docker` e mede as consultas do dashboard e da rotina no build de produção. `npm test -- --local` repete os fluxos com o perfil padrão dos serviços, apontando para o mesmo tipo de infraestrutura descartável. Para usar o Edge, defina `BROWSER_CHANNEL=msedge`. Consulte os resultados de referência na [etapa 1B](PLAN.md).

### Migrações MySQL

Cada serviço usa Flyway na inicialização e o Hibernate valida o resultado com `ddl-auto=validate`. A suíte H2 é a única exceção. As duas aplicações usam o mesmo banco MySQL 8.0.

| Serviço | Histórico | Tabelas da versão 1 |
| --- | --- | --- |
| [Hábitos](Back-end/habito-service/src/main/resources/db/migration/V1__initial.sql) | `flyway_habito_history` | `usuarios`, `habitos`, `habitos_concluidos` |
| [Notificações](Back-end/notification-service/src/main/resources/db/migration/V1__initial.sql) | `flyway_notification_history` | `notificacoes` |

O início na versão 0 permite aplicar a V1 mesmo quando o outro serviço já criou tabelas. A V1 cria apenas tabelas ausentes. Antes de migrar, cada serviço aceita seu conjunto vazio sem histórico ou compara o conjunto inteiro com o DDL de referência do commit `d966de4`. A verificação de `SHOW CREATE TABLE` é estrita, inclusive para nomes de índices, ordem de colunas e collation. Diferenças podem interromper a inicialização mesmo em esquemas funcionalmente semelhantes.

Antes de atualizar uma base existente, faça backup e ensaie a restauração numa cópia. Se a validação falhar, compare a tabela indicada com a V1. Preserve o histórico e reconcilie a diferença em uma cópia antes de repetir a implantação. Não use `ddl-auto=update` para contornar uma divergência. Para evoluir o esquema, adicione outra migração numerada no serviço responsável e atualize a verificação de estrutura para a nova versão. Preserve os arquivos já aplicados.

Para reproduzir o ensaio local, use um clone com o commit `d966de4` disponível, Docker Desktop com contêineres Linux, Git e Node. Em `infra`, após `npm ci`, execute `npm run test:migrations`. O [ensaio](infra/tests/migrations.mjs) compila os serviços anteriores via `git archive`, usa bases descartáveis e testa as duas ordens de inicialização, reinício, atualização, retorno à versão anterior e rejeição de esquemas alterados. As portas 18080 e 18090 precisam estar livres. Execute separadamente de `npm test`.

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

## Como Rodar o Back-end
O back-end consiste em dois serviços: `habito-service` (gerenciamento de hábitos) e `notification-service` (notificações).

### Pré-requisitos
- Java 17+ (JDK).
- Maven 3.8+.
- MySQL rodando localmente (crie banco `mindfocus`).
- RabbitMQ rodando (use Docker ou instale localmente).

### Passos
1. Clone o repositório: `git clone <repo-url>`.
2. Vá para cada pasta de serviço:
   - Para `habito-service`:
     ```
     cd Back-end/habito-service
     mvn clean install
     mvn spring-boot:run
     ```
   - Para `notification-service`:
     ```
     cd Back-end/notification-service
     mvn clean install
     mvn spring-boot:run
     ```
3. Configure `application.properties` com credenciais de banco, RabbitMQ e email.
4. Acesse: `habito-service` em http://localhost:8080, `notification-service` em http://localhost:8090.

## Como Rodar o Front-end
O front-end é um app React.

### Pré-requisitos
- Node.js 18+ e npm/yarn.

### Passos
1. Vá para a pasta: `cd Front-end`.
2. Instale dependências: `npm install`.
3. Rode o dev server: `npm run dev`).
4. Acesse em http://localhost:5173.
5. Configure o Axios para apontar para o back-end (ex: baseURL = 'http://localhost:8080').

## Execução com Docker / Docker Compose
Para subir o sistema completo de forma integrada, use Docker Compose. Isso inclui banco, RabbitMQ, back-end e front-end.

### Passo 1: acesse a pasta infra usando o comando
```
cd infra
```
### Passo 2: De build e suba os containers com o comando:
```
docker compose up -d --build
```
Isso irá subir:
- PostgreSQL (banco)
- RabbitMQ (mensageria)
- Habito-service (Spring Boot)
- Notification-service (Spring Boot)
- Frontend (React)

### Portas Utilizadas
| Serviço             | Porta Interna | Porta Exposta | Acessível em                          |
|---------------------|---------------|---------------|---------------------------------------|
| PostgreSQL          | 5432          | 5432          | localhost:5432                        |
| RabbitMQ            | 5672 / 15672  | 5672 / 15672  | http://localhost:15672 (UI)           |
| Habito-service      | 8080          | 8080          | http://localhost:8080                 |
| Notification-service| 8090          | 8090          | http://localhost:8090                 |
| Front-end           | 5173          | 5173          | http://localhost:5173                 |

### docker-compose.yml
```yaml
version: "3.9"
services:
  # ============================================
  # Database - PostgreSQL (ajustado para consistência; use MySQL se preferir)
  # ============================================
  postgres:
    image: postgres:16-alpine
    container_name: mindfocus-postgres
    restart: unless-stopped
    environment:
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-admin}
      POSTGRES_DB: ${POSTGRES_DB:-mindfocus}
      POSTGRES_USER: ${POSTGRES_USER:-mindfocus_user}
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - mindfocus-network
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U mindfocus_user -d mindfocus"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 30s

  # ============================================
  # Message Broker - RabbitMQ
  # ============================================
  rabbitmq:
    image: rabbitmq:3-management-alpine
    container_name: mindfocus-rabbitmq
    restart: unless-stopped
    environment:
      RABBITMQ_DEFAULT_USER: ${RABBITMQ_DEFAULT_USER:-guest}
      RABBITMQ_DEFAULT_PASS: ${RABBITMQ_DEFAULT_PASS:-guest}
    ports:
      - "5672:5672" # AMQP port
      - "15672:15672" # Management UI
    volumes:
      - rabbitmq_data:/var/lib/rabbitmq
    networks:
      - mindfocus-network
    healthcheck:
      test: ["CMD", "rabbitmq-diagnostics", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 30s

  # ============================================
  # Backend - Habito Service
  # ============================================
  habito-service:
    build:
      context: ./Back-end/habito-service
      dockerfile: Dockerfile
    container_name: mindfocus-habito-service
    restart: unless-stopped
    environment:
      SPRING_DATASOURCE_URL: ${SPRING_DATASOURCE_URL:-jdbc:postgresql://postgres:5432/mindfocus}
      SPRING_DATASOURCE_USERNAME: ${SPRING_DATASOURCE_USERNAME:-mindfocus_user}
      SPRING_DATASOURCE_PASSWORD: ${SPRING_DATASOURCE_PASSWORD:-admin}
      SPRING_RABBITMQ_HOST: ${SPRING_RABBITMQ_HOST:-rabbitmq}
      SPRING_RABBITMQ_PORT: ${SPRING_RABBITMQ_PORT:-5672}
      SPRING_RABBITMQ_USERNAME: ${SPRING_RABBITMQ_USERNAME:-guest}
      SPRING_RABBITMQ_PASSWORD: ${SPRING_RABBITMQ_PASSWORD:-guest}
      JWT_SECRET: ${JWT_SECRET:-nicolocoloco}
      JWT_ISSUER: ${JWT_ISSUER:-mindfocus-backend}
      JWT_EXPIRATION_HOURS: ${JWT_EXPIRATION_HOURS:-24}
    ports:
      - "8080:8080"
    depends_on:
      postgres:
        condition: service_healthy
      rabbitmq:
        condition: service_healthy
    networks:
      - mindfocus-network
    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost:8080/actuator/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 60s

  # ============================================
  # Backend - Notification Service
  # ============================================
  notification-service:
    build:
      context: ./Back-end/notification-service
      dockerfile: Dockerfile
    container_name: mindfocus-notification-service
    restart: unless-stopped
    environment:
      SPRING_RABBITMQ_HOST: ${SPRING_RABBITMQ_HOST:-rabbitmq}
      SPRING_RABBITMQ_PORT: ${SPRING_RABBITMQ_PORT:-5672}
      SPRING_RABBITMQ_USERNAME: ${SPRING_RABBITMQ_USERNAME:-guest}
      SPRING_RABBITMQ_PASSWORD: ${SPRING_RABBITMQ_PASSWORD:-guest}
      SPRING_MAIL_HOST: ${SPRING_MAIL_HOST:-smtp.gmail.com}
      SPRING_MAIL_PORT: ${SPRING_MAIL_PORT:-587}
      SPRING_MAIL_USERNAME: ${SPRING_MAIL_USERNAME:-}
      SPRING_MAIL_PASSWORD: ${SPRING_MAIL_PASSWORD:-}
    ports:
      - "8090:8090"
    depends_on:
      rabbitmq:
        condition: service_healthy
    networks:
      - mindfocus-network
    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost:8090/actuator/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 60s

  # ============================================
  # Frontend - React
  # ============================================
  frontend:
    build:
      context: ./Front-end
      dockerfile: Dockerfile
    container_name: mindfocus-frontend
    restart: unless-stopped
    ports:
      - "5173:80"
    networks:
      - mindfocus-network
    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost/"]
      interval: 30s
      timeout: 5s
      retries: 3

# ============================================
# Networks
# ============================================
networks:
  mindfocus-network:
    driver: bridge

# ============================================
# Volumes
# ============================================
volumes:
  postgres_data:
    driver: local
  rabbitmq_data:
    driver: local
```

## Explicação Simples da Mensageria
A mensageria é usada para comunicação assíncrona entre serviços via RabbitMQ.

- **Quem Produz**: O `habito-service` produz eventos (ex: "hábito criado", "hábito concluído") e envia para filas no RabbitMQ.
- **Quem Consome**: O `notification-service` consome esses eventos das filas e envia notificações (ex: email ou push) para o usuário.

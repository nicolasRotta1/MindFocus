# Refatoração do MindFocus

**Estado em 14/12/2026** — a V1 da etapa 3A passou nos cenários originais. A revisão local de `ce155cb` reproduziu falha de reinício após uma expansão. Priorizar **3A.1 antes de alterar tabelas**. As correções de perfil e de entrega de notificações também permanecem abertas. Os ensaios da revisão foram pontuais, com dados sintéticos. Os itens em aberto ainda precisam de testes permanentes.

**CI remoto em pausa** — o [workflow da etapa 2](https://github.com/nicolasRotta1/MindFocus/actions/runs/49172566445/attempts/2) continuou bloqueado por faturamento na segunda tentativa. O responsável abriu um chamado no GitHub. A etapa 3A foi verificada apenas localmente.

## Ordem de execução

| Prioridade | Entrega | Dependência |
| --- | --- | --- |
| Imediata | 3A.1. Evolução do esquema | Validar o destino e ensaiar V1 → V2, reinício e reversão. |
| Alta | 2. Edição concorrente do perfil | Evitar que uma aba desatualizada apague um contato. Pode avançar sem mudança de esquema. |
| Alta | 5. Recuperação no consumidor | Falha de entrega reproduzida em 1B. Antecipar a recuperação antes de 3B. Aplicar 3A.1 antes de persistir identificadores de eventos. |
| Seguinte | 3B. Edição e progresso | Preservar o estado diário na edição e resolver as regras de histórico antes de alterar os cálculos. |
| Seguinte | 4. Dashboard e histórico | Comparar com as medições de 1B sob as mesmas condições e os resultados esperados de 3B. |
| Após 4 | 5. Demais entregas | Concluir a recuperação no produtor, a revisão das filas e as decisões sobre preferências e retenção. |
| Fechamento | 6. Revisão integrada | Verificar as entregas anteriores em checkout limpo. |

Em cada fluxo, alterar API, cliente e testes juntos, atualizar o README afetado e validar a tela em celular e desktop. Manter atualizações de dependências e movimentações de arquivos em commits separados das mudanças de comportamento.

## Arquitetura proposta

Manter o monorepositório, React 19 com TypeScript e Vite, os dois serviços Spring Boot com Java 17, MySQL 8 e RabbitMQ. Organizar o código por funcionalidade à medida que cada fluxo for migrado.

| Componente | Responsabilidade e limite |
| --- | --- |
| [Front-end](Front-end/src) | Rotas e sessão comuns. Cada funcionalidade reúne componentes, estado, chamadas HTTP e tipos. A API calcula progresso e estatísticas. |
| [habito-service](Back-end/habito-service) | Identidade, perfil, hábitos, registros diários e consultas do dashboard. Controladores validam a entrada e delegam os casos de uso. O serviço controla as transações e publica eventos. |
| [notification-service](Back-end/notification-service) | Consumir eventos, persistir notificações e servir a lista, a contagem e a marcação de leitura. Referenciar o usuário por UUID. |
| [Infraestrutura](infra/docker-compose.yml) | Executar os cinco contêineres. Cada serviço controla as migrações de suas tabelas, inicialmente na mesma instância MySQL. |

Essa divisão preserva a entrega assíncrona e permite atualizar um serviço por vez. O custo é manter dois processos, compatibilidade de eventos e recuperação de falhas. Um monólito modular simplificaria a operação, mas exigiria migrar o consumidor e os contratos atuais. Reavaliar essa opção após medir o custo de manter o fluxo de notificações. Extrair outros serviços agora aumentaria o número de chamadas nos fluxos de hábitos e estatísticas.

## Diagnóstico anterior à etapa 1A

| Verificação | Resultado |
| --- | --- |
| `npm ci --offline --ignore-scripts` e `npm run build` em `Front-end` | Build de produção passou com Node 26.15.0. O Dockerfile usa Node 20. |
| `npm run lint` | 27 erros e 3 avisos, incluindo usos de `any` e dependências de hooks. Falta um script de testes no pacote. |
| `mvn -o test-compile` em cada serviço | Código e testes compilaram com Maven 3.9.11 local e JDK 21. O wrapper falhou ao iniciar no ambiente Windows usado. Os POMs usam Spring Boot 3.5.7 e 3.3.5, respectivamente. |
| `docker compose -f infra/docker-compose.yml config --quiet` | Configuração válida. A construção das imagens e a inicialização da pilha ainda precisam de validação. |

Os testes originais carregavam o contexto com a configuração de desenvolvimento, que aponta para MySQL local com `ddl-auto=update`. A etapa 1A isolou a suíte de testes.

## Etapas e critérios de aceite

### 1. Reproduzir o sistema com dados sintéticos

#### 1A. Tornar os testes existentes reproduzíveis

- [x] Validar os wrappers em cópias limpas no Windows e no Linux. Os dois `mvnw` têm modo Git `100755` e finais de linha LF. Os arquivos `mvnw.cmd` usam CRLF no Windows.
- [x] Isolar os dois `contextLoads` com H2 e RabbitMQ simulado em memória. Cada teste verifica a tabela e a fila vazias. As classes `*IT` com MySQL e RabbitMQ via Testcontainers ficam opcionais e fora da suíte padrão.
- [x] Configurar o [CI](.github/workflows/ci.yml) para repetir a suíte em Windows e Linux e executar instalação, lint e build do frontend. O ESLint limita as 30 ocorrências iniciais por arquivo e regra. Uma correção exige reduzir a referência.

**Aceite local 1A** — oito execuções bem-sucedidas em cópias limpas, com oito identificadores de banco H2 distintos, zero falhas e zero testes ignorados. Os recursos em memória foram descartados ao encerrar as JVMs. [Procedimento de execução](README.md#executar-as-verificações)

| Ambiente | Verificação | Resultado |
| --- | --- | --- |
| Windows, JDK 21 | `.\mvnw.cmd test` | Duas execuções por serviço passaram. |
| Ubuntu 24.04 no WSL, JDK 17 | `./mvnw test` | Duas execuções por serviço passaram. |
| Windows, Node 26 | `npm ci`, `npm run lint`, `npm run build` | Os três comandos passaram. |

**Validação com Docker** — os dois `*IT` passaram com MySQL 8 e RabbitMQ 3 em contêineres descartáveis. A primeira execução reproduziu um erro de TLS ao conectar ao broker. Os testes agora usam AMQP e o virtual host `/` do contêiner. No PowerShell, executar `.\mvnw.cmd "-Dtest=*IT" test` em cada serviço. O CI executa a integração no Linux.

**Revisão 1A** — os wrappers mantêm os modos e finais de linha previstos. Os testes H2 desativam Flyway. Os `*IT` sobem MySQL, mas os testes de contexto isolados não cobrem atualização do legado. O [workflow](.github/workflows/ci.yml) não executa `test:migrations`.

- [ ] Manter `npm run test:migrations` na validação local de mudanças no esquema. Quando o CI voltar, incluir o ensaio com o commit `d966de4` disponível no checkout e executar em sequência com os fluxos que usam as mesmas portas.

#### 1B. Caracterizar os fluxos e medir o custo atual

- [x] Subir cinco contêineres com [Compose isolado](infra/compose.test.yml), aguardando MySQL e RabbitMQ antes dos dois serviços. O teste remove contêineres, volumes, rede e imagens próprias ao terminar.
- [x] Validar cadastro, login, criação, conclusão e histórico por HTTP e pelo Chrome com dois usuários sintéticos. O [fluxo de navegador](infra/tests/flows.mjs) também recarrega o dashboard e abre o histórico individual.
- [x] Criar outro hábito e aguardar a notificação por até 30 segundos. Comparar as filas nos perfis Spring `default` e `docker` com serviços descartáveis.
- [x] Medir o dashboard sem filtros e os períodos de 7 e 30 dias inclusivos em `/rotina`. Em `infra`, executar `npm ci`, `npm test` e `npm test -- --local`. A coleta de métricas ocorre no perfil Docker.

**Falhas reproduzidas** — o healthcheck do serviço de hábitos exigia autenticação e o Nginx escutava em IPv4. As sondas agora consultam `127.0.0.1` e o endpoint de saúde de hábitos aceita a consulta sem login. No navegador, o cartão usado para hábitos sim/não omitia o botão de histórico. O teste falhou nesse clique, passou após a correção e confirmou um dia concluído após a recarga.

**Filas** — em ambos os perfis, após duas criações e uma conclusão por HTTP, a notificação chegou. A captura ocorreu antes do fluxo no navegador. Nenhuma fila tinha mensagens aguardando confirmação.

| Fila | Mensagens prontas | Consumidores |
| --- | ---: | ---: |
| `habito.criado.listener.queue` | 0 | 3 |
| `mindfocus.notification.queue` | 2 | 0 |
| `mindfocus.habito.queue` | 2 | 0 |

**Revisão 1B** — no MySQL de teste, uma falha forçada no primeiro INSERT em `notificacoes` foi registrada pelo consumidor. Após restabelecer a gravação e criar outro hábito, em 30 segundos somente o segundo teve notificação. A fila do listener ficou com zero prontas e zero pendentes de confirmação. As outras duas filas ficaram com duas prontas cada. Isso demonstra falha de entrega pelo caminho ativo. A possibilidade de recuperar os eventos das outras filas ainda não foi verificada.

- [ ] Antecipar a parte de recuperação do consumidor da etapa 5. [NotificationService](Back-end/notification-service/src/main/java/com/example/notification_service/services/NotificationService.java) e [HabitoConsumer](Back-end/notification-service/src/main/java/com/example/notification_service/RabbitMQ/HabitoConsumer.java) capturam falhas sem propagá-las. Automatizar o cenário de falha transitória e exigir uma entrega por evento após retomada. Testar a fila de erros em falha persistente. Conferir o destino das filas com acúmulo antes de remover vínculos.

**Dashboard** — build de produção, um hábito concluído hoje e os demais pendentes. Cada coluna mostra chamadas GET, total de SELECTs e bytes dos corpos de resposta, nessa ordem.

| Rota | 1 hábito | 50 hábitos |
| --- | ---: | ---: |
| `/api/usuarios/atual` | 2 / 4 / 114 | 2 / 4 / 114 |
| `/api/habitos` | 2 / 8 / 452 | 2 / 106 / 22.502 |
| `/api/habitos/dashboard/usuario` | 1 / 22 / 158 | 1 / 855 / 157 |
| `/api/habitos/{id}/stats` | 2 / 24 / 418 | 100 / 1.200 / 20.018 |
| `/api/habitos/dashboard/historico` | 1 / 25 / 549 | 1 / 760 / 554 |
| `/api/notifications/unread/count` | 1 / 1 / 1 | 1 / 1 / 2 |
| `/api/habitos/{id}/concluido-hoje` | 1 / 5 / 22 | 50 / 250 / 1.149 |
| **Total** | **10 / 89 / 1.714** | **157 / 3.176 / 44.496** |

**Rotina** — após abrir a página com 50 hábitos, medir somente a troca do período. Cada alteração fez um GET em `/api/habitos/dashboard/historico`. Em 7 dias foram 760 SELECTs e 554 bytes. Em 30 dias foram 3.083 SELECTs e 2.164 bytes.

O [medidor](infra/tests/metrics.mjs) serializa os GETs e calcula o delta de SELECTs com FROM no banco de teste pelo `performance_schema`. Exclui preparação, arquivos estáticos, preflight e sondas. A contagem de bytes usa o corpo decodificado. Duas execuções em ambientes novos produziram os mesmos totais. Repetir com o mesmo dia da semana ao comparar o resumo semanal na etapa 4.

### 2. Alinhar sessão, perfil e contratos HTTP

- [x] Unificar cadastro e edição pelo [contrato de perfil](Back-end/README.md#perfil). O PUT substitui os contatos e retorna o perfil salvo em JSON. Nome com 3 a 80 caracteres e pelo menos um contato são obrigatórios. O formulário removeu a troca de senha e a API rejeita campos desconhecidos.
- [x] Compartilhar a [sessão](Front-end/src/Services/session.ts) e o perfil entre as rotas privadas. O [Axios](Front-end/src/config/api.ts) encerra a sessão em 401 autenticado da API de hábitos. Falhas de rede ou 503 permitem repetir a consulta. Um 401 de notificações mantém o acesso aos hábitos.
- [x] Confirmar a exclusão com dados sintéticos. Um 503 mantém a sessão. Após sucesso, a tela volta ao login e continua nele ao recarregar ou abrir diretamente `/profile`. O logout também limpa o token local.
- [x] Exercitar os [contratos HTTP](Back-end/README.md) de login, perfil, hábitos, estatísticas e erros. O DTO de estatísticas e [Types.tsx](Front-end/src/Types.tsx) usam `totalConclusoes` e `concluidasEsteMes`. O cartão semanal identifica o período correto. O tratamento global omite exceções, valores rejeitados e rastros de execução.

**Validação** — [fluxos com três contas](infra/tests/flows.mjs) nos perfis Spring `default` e `docker`. Cadastro por e-mail em desktop e por telefone em 390 × 844, alteração do nome, recarga e conferência no perfil e cabeçalho. Também foram verificados dados inválidos, duplicidade, isolamento entre usuários, falha de rede e expiração. O Spring testou um token expirado em H2. O navegador simulou o 401. Lint e build passaram. O [registro do ESLint](Front-end/eslint-suppressions.json) caiu de 30 para 4 ocorrências.

**Exclusão** — na conta de telefone, o MySQL passou de um usuário, um hábito e um registro diário para zero nas três tabelas. O perfil e os hábitos da conta de controle permaneceram intactos. A notificação da conta excluída continuou vinculada ao UUID no serviço de notificações. A confirmação informa essa retenção. Na etapa 5, decidir como tratar a retenção e a revogação entre serviços.

**Medição no perfil Docker** — em ambos os cenários de 1B, `/api/usuarios/atual` passou de duas chamadas para uma, com dois SELECTs e 57 bytes. O teste verifica essa contagem HTTP. O dashboard totalizou 9 GETs, 87 SELECTs e 1.657 bytes com um hábito e 156 GETs, 3.174 SELECTs e 44.439 bytes com 50. O custo dos períodos de 7 e 30 dias permaneceu igual ao de 1B.

**Revisão 2** — em duas abas do Chrome abertas no mesmo perfil, a primeira adicionou um telefone e confirmou o valor após recarregar. A segunda alterou apenas o nome e apagou o telefone já salvo. O [formulário](Front-end/src/pages/Profile/profile.tsx) envia o perfil inteiro a partir da cópia da aba e o [serviço](Back-end/habito-service/src/main/java/com/example/habito_service/services/UsuarioService.java) substitui os contatos sem conferir se os dados mudaram.

- [ ] Detectar atualização concorrente de forma atômica. Uma opção é enviar a revisão lida no GET como condição do PUT. Ao detectar conflito, preservar a edição local e oferecer recarga. Repetir o cenário com duas abas e verificar que o telefone permanece após recarregar. Manter a remoção intencional de um contato quando houver outro válido.

### 3. Preservar os dados e unificar o progresso

#### 3A. Versionar o esquema antes de alterar tabelas

**Escopo validado em `ce155cb`** — adoção da V1 e compatibilidade com `d966de4`.

- [x] Criar [V1 de hábitos](Back-end/habito-service/src/main/resources/db/migration/V1__initial.sql) e [V1 de notificações](Back-end/notification-service/src/main/resources/db/migration/V1__initial.sql) a partir do MySQL 8.0 gerado por `d966de4`. Os históricos são `flyway_habito_history` e `flyway_notification_history`. A linha de base 0 permite que a V1 de cada serviço rode mesmo se o outro já ocupou o banco. Hibernate usa `validate` nos dois perfis. H2 continua com `create-drop` e sem Flyway.
- [x] Conferir o conjunto de tabelas de cada serviço antes de migrar. Sem histórico, aceitar conjunto vazio ou V1 reconhecida. O [ensaio local](infra/tests/migrations.mjs) criou bancos nas duas ordens, reiniciou os serviços e comparou os históricos completos. Cada serviço aplicou sua V1 uma única vez.
- [x] Ensaiar a atualização de uma base sintética criada pelos serviços de `d966de4`. Comparar todas as linhas de usuários, hábitos, registros e notificações após migrar, executar os binários anteriores e voltar aos atuais. A comparação de uma linha por tabela preservou UUIDs binários, relações, datas na precisão observada pelo cliente, valores e contagens. A chave única recusou a repetição do hábito na mesma data no legado, antes da migração.
- [x] Remover a chave estrangeira de um registro diário e alterar o tamanho do título da notificação em outra base descartável. Os dois serviços recusaram a estrutura antes de criar históricos.

**Validação local** — seis testes Java passaram, incluindo dois com Testcontainers. Em `infra`, `npm run test:migrations`, `npm test` e `npm test -- --local` passaram, incluindo os fluxos HTTP e Chrome nos dois perfis. Ver [instruções de reprodução e recuperação](README.md#migrações-mysql). Nenhuma migração foi executada sobre dados reais.

O MySQL legado aceita `NULL` em `habitos_concluidos.habito_id`, apesar do mapeamento da associação. A V1 preserva essa definição.

#### 3A.1. Preparar a evolução depois da V1

**Revisão de `ce155cb` em 14/12/2026** — a entrega anterior demonstrou criação, adoção e reinício da V1. A revisão testou a passagem para uma versão seguinte com MySQL 8.0.44 descartável. A V2 temporária foi aplicada somente no banco descartável. Preservar os dois arquivos V1 e seus checksums.

| Evidência | Consequência |
| --- | --- |
| Uma V2 de teste acrescentou `revisao INT NULL` em `habitos` e `notificacoes`. Os dois históricos registraram sucesso em 1 e 2. No reinício, os dois serviços falharam com “Estrutura incompatível com V1”. | As configurações de [hábitos](Back-end/habito-service/src/main/java/com/example/habito_service/config/SchemaMigrationConfig.java) e [notificações](Back-end/notification-service/src/main/java/com/example/notification_service/config/SchemaMigrationConfig.java) comparam o resultado de `SHOW CREATE TABLE` com o SQL da V1 antes de cada migração. Isso bloqueia o reinício após expandir qualquer tabela existente. |
| Um banco contendo só uma tabela alheia recebeu quatro tabelas de domínio e os dois históricos. A tabela inicial permaneceu. | A ausência de tabelas próprias é tratada como banco novo mesmo quando a conexão aponta para uma base desconhecida. |
| Na conexão de [stack.mjs](infra/tests/stack.mjs), dois valores `DATETIME(6)` com frações `.123456` e `.123999` viraram o mesmo instante em milissegundos. | O teste anterior não detecta perda dos três últimos dígitos. Esse ensaio mede a precisão da leitura e não demonstra perda de dados no banco. |

**Trabalho pendente antes da primeira mudança de esquema**

1. [ ] **Validar o destino antes de escrever.** Sem histórico próprio, distinguir banco vazio, tabelas reconhecidas do outro serviço, legado completo e estrutura desconhecida ou parcial. Recusar estruturas desconhecidas ou parciais antes de criar um histórico. Restringir a criação automática da linha de base 0 aos destinos reconhecidos. Preservar a inicialização simultânea e a independência das versões.
2. [ ] **Validar conforme a versão instalada.** Para legado, comparar metadados com a estrutura reconhecida. Com histórico, validar versões, checksums e falhas pelo Flyway e conferir a estrutura correspondente à versão efetivamente aplicada, antes e depois de migrar. Comparar tipos, precisão, nulabilidade, valores padrão, enums, collation, chaves, ordem das colunas nos índices e vínculos. Não depender da formatação de SQL nem ignorar divergências em bancos já versionados.
3. [ ] **Testar avanço e retorno.** Em [migrations.mjs](infra/tests/migrations.mjs), trocar a expectativa fixa de uma única migração SQL pela sequência esperada por serviço. Usar V2 exclusiva do teste. Cobrir banco novo e legado, apenas um serviço em V2 de cada vez e ambos em V2. Reiniciar duas vezes, conferir históricos inalterados e testar leitura e escrita com a versão anterior compatível. O retorno a `d966de4` sobre V1 não demonstra que `ce155cb` funciona sobre V2. Publicar primeiro a versão que tolera a expansão e verificar a reversão antes de publicar a alteração.
4. [ ] **Verificar os dados no MySQL.** Comparar UUIDs e vínculos por bytes, datas com seis casas decimais, valores, nulos e contagens com vários usuários, hábitos e dias. Testar duplicidade e vínculos inexistentes antes da migração, depois dela e após reiniciar. Conferir separadamente os registros com `habito_id IS NULL` antes de propor qualquer correção.
5. [ ] **Ensaiar recuperação.** Simular tabela própria ausente, histórico com falha, checksum divergente e interrupção entre comandos de uma migração. Verificar que nenhum serviço prossegue sobre estrutura inconsistente. Restaurar uma cópia descartável e comparar dados e históricos. Documentar a retomada sem apagar o histórico.

**Aceite** — o ensaio automatizado deve falhar com o comportamento de `ce155cb` e passar com a correção, nos dois serviços. Manter a suíte de V1 e os fluxos locais. A correção de edição de hábitos sem alteração de tabelas independe da V2. A persistência de metas históricas e a identificação de eventos dependem desse aceite.

#### 3B. Corrigir edição e registro diário em entregas separadas

- [ ] Separar os campos editáveis do estado diário. [NewHabitModal](Front-end/src/components/NewHabitModal/newhabitmodal.tsx) envia progresso zero na edição e `HabitoRequest` atribui valores padrão a campos omitidos. Corrigir o envio e o mapeamento de meta e unidade. A preferência de notificação depende da etapa 5.
- [ ] Consolidar `/concluir?valor=...` e a atualização de progresso em uma transação. Hoje [HabitsService.ts](Front-end/src/Services/HabitsService.ts) faz dois POSTs e ignora a falha do segundo. Manter `/progresso` compatível durante a transição. Usar a unicidade existente de hábito e data para tratar repetição e concorrência.
- [ ] Usar o registro por hábito e data como fonte do valor diário. Derivar conclusão, percentual, sequência, filtros e totais pela mesma regra. Hoje `isCompletedOn` exige atingir a meta e `calculateStreak` conta qualquer registro. O cartão quantitativo reconstrói o valor a partir do percentual arredondado. Retornar o valor registrado pela API.
- [ ] Injetar `Clock` e definir o dia de referência da API. No navegador, tratar `YYYY-MM-DD` como data de calendário. Testar em UTC e `America/Sao_Paulo`. Em Node, `new Date('2026-12-01')` formatado em São Paulo produziu 30/11/2026. Verificar dia da semana, mês e virada do dia nas duas telas.

**Aceite 3B** — testar a proposta abaixo com um hábito novo, meta 10 e nenhum registro anterior. Conferir API, banco e interface após recarga. A redução direta após concluir é um teste de API. O cartão atual oferece desfazer nessa situação.

| Ação no mesmo dia | Registros do dia | Progresso | Sequência |
| --- | --- | --- | --- |
| Registrar 4 | 1 | 40% | 0 |
| Registrar 10 duas vezes, inclusive em paralelo | 1 | 100% | 1 |
| Renomear | 1 | 100% | 1 |
| Corrigir para 4 | 1 | 40% | 0 |
| Desfazer duas vezes | 0 | 0% | 0 |

Repetir conclusão e reversão com `SIM_NAO`. Testar 1 de 3 para conferir o valor original após arredondamento. Simular falha durante a gravação e confirmar que a transação preserva o estado anterior. No dia seguinte, iniciar o cartão pendente e manter o histórico de ontem.

### 4. Reduzir o custo do dashboard e do histórico

- [ ] Unificar a consulta de `/dashboard/usuario` e `/dashboard/overview` mantendo as duas rotas. Mover agregações de `HabitoConcluidoController` para consultas por usuário e período. Substituir as buscas por hábito dentro dos laços por dia em `HabitoConcluidoService`.
- [ ] Retornar os dados dos cartões em lote. Compartilhar a consulta entre [Dashboard](Front-end/src/pages/Dashboard/dashboard.tsx) e [HeaderDashboard](Front-end/src/components/HeaderDashboard/headerdashboard.tsx). Hoje ambos pedem estatísticas por hábito e a página ainda consulta `concluido-hoje` individualmente.
- [ ] Preservar a diferença entre lista filtrada e totais globais. Compartilhar o resultado da mutação entre cartão, cabeçalho e resumo. Revisar o carregamento `EAGER` de `Habito.concluidoList` e usar projeções para evitar carregar todo o histórico na listagem.
- [ ] Consolidar os dois efeitos de [HabitHistory](Front-end/src/pages/HabitHistory/habithistory.tsx) que chamam `loadHistory` ao montar. Incluir o identificador do hábito nas dependências. Ao trocar rapidamente de filtro, período ou hábito, ignorar respostas antigas. Validar intervalos invertidos e períodos anteriores à criação.

**Aceite** — repetir 1B. O dashboard deve fazer zero consultas HTTP individuais a `/stats` e `/concluido-hoje`. A quantidade de chamadas HTTP e consultas SQL por tela deve permanecer constante entre os cenários de cada tela. Conferir também os bytes transferidos para detectar histórico completo embutido. Forçar respostas fora de ordem e verificar que a tela reflete a última seleção.

### 5. Tornar as notificações recuperáveis

**Ordem revista** — antecipar o contrato mínimo de evento, a seleção da fila de entrega e a recuperação do consumidor descrita em 1B. Concluir os demais itens após a etapa 4.

- [ ] Documentar e testar o JSON de `HabitoEvent` entre produtor e consumidor. O produtor envia `CRIADO`, `ATUALIZADO` e `DELETADO`. O consumidor reconhece também `CONCLUIDO`, mas o fluxo de conclusão atual não publica esse evento. A entrega observada no código é a caixa de notificações interna.
- [ ] Usar o mapa de 1B para escolher a fila de entrega. Conferir consumidores externos e mensagens pendentes antes de remover vínculos. Testar o JSON antigo e o novo com o consumidor atualizado. O formato antigo carece de identificador de evento. Drenar a fila legada antes de exigir esse campo.
- [ ] Publicar primeiro o consumidor compatível. Persistir notificação e identificador único do evento na mesma transação. Propagar falhas de gravação ao listener, limitar tentativas e encaminhar falhas persistentes para uma fila de erros.
- [ ] Depois, no produtor, gravar o evento com versão e ID estável na transação do hábito (outbox). Só marcar como enviado após confirmação do broker e verificação do roteamento. Medir quantidade e idade dos eventos pendentes. Ensaiar a retomada após reinício.
- [ ] Separar persistência e leitura do controlador. O campo `notificacaoAtiva` existe apenas no frontend. Se a preferência for adotada, incluir uma migração própria, mapear entrada e resposta e testar a opção ao criar, editar e excluir. Corrigir o texto “Receba lembretes” de acordo com a entrega disponível.

**Aceite** — com notificações habilitadas, interromper o broker, criar um hábito e restabelecer o broker. Simular queda após publicar e antes de marcar o envio. Após a recuperação e a reentrega do mesmo ID, conferir uma notificação e zero envios pendentes para esse evento. Uma transação revertida gera zero eventos. Repetir a leitura mantém o contador correto. Confirmar que mensagens inválidas chegam à fila de erros e que as seguintes continuam sendo processadas.

### 6. Consolidar a interface e a operação

- [ ] Concluir a organização por funcionalidade iniciada nos fluxos anteriores. Revisar `HabitFilters` e `HabitoFilter`, variantes de `HabitCard`, estilos compartilhados e arquivos sem uso. Remover duplicações após conferir referências e comportamento.
- [ ] Validar landing page, cadastro, login, perfil, dashboard, rotina, histórico individual e notificações em celular e desktop. Cobrir teclado, foco dos modais, carregamento, ausência de dados, erro e nova tentativa.
- [ ] Alinhar versões do Spring Boot e runtimes de desenvolvimento, CI e Docker em mudanças isoladas. Padronizar variáveis, prontidão dos serviços, logs sem dados pessoais e métricas de falhas da fila.
- [x] Substituir o exemplo PostgreSQL da raiz pela referência ao Compose MySQL e documentar `/cadastro`, as duas URLs do Vite e os contratos da etapa 2.
- [ ] Manter os READMEs alinhados às próximas entregas e verificar o procedimento de recuperação do ambiente em um checkout limpo.

**Aceite** — checkout limpo sobe pelo procedimento documentado. Build, lint sem erros, testes dos dois serviços, testes da interface e fluxo completo passam em CI. Recarregar uma rota privada diretamente pelo Nginx preserva a navegação.

## Decisões de produto antes de mudar o comportamento

| Quando | Proposta inicial | Risco a conferir |
| --- | --- | --- |
| 3B | Contar somente metas atingidas na sequência. Guardar meta, unidade e tipo vigentes nos novos registros. | Os antigos guardam data e valor. Antes da primeira edição, comparar a leitura antiga com a migrada e identificar valores inferidos. Uma meta anterior pode ser irrecuperável. |
| 3B | Preservar a contagem diária atual até definir o efeito das frequências semanal e mensal, o fuso e o início do período. | Mudar o calendário altera percentuais e sequências anteriores. |
| 4 | Manter inicialmente o total de hábitos atuais como denominador do histórico global. | Criar ou excluir um hábito altera o percentual de dias passados. Reconstruir o conjunto ativo em cada dia exigiria histórico de exclusões. |
| 5 | Manter os três eventos existentes e a entrega interna como padrão para hábitos legados. Definir o efeito de uma preferência desativada antes de persistir o campo. | O backend atual não conserva escolhas anteriores. Lembretes agendados, e-mail, push externo e aviso de conclusão ampliam o escopo. |

## Entrega e reversão

Em cada bloco, publicar primeiro a mudança compatível da API ou do consumidor, depois migrar o cliente ou produtor. Retirar o contrato antigo após verificar seus consumidores. Aplicar mudanças de esquema aditivas e testar a versão anterior sobre o esquema expandido. Ensaiar restauração em base descartável antes de remover colunas ou tabelas.

Se houver divergência nos registros migrados, interromper a promoção e reconciliar os dados antes de continuar. Em caso de regressão na mensageria, manter o consumidor compatível enquanto houver eventos novos na fila ou na outbox. Conferir pendências e duplicatas antes de retomar a publicação.

Ao concluir um bloco, marcar os itens, registrar testes e pendências neste arquivo, revisar o diff, fazer commit apenas do escopo e conferir o hash após o push.

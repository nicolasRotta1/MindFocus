# Refatoração do MindFocus

**Estado em 13/12/2026** — diagnóstico e planejamento concluídos sobre `7156572`. Implementação pendente. Começar pela etapa 1.

O primeiro objetivo é conseguir alterar uma funcionalidade e verificar o resultado desde o navegador até o banco e a fila. Cada etapa abaixo termina com um comportamento observável e pode ser dividida em commits menores.

## Arquitetura proposta

Manter o monorepositório, React 19 com TypeScript e Vite, os dois serviços Spring Boot com Java 17, MySQL 8 e RabbitMQ. Organizar o código por funcionalidade à medida que cada fluxo for migrado.

| Componente | Responsabilidade e limite |
| --- | --- |
| [Front-end](Front-end/src) | Rotas e sessão comuns. Cada funcionalidade reúne componentes, estado, chamadas HTTP e tipos. A API calcula progresso e estatísticas. |
| [habito-service](Back-end/habito-service) | Identidade, perfil, hábitos, registros diários e consultas do dashboard. Controladores validam a entrada e delegam os casos de uso. O serviço controla as transações e publica eventos. |
| [notification-service](Back-end/notification-service) | Consumir eventos, persistir notificações e servir a lista, a contagem e a marcação de leitura. Referenciar o usuário por UUID. |
| [Infraestrutura](infra/docker-compose.yml) | Executar os cinco contêineres. Cada serviço controla as migrações de suas tabelas, inicialmente na mesma instância MySQL. |

Essa divisão preserva a entrega assíncrona e permite atualizar um serviço por vez. O custo é manter dois processos, compatibilidade de eventos e recuperação de falhas. Um monólito modular simplificaria a operação, mas exigiria migrar o consumidor e os contratos atuais. Reavaliar essa opção após medir o custo de manter o fluxo de notificações. Extrair outros serviços agora aumentaria o número de chamadas nos fluxos de hábitos e estatísticas.

## Ponto de partida verificado

| Verificação | Resultado |
| --- | --- |
| `npm ci --offline --ignore-scripts` e `npm run build` em `Front-end` | Build de produção passou com Node 26.15.0. O Dockerfile usa Node 20. |
| `npm run lint` | 27 erros e 3 avisos, incluindo usos de `any` e dependências de hooks. Falta um script de testes no pacote. |
| `mvn -o test-compile` em cada serviço | Código e testes compilaram com Maven 3.9.11 local e JDK 21. O wrapper falhou ao iniciar no ambiente Windows usado. Os POMs usam Spring Boot 3.5.7 e 3.3.5, respectivamente. |
| `docker compose -f infra/docker-compose.yml config --quiet` | Configuração válida. A construção das imagens e a inicialização da pilha ainda precisam de validação. |

Os dois testes Java existentes são `contextLoads`. A configuração padrão aponta para MySQL local com `ddl-auto=update`. A execução dos testes de contexto, a integração e as medições de desempenho ficam pendentes até o isolamento da etapa 1. Os achados a seguir vêm da leitura do código.

## Etapas e critérios de aceite

### 1. Reproduzir o sistema com dados sintéticos

- [ ] Criar perfil de teste com MySQL e RabbitMQ descartáveis, por exemplo com Testcontainers. Usar relógio fixo e dois usuários fictícios. Garantir que a ausência dos contêineres interrompa o teste antes de qualquer conexão ao banco local.
- [ ] Validar os wrappers em checkout limpo no Windows e no Linux. Os Dockerfiles executam `./mvnw` e o Git registra ambos com modo `100644`. Conferir permissão e finais de linha no build. Isolar nomes, portas e volumes do Compose de teste.
- [ ] Adicionar testes de caracterização HTTP e um fluxo de navegador para cadastro, login, criação de hábito, conclusão, recarga, histórico e leitura da notificação de criação. Cobrir falhas conhecidas com testes de regressão junto às correções.
- [ ] Registrar em CI build, testes e lint. Acompanhar os erros existentes por arquivo e regra até eliminá-los. Medir requisições HTTP e consultas SQL no dashboard com 1 e 50 hábitos, em períodos de 7 e 30 dias.

**Aceite** — executar duas vezes a partir de bases vazias, obter os mesmos resultados e descartar apenas os recursos de teste. Registrar comandos e medições para comparação.

### 2. Alinhar sessão, perfil e contratos HTTP

- [ ] Corrigir primeiro a edição do perfil. [Auth.ts](Front-end/src/Services/Auth.ts) envia `PATCH` e [UsuarioController](Back-end/habito-service/src/main/java/com/example/habito_service/controllers/UsuarioController.java) expõe `PUT /api/usuarios/atual`. Usar o contrato existente, revisar os campos obrigatórios para contas com um só contato e impedir confirmação de troca de senha enquanto o DTO ignorar esse campo.
- [ ] Centralizar sessão, usuário atual e tratamento de falhas dos dois clientes HTTP. Hoje `fetchCurrentUser` converte qualquer erro em `null` e `PrivateRoute` descarta a sessão. Distinguir sessão expirada de indisponibilidade temporária.
- [ ] Definir DTOs e exemplos testados para login por identificador, perfil, hábitos, estatísticas e erros. Alinhar `totalConclusoes` e `concluidasEsteMes` com [Types.tsx](Front-end/src/Types.tsx). Reutilizar o tratamento global de erros e retirar detalhes internos das respostas.

**Aceite** — editar o nome, recarregar e conferir o valor persistido. Testar cadastro por cada contato suportado, dados inválidos, interrupção de rede, expiração e logout. Verificar que os dados dos dois usuários permanecem separados.

### 3. Preservar os dados e unificar o progresso

- [ ] Versionar o esquema com Flyway por serviço, com históricos de migração distintos no banco compartilhado. Ensaiar criação do zero e atualização de uma base sintética no formato anterior. Comparar UUIDs, vínculos, datas, valores e contagens antes de trocar `ddl-auto=update` por `validate`.
- [ ] Separar a edição de metadados do registro diário. [NewHabitModal](Front-end/src/components/NewHabitModal/newhabitmodal.tsx) envia progresso zero na edição. `HabitoService.atualizarHabito` deixa de aplicar meta, unidade e preferência de notificação. Testar cada campo isoladamente.
- [ ] Consolidar `/concluir?valor=...` e a atualização de progresso em uma transação. Hoje [HabitsService.ts](Front-end/src/Services/HabitsService.ts) faz dois POSTs e ignora a falha do segundo. Manter `/progresso` compatível durante a transição. Usar a unicidade existente de hábito e data para tratar repetição e concorrência.
- [ ] Extrair uma regra comum para cartão, histórico, sequência e totais. Hoje `isCompletedOn` exige atingir a meta quantitativa e `calculateStreak` conta qualquer registro. Injetar `Clock` e explicitar o fuso do dia de referência.

**Aceite** — com meta 10, registrar 4, 10, repetir 10, reduzir para 4 e desfazer. Conferir percentual, conclusão, sequência e histórico após cada recarga. Repetir com hábito sim/não, virada do dia e duas gravações simultâneas. Editar o nome deve preservar o progresso.

### 4. Reduzir o custo do dashboard e do histórico

- [ ] Unificar a consulta de `/dashboard/usuario` e `/dashboard/overview` mantendo as duas rotas. Mover agregações de `HabitoConcluidoController` para consultas por usuário e período. Substituir as buscas por hábito dentro dos laços por dia em `HabitoConcluidoService`.
- [ ] Retornar os dados dos cartões em lote. Compartilhar a consulta entre [Dashboard](Front-end/src/pages/Dashboard/dashboard.tsx) e [HeaderDashboard](Front-end/src/components/HeaderDashboard/headerdashboard.tsx). Hoje ambos pedem estatísticas por hábito e a página ainda consulta `concluido-hoje` individualmente.
- [ ] Preservar a diferença entre a lista filtrada e os totais do usuário. Carregar histórico detalhado ao abrir a tela correspondente. Atualizar o cartão e os totais após uma alteração.

**Aceite** — comparar com a etapa 1. A quantidade de requisições e consultas por tela deve permanecer constante ao passar de 1 para 50 hábitos e de 7 para 30 dias. Conferir valores com lista vazia, filtros, progresso parcial e mudança de mês.

### 5. Tornar as notificações recuperáveis

- [ ] Documentar e testar o JSON de `HabitoEvent` entre produtor e consumidor. O produtor envia `CRIADO`, `ATUALIZADO` e `DELETADO`. O consumidor reconhece também `CONCLUIDO`, mas o fluxo de conclusão atual não publica esse evento. A entrega observada no código é a caixa de notificações interna.
- [ ] Mapear as filas e seus consumidores antes de desativar rotas. A chave `habito.criado` atende vários tipos de evento. Definir versão e identificador estável do evento, aceitar o formato anterior durante a migração e implantar primeiro o consumidor compatível.
- [ ] Tratar falhas hoje capturadas em `HabitoProducer`, `HabitoConsumer` e `NotificationService`. Gravar evento pendente na transação do hábito (outbox), confirmar publicação e deduplicar por identificador no consumidor. Limitar tentativas e encaminhar falhas persistentes para uma fila de erros.
- [ ] Separar persistência e leitura do controlador de notificações. Testar lista, contador e marcação de leitura com a preferência de notificação definida.

**Aceite** — interromper o broker, salvar, restabelecer o broker e reenviar o mesmo evento. Deve aparecer uma única notificação. Uma transação revertida gera zero notificações. Repetir a leitura mantém o contador correto.

### 6. Consolidar a interface e a operação

- [ ] Concluir a organização por funcionalidade iniciada nos fluxos anteriores. Revisar `HabitFilters` e `HabitoFilter`, variantes de `HabitCard`, estilos compartilhados e arquivos sem uso. Remover duplicações após conferir referências e comportamento.
- [ ] Validar landing page, cadastro, login, perfil, dashboard, rotina, histórico individual e notificações em celular e desktop. Cobrir teclado, foco dos modais, carregamento, ausência de dados, erro e nova tentativa.
- [ ] Alinhar versões do Spring Boot e runtimes de desenvolvimento, CI e Docker em mudanças isoladas. Padronizar variáveis, prontidão dos serviços, logs sem dados pessoais e métricas de falhas da fila.
- [ ] Atualizar os READMEs junto de cada entrega. Substituir o exemplo PostgreSQL da raiz por referência ao Compose MySQL, corrigir `/cadastro`, documentar as duas URLs do Vite, contratos reais e recuperação do ambiente.

**Aceite** — checkout limpo sobe pelo procedimento documentado. Build, lint sem erros, testes dos dois serviços, testes da interface e fluxo completo passam em CI. Recarregar uma rota privada diretamente pelo Nginx preserva a navegação.

## Decisões de produto antes de mudar o comportamento

| Quando | Proposta inicial | Risco a conferir |
| --- | --- | --- |
| Etapa 3 | Progresso parcial fica visível e só a meta atingida entra na sequência. Preservar a meta aplicável ao dia do registro. | Alterar a meta pode reclassificar o histórico. Verificar o que é possível reconstruir com os dados antigos. |
| Etapa 3 | Preservar a contagem diária atual até definir o efeito das frequências semanal e mensal, o fuso e o início de cada período. | Mudar o calendário altera percentuais e sequências anteriores. |
| Etapa 5 | Respeitar `notificacaoAtiva` e manter os três eventos emitidos hoje. Tratar lembretes agendados, e-mail, push externo e aviso de conclusão como decisões de produto. | Ativar novos disparos altera o volume e a expectativa de quem já usa o sistema. |

## Entrega e reversão

Em cada bloco, publicar primeiro a mudança compatível da API ou do consumidor, depois migrar o cliente ou produtor. Retirar o contrato antigo após verificar seus consumidores. Aplicar mudanças de esquema aditivas e testar a versão anterior sobre o esquema expandido. Ensaiar restauração em base descartável antes de remover colunas ou tabelas.

Ao concluir um bloco, marcar os itens, registrar testes e pendências neste arquivo, revisar o diff, fazer commit apenas do escopo e conferir o hash após o push.

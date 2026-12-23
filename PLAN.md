# Plano de evolução do MindFocus

**Projeto acadêmico com dados fictícios e descartáveis.** O objetivo é demonstrar uma aplicação funcional, com código compreensível, regras consistentes e execução local reproduzível. Podemos recriar o banco e as filas durante o desenvolvimento. Uma edição normal na interface deve continuar preservando o progresso do usuário.

**Etapas 1 a 8 concluídas. A próxima subetapa é a 9A, de categorias por conta.** Para apresentar o projeto, siga o [início rápido](README.md#início-rápido) e o [roteiro de apresentação](README.md#roteiro-de-apresentação).

| Etapa | Estado | Resultado esperado |
| --- | --- | --- |
| 1A e 1B | Concluídas | Testes locais repetíveis e medições de referência |
| 2 | Concluída | Sessão e perfil coerentes entre API e interface |
| 3A | Concluída | Flyway cria as tabelas e permite reiniciar com o mesmo banco |
| 3B | Concluída | Edição, registro diário e histórico usam o dia de referência do serviço |
| 4 | Concluída | Dashboard e rotina com número constante de consultas nos cenários medidos |
| 5 | Concluída | Uma fila de entrega, uma de erros e leitura de avisos pelo sino do dashboard |
| 6 | Concluída | Interface revisada e roteiro de apresentação reproduzível |
| 7A | Concluída | Progresso preservado nas edições e gravações concorrentes protegidas |
| 7B | Concluída | Autenticação, sessões e fusos horários |
| 7C | Concluída | Histórico e metas diárias, semanais e mensais |
| 7D | Concluída | Interface, desempenho e testes de regressão |
| 8A | Concluída | Recuperação de falhas, rascunhos, histórico e estatísticas |
| 8B | Concluída | Limpeza de código, configuração e arquivos do repositório |
| 8C | Concluída | Documentação, regressão e validação final |
| 9A | Planejada | Categorias por conta e persistência |
| 9B | Planejada | Personalização, pesquisa e filtros |
| 9C | Planejada | Favoritos, períodos do dia e duplicação |
| 9D | Planejada | Ordem manual persistente |
| 9E | Planejada | Arquivamento e restauração |
| 9F | Planejada | Validação conjunta e entrega |
| 10 | Planejada | Frequências flexíveis, metas e registros |
| 11 | Planejada | Estatísticas, calendário anual e relatórios |
| 12 | Planejada | Pomodoro, cronômetro e sessões de foco |
| 13 | Planejada | Lembretes, entrega de eventos e atualizações em tempo real |
| 14 | Planejada | Conquistas, desafios e retrospectiva |
| 15 | Planejada | Tema, acessibilidade, PWA e portabilidade |
| 16 | Planejada | Conta, sessões e preferências |
| 17 | Planejada | Objetivos de longo prazo |
| 18 | Planejada | Diário pessoal, humor e energia |
| 19 | Planejada | Planejamento semanal e modelos de rotina |
| 20 | Planejada | Documentação das APIs, monitoramento e desempenho |

## Arquitetura e limites

- O [frontend](Front-end/src) usa React e TypeScript. Agrupar tela, estado e acesso à API por funcionalidade conforme cada fluxo for revisado.
- O [serviço de hábitos](Back-end/habito-service) controla identidade, perfil, hábitos, registros por período e estatísticas. Manter as regras de progresso no backend.
- O [serviço de notificações](Back-end/notification-service) consome eventos do RabbitMQ e oferece lista, contagem e marcação de leitura. O UUID identifica o usuário.
- Manter os dois serviços Spring Boot e o MySQL compartilhado. O [Compose](infra/docker-compose.yml) também inicia o RabbitMQ e o frontend. Evitar novos serviços ou componentes de infraestrutura sem uma necessidade da demonstração.

## 1. Testes locais e medições

### 1A. Ambiente

- [x] Padronizar os wrappers Maven. Testes de contexto usam H2 e broker em memória. Os testes `*IT` usam MySQL e RabbitMQ em contêineres descartáveis.
- [x] Documentar [como executar as verificações](README.md#executar-as-verificações). Na [execução do GitHub Actions de 20/12/2026](https://github.com/nicolasRotta1/MindFocus/actions/runs/50655002795), os seis jobs passaram em uma branch temporária com conteúdo idêntico ao de `be84598`.

### 1B. Fluxos e custo

- [x] Automatizar os [fluxos HTTP e Chrome](infra/tests/flows.mjs) com contas sintéticas, desktop e celular. Cobrir cadastro, login, perfil, criação, conclusão, histórico, notificações, isolamento entre contas e saída.
- [x] Medir chamadas HTTP, consultas SQL e bytes no build de produção com o [medidor local](infra/tests/metrics.mjs).

Referência anterior à 3B.2, medida em 15/12/2026 com `npm test` no perfil Docker. Um hábito está concluído hoje e os demais estão pendentes. A rotina mede apenas a troca de período.

| Cenário | GETs | SELECTs | Bytes |
| --- | ---: | ---: | ---: |
| Dashboard com 1 hábito | 9 | 77 | 1.657 |
| Dashboard com 50 hábitos | 156 | 2.674 | 44.439 |
| Rotina com 50 hábitos em 7 dias | 1 | 760 | 554 |
| Rotina com 50 hábitos em 30 dias | 1 | 3.083 | 2.164 |

Com 50 hábitos, 100 chamadas a `/stats` e 50 a `/concluido-hoje` explicavam 150 dos 156 GETs. A etapa 3B.2 eliminou essas chamadas. Comparar o crescimento entre cenários, sem exigir números idênticos aos desta tabela.

## 2. Sessão e perfil

- [x] Unificar [contratos HTTP](Back-end/README.md#perfil), validações e mensagens de erro. Exigir nome e ao menos um contato. Permitir a remoção intencional de um contato se o outro continuar válido.
- [x] Compartilhar o perfil entre rotas e encerrar a sessão em 401 da API de hábitos. Permitir nova tentativa em falhas de rede. Manter os hábitos acessíveis se as notificações falharem.
- [x] Evitar sobrescrita entre abas com `ETag` e `If-Match`. Na edição concorrente, preservar o rascunho e recarregar os campos que a pessoa não alterou.
- [x] Confirmar a exclusão da conta e remover hábitos e registros. A notificação permanece vinculada ao UUID antigo. Manter a confirmação da interface de acordo com esse comportamento.

## 3. Persistência e progresso

### 3A. Flyway para o ambiente acadêmico

- [x] Manter [V1 de hábitos](Back-end/habito-service/src/main/resources/db/migration/V1__initial.sql) e [V1 de notificações](Back-end/notification-service/src/main/resources/db/migration/V1__initial.sql). Cada serviço usa seu histórico no MySQL. A linha de base 0 permite aplicar a V1 quando o outro serviço já criou tabelas.
- [x] Usar o Flyway do Spring Boot e `ddl-auto=validate` no MySQL. Remover a comparação manual de metadados, os contratos paralelos e o bloqueio compartilhado da antiga 3A.1.
- [x] Substituir a suíte de compatibilidade com versões antigas pelo [teste de banco novo e reinício](infra/tests/migrations.mjs). Conferir as tabelas de domínio e os históricos dos dois serviços. A 7B e a 7C estendem a verificação às versões V4 e V5 de hábitos.

Para uma mudança de esquema, adicionar o próximo SQL no serviço responsável. Usar um banco exclusivo do projeto. Se a base fictícia ficar incompatível, [recriar a demonstração](README.md#recriar-a-demonstração-do-zero). Não há exigência de recuperar dados antigos, reconstruir metas passadas ou testar o retorno a binários anteriores.

### 3B. Editar e registrar progresso

#### 3B.1. Preservar o dia ao editar

- [x] Separar os campos editáveis do estado diário no [formulário](Front-end/src/components/NewHabitModal/NewHabitModal.tsx) e na [API](Back-end/README.md#hábitos). Para renomear, basta enviar o nome no corpo do PUT com a revisão da 7A no cabeçalho. A criação usa os padrões da entidade. A edição preserva os campos omitidos e ignora tentativas de definir progresso, conclusão ou status.
- [x] Salvar meta e unidade. A meta quantitativa deve ser positiva. Ao mudar a meta na mesma unidade, recalcular o dia com o registro existente. Para troca de tipo ou unidade, seguir a 7A. Ao trocar para `SIM_NAO`, remover meta e unidade. A 3B.3 preserva a configuração de cada data anterior.
- [x] Verificar nos [testes integrados](infra/tests/flows.mjs) que renomear e recarregar mantém 4 de 10 (40%) e depois 10 de 10 (100%) no cartão, na API e no histórico. Confirmar no MySQL um único registro com o mesmo ID e valor antes e depois de cada edição.

#### 3B.2. Unificar o registro diário

- [x] Substituir os dois POSTs de [habitsService.ts](Front-end/src/services/habitsService.ts) por um único [registro transacional](Back-end/README.md#registro-por-período) em `/concluir`. Remover a rota `/progresso` e bloquear o hábito durante a gravação, a edição e o desfazer.
- [x] Usar a linha de `habitos_concluidos` por hábito e data como fonte do dia. Manter a chave única e sincronizar o resumo em `habitos` na mesma transação. O cartão mostra `valorHoje` e permite corrigir ou desfazer registros parciais e completos. O valor informado substitui o anterior. Zero mantém a linha e desfazer a remove.
- [x] Aplicar a mesma regra em conclusão, filtros, sequência, histórico e totais. Apenas metas atingidas contam e recebem 100%. Em `SIM_NAO`, basta haver registro. O histórico de progresso inclui os valores parciais.

| Ação no mesmo dia, meta 10 | Registros do dia | Progresso | Sequência inicial |
| --- | ---: | ---: | ---: |
| Registrar 4 | 1 | 40% | 0 |
| Registrar 10 duas vezes | 1 | 100% | 1 |
| Renomear | 1 | 100% | 1 |
| Corrigir para 4 | 1 | 40% | 0 |
| Desfazer duas vezes | 0 | 0% | 0 |

Os [testes da API, do MySQL e do Chrome](infra/tests/progress.mjs) cobrem a tabela, requisições simultâneas e clique duplo. Uma falha provocada no MySQL ao tentar substituir 1 de 3 por 3 de 3 reverte a transação. Após recarregar, o cartão mantém 1 e 33%. Os [testes Java](Back-end/habito-service/src/test/java/com/example/habito_service/ProgressoDiarioTests.java) cobrem também sequência em vários dias, valores inválidos e arredondamento próximo da meta.

#### 3B.3. Histórico e datas

- [x] Usar um [Clock](Back-end/habito-service/src/main/java/com/example/habito_service/HabitoServiceApplication.java) no serviço de hábitos. O fuso padrão é `America/Sao_Paulo`. Consultas, criação, edição, registro e desfazer usam esse relógio. As respostas de hábitos incluem `dataConsulta` e horários locais em ISO 8601.
- [x] Guardar tipo, meta e unidade em cada registro com a [V2 de hábitos](Back-end/habito-service/src/main/resources/db/migration/V2__configuracao_diaria.sql). Ao editar, atualizar apenas o registro de hoje, se existir. O histórico, as sequências e os totais usam a configuração de cada dia. Para os dados fictícios anteriores à V2, copiar a configuração disponível na migração.
- [x] Usar a data da API no dashboard, na rotina e no histórico individual. Tratar [datas de calendário](Front-end/src/calendar.ts) sem deslocamento pelo fuso do navegador. Exibir todos os meses com dados no intervalo, respeitar a criação do hábito e mostrar valor, meta e unidade do dia.
- [x] Conferir a virada do dia e do mês em São Paulo e UTC. Os [testes Java](Back-end/habito-service/src/test/java/com/example/habito_service/HabitoServiceApplicationTests.java) passam de 23h59min59s para meia-noite com relógios fixos. O dia seguinte começa pendente e a edição da meta recalcula apenas o dia atual. O [teste integrado](infra/tests/calendar.mjs) usa dados novos e desloca as datas no banco temporário para conferir o histórico após a troca para `SIM_NAO`.

A demonstração cobre o fluxo diário. A etapa 7C estende os cálculos às metas semanais e mensais.

## 4. Dashboard e histórico

O [medidor local](infra/tests/metrics.mjs) contabiliza os GETs da API, os SELECTs do MySQL e os bytes dos corpos das respostas. O [teste local com o build de produção](infra/tests/flows.mjs) compara o número de chamadas e consultas **por rota** com 1 e 50 hábitos. A abertura da rotina inclui o perfil e os 31 dias iniciais. Nas trocas de período, o teste mede só a nova busca.

Medições de 18/12/2026 no perfil `docker`, antes (3B.3) e depois (4). Um hábito está concluído hoje e os demais estão pendentes. A abertura com 1 hábito entrou na suíte na etapa 4.

| Cenário | GETs antes → depois | SELECTs antes → depois | Bytes antes → depois |
| --- | ---: | ---: | ---: |
| Dashboard com 1 hábito | 5 → 5 | 15 → 14 | 1.067 → 1.067 |
| Dashboard com 50 hábitos | 5 → 5 | 162 → 14 | 15.030 → 15.022 |
| Abertura da rotina com 1 hábito | — → 2 | — → 5 | — → 2.262 |
| Abertura da rotina com 50 hábitos | 3 → 2 | 108 → 5 | 2.464 → 2.291 |
| Rotina com 50 hábitos em 7 dias | 1 → 1 | 53 → 3 | 554 → 554 |
| Rotina com 50 hábitos em 30 dias | 1 → 1 | 53 → 3 | 2.164 → 2.164 |

- [x] Retornar valor, percentual, conclusão e sequência com a lista de hábitos. O [dashboard](Front-end/src/pages/Dashboard/Dashboard.tsx) usa um único resumo para o [cabeçalho](Front-end/src/components/DashboardHeader/DashboardHeader.tsx) e a [sequência global](Front-end/src/components/ProgressSection/ProgressSection.tsx), independente dos filtros. As duas rotas de resumo compartilham a implementação. Os testes verificam que a página não pede estatísticas nem conclusão por cartão.
- [x] Usar [consultas por usuário e período](Back-end/habito-service/src/main/java/com/example/habito_service/repositories/HabitoConcluidoRepository.java) para os registros de hoje e os totais. O MySQL calcula a sequência por hábito e agrupa o histórico por data. O serviço preenche os dias vazios e reutiliza o UUID que o filtro de segurança já autenticou. O Hibernate detecta a versão do banco para habilitar funções de janela. O relacionamento com os registros fica sob demanda, preservando as cascatas e os bloqueios de escrita.
- [x] Na 3B.3, separar a consulta da data de referência da busca por período no [histórico individual](Front-end/src/pages/HabitHistory/HabitHistory.tsx). Ignorar respostas antigas e sinalizar intervalos invertidos na interface.
- [x] Abrir a rotina com o período e os resultados na mesma [resposta do histórico](Back-end/README.md#histórico-do-dashboard). Exigir datas válidas e ordenadas, com até 3.660 dias inclusive por consulta, para limitar a geração de linhas diárias.
- [x] [Simular respostas fora de ordem no Chrome](infra/tests/calendar.mjs) e conferir a última seleção na rotina e no histórico individual.

**Resultado** — com 50 hábitos, o dashboard fez 91% menos SELECTs e a abertura da rotina, 95% menos. O número de consultas se manteve constante nos cenários medidos. O volume de dados e o trabalho do MySQL para calcular sequências ainda dependem da quantidade de registros.

## 5. Notificações internas

- [x] Manter o [contrato de eventos](Back-end/README.md#integração-com-rabbitmq) e os [testes de reentrega](infra/tests/recovery.mjs). O consumidor usa o UUID do evento para evitar duplicatas, tenta processar até três vezes e encaminha falhas persistentes à fila de erros.
- [x] Declarar a mesma fila de entrega durável nos dois serviços e manter a fila de erros no consumidor. Retirar a segunda publicação e as quatro filas sem consumidor. Em [volumes antigos](README.md#mensageria), os vínculos duráveis anteriores permanecem até serem retirados.
- [x] [Publicar após o commit](Back-end/habito-service/src/main/java/com/example/habito_service/rabbitmq/HabitoProducer.java). O [teste com RabbitMQ](Back-end/habito-service/src/test/java/com/example/habito_service/HabitoServiceApplicationIT.java) verifica que uma transação revertida não publica e que uma confirmada publica uma vez.
- [x] Remover a opção de lembretes que não era salva. O [sino no dashboard](Front-end/src/components/DashboardHeader/NotificationBell.tsx) mostra a contagem, a lista em texto simples e a ação de marcar como lida. A criação, a edição e a exclusão geram avisos. O registro diário não gera evento.
- [x] No [teste integrado](infra/tests/recovery.mjs), parar o consumidor e criar, editar, concluir e excluir um hábito. Conferir os três eventos diretamente na fila de entrega, devolvê-los à fila e reiniciar o consumidor. Comparar os IDs das notificações e dos eventos, marcar a mesma notificação duas vezes e confirmar a contagem de não lidas.

**Resultado** — com o serviço de notificações parado e o RabbitMQ ativo, a API de hábitos continuou operando. Após reiniciar o consumidor, os três IDs publicados corresponderam aos três avisos. A primeira leitura reduziu o contador de 3 para 2. A segunda e a reentrega preservaram a leitura. Outra conta recebeu HTTP 403 ao tentar consultar ou marcar o aviso.

**Limite da demonstração** — uma interrupção antes de o produtor publicar pode deixar o hábito salvo sem notificação. Outbox transacional, monitoramento operacional e envio externo são extensões opcionais. A recuperação do consumidor já implementada cobre mensagens recebidas pelo broker.

## 6. Interface e apresentação

- [x] Redesenhar a página inicial com uma [ilustração própria](Front-end/public/serra.webp) e uma meta de leitura interativa. Unificar [cadastro e login](Front-end/src/pages/Access/Access.tsx), navegação, formulários e estilos básicos. Manter o acesso às rotas antigas.
- [x] Usar um [cartão](Front-end/src/components/HabitCard/HabitCard.tsx) para os dois tipos de registro e um [filtro](Front-end/src/components/HabitFilter/HabitFilter.tsx) sobre a lista completa. Remover componentes duplicados, ativos do Vite, funções sem uso e as duas exceções do ESLint. Agrupar os [tipos de hábitos](Front-end/src/services/habits.ts) com o cliente da API.
- [x] Priorizar o registro diário em **Hoje**. Exibir o percentual de hoje, os últimos sete dias em ordem cronológica e as conclusões desde segunda-feira. Manter o resumo independente dos filtros. Retirar o percentual mensal que repetia o valor diário e o filtro de atraso que o serviço não calcula.
- [x] Revisar perfil, notificações, rotina e histórico. Indicar carregamento, resultados vazios e falhas com nova tentativa. Usar um diálogo nativo com foco inicial no nome, seleção por setas e cancelamento com Esc.
- [x] Consolidar as instruções de [execução](README.md#início-rápido), [APIs](Back-end/README.md#configuração-local), [frontend](Front-end/README.md) e [infraestrutura](infra/README.md). Conferir Java 17 nos projetos e os requisitos do Vite. Remover credenciais fixas e a configuração externa de mensageria. Gerar valores locais fora do Git. As credenciais antigas ainda constam no histórico do repositório e devem ser revogadas se estiverem ativas.
- [x] Automatizar o [ensaio com base vazia](infra/tests/demo.mjs) em 1.280 e 390 px. Cadastrar, entrar, criar um hábito diário quantitativo, registrar 4/10, editar mantendo 40%, concluir com 10/10, testar os filtros e recarregar o histórico pelo Nginx. Conferir a rotina, a leitura de um aviso, o perfil e a proteção da rota após sair.

**Ambiente** — o Compose local usa o projeto `mindfocus-local` e volumes próprios. O broker publica AMQP em 5673 por padrão porque a porta 5672 estava ocupada no host. O [gerador](infra/init-env.mjs) cria quatro valores aleatórios em `infra/.env` e preserva o arquivo se ele já existir. A suíte integrada usa seu próprio Compose descartável.

## 7. Correções após a revisão

### 7A. Integridade do progresso e concorrência

- [x] Preservar o registro diário ao mudar nome, frequência ou meta na mesma unidade. Aceitar metas decimais positivas. Ao mudar tipo ou unidade com registro hoje, exigir confirmação no [formulário](Front-end/src/components/NewHabitModal/NewHabitModal.tsx) e no PUT. Remover apenas o registro incompatível de hoje na mesma transação.
- [x] Exigir a [revisão do hábito](Back-end/README.md#revisão-do-hábito) na edição, na exclusão e nos dois POSTs de progresso. Validar a versão e o dia após bloquear a linha. Rejeitar revisões antigas sem sobrescrever os dados. Fechar o editor desatualizado e recarregar o painel.
- [x] Aplicar a [V3](Back-end/habito-service/src/main/resources/db/migration/V3__revisao_habito.sql) pelo Flyway. Iniciar a versão em zero e exigir `habito_id` em cada registro diário.
- [x] Verificar [concorrência e trocas de configuração](infra/tests/progress.mjs), meia-noite em dois fusos, estabilidade do histórico, rollback, migrações, ensaio e fluxos integrados.

### 7B. Autenticação, sessões e fusos horários

- [x] Emitir um JWT por login com identificador de sessão, sem e-mail nem telefone. Calcular a validade com o [relógio do serviço](Back-end/habito-service/src/main/java/com/example/habito_service/security/TokenService.java) a partir do instante de emissão.
- [x] Substituir as listas em memória por [sessões no MySQL](Back-end/habito-service/src/main/resources/db/migration/V4__sessoes.sql). Conferir a sessão nas duas APIs. Revogar o login atual ao sair e todos os logins ao excluir a conta. Preservar os avisos vinculados ao UUID antigo. A atualização exige novo login.
- [x] Retornar o horário de criação de cada aviso em UTC e manter a conversão para o fuso do navegador no sino. Considerar UTC os horários antigos gravados pelo Compose. Horários antigos gravados por outra JVM sem indicação de fuso podem estar deslocados.
- [x] **Validado na 7D** — executar os [testes Java](Back-end/habito-service/src/test/java/com/example/habito_service/HabitoServiceApplicationTests.java) com dois logins no mesmo segundo, expiração e limpeza em UTC e São Paulo. Conferir a [V4 e o reinício](infra/tests/migrations.mjs), o [logout nas duas APIs](infra/tests/sessions.mjs), a exclusão com duas sessões e o horário na virada do ano nos [fluxos dos dois perfis](infra/tests/flows.mjs). Medir novamente o custo do painel, pois o serviço de notificações agora consulta a sessão no banco.

### 7C. Histórico e frequências

- [x] Aplicar a regra escolhida para [cada frequência](Back-end/README.md#registro-por-período). Um único total editável por dia, semana ou mês. A semana reinicia na segunda-feira e o mês no dia 1. Corrigir substitui o total. Desfazer limpa só o período atual.
- [x] Contar a meta aberta hoje e as encerradas na data de fechamento. Calcular a sequência em períodos consecutivos. Na rotina, considerar apenas os hábitos existentes com meta prevista na data. Distinguir dias sem meta de metas com 0% no [calendário](Front-end/src/pages/HabitHistory/HabitHistory.tsx) e no gráfico. Excluir dias sem meta da taxa de conclusão.
- [x] Preservar as frequências anteriores na [V5](Back-end/habito-service/src/main/resources/db/migration/V5__frequencias.sql). Trocar a frequência inicia outra sequência e transfere o registro aberto compatível. Excluir um hábito também remove seu histórico.
- [x] Identificar o período no cartão e explicar o reinício no formulário. Manter os nomes dos campos e das rotas existentes para o período atual.
- [x] **Validado na 7D** — executar os [cenários Java](Back-end/habito-service/src/test/java/com/example/habito_service/HabitoServiceApplicationTests.java) de virada do ano, fevereiro bissexto, correção e troca de frequência. Conferir a V5 em banco vazio e com registros anteriores, o reinício, o [total único no MySQL](infra/tests/progress.mjs), a [rotina](infra/tests/calendar.mjs) e o [ensaio](infra/tests/demo.mjs) em dois tamanhos de tela.

### 7D. Interface, desempenho e regressão

- [x] Carregar os cartões e o resumo do [painel](Front-end/src/pages/Dashboard/Dashboard.tsx) antes do [gráfico](Front-end/src/components/ProgressSection/ProgressSection.tsx). Em caso de erro, permitir repetir só a consulta dos últimos sete dias e ignorar respostas de carregamentos anteriores.
- [x] Agendar a atualização pela duração até a próxima meia-noite no fuso da API. Ao retomar a aba, atualizar se o dia mudou. Se a lista e o resumo estiverem em dias diferentes, repetir o par uma vez. Cobrir o gráfico lento, a falha, a recuperação e a virada com o [teste de navegador](infra/tests/dashboard.mjs).
- [x] Carregar a conta associada ao hábito apenas quando necessário. Limitar cada rota a um GET por abertura no [teste de desempenho](infra/tests/flows.mjs). Conferir os limites de SELECTs por rota e comparar as contagens com 1 e 50 hábitos. Na troca de período, consultar apenas o histórico.

| Rota | Limite de SELECTs | Uso |
| --- | ---: | --- |
| `/api/usuarios/atual` | 2 | Painel e rotina |
| `/api/habitos` | 4 | Painel |
| `/api/habitos/dashboard/usuario` | 3 | Painel |
| `/api/notifications/unread/count` | 2 | Painel |
| `/api/habitos/dashboard/historico` | 3 | Painel, rotina e troca de período |

- [x] Executar a validação conjunta da etapa 7 e registrar os resultados abaixo.

## 8. Ajustes após a revisão geral

### 8A. Falhas de gravação, calendário e estatísticas

- [x] Limitar a espera pelas APIs a 15 segundos por padrão e liberar os formulários em caso de falha. Bloquear os campos durante o envio e preservar os valores para nova tentativa.
- [x] Manter o rascunho de progresso em falhas recuperáveis. Avisar sobre mudanças de dia ou revisão e impedir que uma edição antiga sobrescreva outro registro.
- [x] Atualizar Hoje, Rotina e o histórico individual na virada do dia do serviço e ao retomar a aba. Respeitar intervalos escolhidos pelo usuário.
- [x] Contar dias com progresso parcial na Rotina, separando progresso de conclusão. Calcular os dois totais na mesma consulta.
- [x] Preparar cenários de regressão e deixar a execução para a 8C.

A 8A mantém os rascunhos em memória na tela atual. O painel permite revisar a edição para o novo dia quando a configuração do hábito continua igual. Os históricos recebem `dataConsulta` e `msAteProximoDia` da API. A Rotina usa `comProgresso` para contar dias em que o usuário marcou um hábito de sim ou não como concluído ou registrou um valor positivo em uma meta quantitativa. Uma leitura de 4/10 páginas conta como progresso e mantém a meta pendente.

Foram preparados cenários Java e fluxos HTTP e Chrome para zero, progresso parcial, conclusão, falha de gravação, revisão desatualizada e virada do dia. A revisão do diff foi feita na 8A. A execução dos testes, a medição das consultas, o lint, o build, os contêineres e o GitHub Actions foram concentrados na 8C.

### 8B. Limpeza e configuração

- [x] Revisar a rota de teste de notificações, as origens permitidas nas duas APIs e os endpoints expostos do Actuator. Preservar as verificações de saúde e o acesso local.
- [x] Revisar a configuração de autenticação sem uso, o status `ATRASADO`, o serviço de e-mail desativado e o e-mail enviado nos eventos. Manter a leitura dos eventos antigos e preservar as migrações existentes.
- [x] Retirar do versionamento configurações pessoais da IDE, revisar os arquivos ignorados e padronizar nomes e comentários sem quebrar imports no Linux. Revisar o aviso de `baseline-browser-mapping`.

As APIs aceitam as origens locais configuradas por `MINDFOCUS_CORS_ORIGINS` e expõem somente a saúde resumida no Actuator. O Compose de testes aceita a porta temporária do frontend em `127.0.0.1`. Foram removidos o POST de teste, a rota redundante de saúde de notificações, o provedor de autenticação sem uso e o serviço de e-mail desativado. Os eventos novos omitem o e-mail. O consumidor mantém a leitura dos formatos anteriores.

A [V6](Back-end/habito-service/src/main/resources/db/migration/V6__status_habito.sql) converte `ATRASADO` conforme a conclusão gravada antes de restringir a coluna aos dois status válidos. As migrações V1 a V5 permanecem intactas. Os arquivos da IDE saíram do índice do Git, os pacotes Java e imports do frontend foram padronizados e o lockfile passou a usar `baseline-browser-mapping` 2.11.46.

Foram preparados cenários de CORS, Actuator, remoção da rota de teste, migração de status e leitura de eventos antigos. A [validação da etapa 8](#validação-local-da-etapa-8) reúne os resultados desses cenários, do build no Linux e da instalação limpa. Nenhum teste, build ou contêiner foi executado na 8B.

### 8C. Documentação e validação final

- [x] Conferir o README principal e os guias dos componentes com o código final. Documentar os limites do logout sem conexão e da entrega de avisos quando o broker está indisponível. Revisar o roteiro de apresentação.
- [x] Completar os testes de regressão da etapa 8. Verificar falhas de rede, rascunhos, edição simultânea, mudança de dia nos dois fusos, totais parciais, desempenho e compatibilidade dos eventos.
- [x] Executar as [verificações locais](README.md#executar-as-verificações), registrar os resultados e corrigir as falhas.

Na entrega, fazer commit sem `[skip ci]`, conferir o push e acompanhar o [GitHub Actions](https://github.com/nicolasRotta1/MindFocus/actions/workflows/ci.yml) até a conclusão.

## 9. Organização e personalização dos hábitos

**Objetivo** — organizar a tela Hoje, localizar hábitos por categoria e retirar atividades da rotina com a opção de retomá-las. O serviço de hábitos continua responsável por essas regras. A 9A define os dados usados pela 9B e pelos relatórios da etapa 11. A 9C organiza a visualização, a 9D salva a ordem e a 9E integra o arquivamento. A 9F valida o conjunto.

### 9A. Categorias por conta e persistência

- [ ] Criar a próxima migração Flyway de hábitos (V7 prevista) para categorias com ID, proprietário, nome, cor e ícone. Cada hábito pode ter uma categoria ou ficar **Sem categoria**. Manter os hábitos existentes nessa segunda opção, com os registros e revisões preservados.
- [ ] Implementar listagem, criação, edição e exclusão em `/api/categorias`. Remover espaços nas extremidades e rejeitar nomes vazios ou repetidos na mesma conta, ignorando maiúsculas e minúsculas. Validar cor e ícone contra uma seleção predefinida.
- [ ] Aceitar `categoriaId` na criação e edição de hábitos. Na edição, omitir o campo preserva a associação e enviar `null` remove o vínculo. Validar o proprietário em todas as operações e manter a proteção contra edições concorrentes.
- [ ] Registrar desde a V7 a categoria vigente por intervalo de datas, inclusive **Sem categoria**. Para os relatórios da etapa 11, usar a categoria da data de referência da meta. No mesmo dia, vale a última escolha. Guardar a identidade e o último nome da categoria excluída para consulta histórica. Remover esses dados ao excluir a conta.
- [ ] Ao excluir uma categoria, desvincular seus hábitos ativos e arquivados na mesma transação. Carregar os dados de categoria em conjunto na lista de hábitos e consultar o catálogo completo quando necessário.
- **Aceite** — duas contas podem criar “Estudos” e só acessam suas próprias categorias. Renomear ou excluir uma categoria preserva hábitos, metas, registros e sequências. Ao mover “Ler” de “Estudos” para “Lazer” em maio, as metas fechadas em abril continuam em “Estudos”. Cobrir também duas alterações no mesmo dia e exclusão seguida de recriação com o mesmo nome.

### 9B. Personalização, pesquisa e filtros

- [ ] Permitir criar e selecionar categorias no formulário de hábito, preservando o rascunho ao voltar. Oferecer edição de nome, cor e ícone e confirmar a exclusão informando o efeito sobre os hábitos vinculados.
- [ ] Mostrar nome e ícone nos cartões, com cor de apoio, contraste legível e rótulos acessíveis. Prever nomes longos, lista vazia, falha de gravação e uso por teclado e celular.
- [ ] Pesquisar pelo nome do hábito na lista carregada, ignorando acentos e maiúsculas. Distinguir uma conta vazia de uma busca sem resultados e oferecer **Limpar filtros**.
- [ ] Combinar o filtro de categoria, inclusive **Sem categoria**, com tipo, frequência e status. Filtrar a lista já carregada e manter o resumo e o gráfico globais. Limpar a seleção se a categoria for removida.
- **Aceite** — criar “Estudos”, associar dois hábitos, localizar “Inglês” com “ingles” e o filtro de categoria ativo, editar a cor e recarregar a página. Os cartões refletem a edição. Excluir “Estudos” torna ambos visíveis em **Sem categoria**.

### 9C. Favoritos, períodos do dia e duplicação

- [ ] Persistir o favorito e um período preferencial por hábito em nova migração. Os existentes começam desmarcados e disponíveis em **Qualquer horário**. Essas opções organizam a tela e ficam independentes da frequência e dos lembretes.
- [ ] Permitir destacar e filtrar favoritos. Oferecer a visualização por **Manhã**, **Tarde**, **Noite** e **Qualquer horário**, mantendo a lista completa como padrão. Aplicar filtros antes de agrupar e exibir cada hábito uma única vez. Preservar a ordem da lista dentro de cada grupo, inclusive após a entrega da 9D.
- [ ] Abrir **Duplicar** com nome, categoria, período preferencial, tipo, frequência, meta e unidade preenchidos. Permitir ajustes antes de salvar. Criar outro ID, com progresso e sequência zerados, sem copiar histórico, favorito ou pausas.
- [ ] Preservar o rascunho do cartão ao favoritar. Em falha de gravação, restaurar o estado confirmado. Alterações apenas de organização ficam fora do sino. Duplicar gera o aviso normal de criação.
- **Aceite** — favoritar “Ler” e associá-lo à noite, recarregar e conferir a combinação de busca, categoria e favoritos. Duplicar uma meta de 4/10 cria outra de 0/10. Cancelar a duplicação preserva a quantidade de hábitos.

### 9D. Ordem manual persistente

- [ ] Definir uma ordem inicial estável por data de criação e ID para a base existente. Persistir a posição por conta em nova migração. Inserir novos hábitos no fim.
- [ ] Criar um modo **Organizar** para a lista completa de ativos. Permitir mover para cima e para baixo por teclado ou toque, salvar e cancelar. Suspender filtros, busca e agrupamento durante a edição e restaurá-los ao sair. A posição é global para a conta e os favoritos conservam sua posição.
- [ ] Salvar a ordem em uma única operação transacional. Validar a revisão da lista, a conta e o conjunto completo de IDs. Invalidar a revisão ao criar, excluir, arquivar, restaurar ou mover hábitos. Registrar progresso em outra aba preserva a revisão da ordem. Rejeitar IDs duplicados, ausentes ou de terceiros. Após falha de rede, consultar a ordem salva antes de reenviar.
- **Aceite** — mover o último hábito para o início, salvar e conferir em outra sessão. Cancelar preserva a ordem anterior. Uma lista desatualizada exige recarga antes de salvar. Reordenar não gera avisos nem altera o progresso.

### 9E. Arquivamento e restauração

- [ ] Registrar intervalos de arquivamento em nova migração para representar várias pausas. Usar o dia da API e manter o arquivamento independente de `PENDENTE` e `CONCLUIDO`.
- [ ] Oferecer **Arquivar** no cartão e uma lista **Arquivados** com histórico, restauração e exclusão definitiva com confirmação. Exigir a revisão atual para arquivar e restaurar. Bloquear edições e registros de progresso enquanto o hábito estiver arquivado.
- [ ] Retirar o hábito de Hoje e do resumo de ativos imediatamente. Preservar períodos encerrados. Na Rotina, excluir períodos inteiramente arquivados do cálculo de metas previstas e manter cada registro associado a uma única meta.
- [ ] Durante a pausa, mostrar o total do período aberto no histórico individual e suspender sua contagem na Rotina até a restauração ou o fechamento. Se houver restauração no mesmo período, retomar esse total. Se o período terminar durante a pausa, manter o registro no fechamento original. Na ausência de registro, dispensar a meta se o hábito estiver arquivado no fechamento.
- [ ] Tratar zero informado como registro existente. Ao fechar um período arquivado com progresso parcial, contar a meta como pendente. Para um período dispensado, excluir a meta do denominador da taxa. Usar essa regra também nas pausas programadas da etapa 10.
- [ ] Restaurar o hábito no fim da lista, com favorito e horário preservados. Se a categoria foi excluída, restaurar em **Sem categoria**. Retomar com total vazio em um novo período. Períodos dispensados não contam como conclusão nem quebram a sequência. Aplicar a mesma regra ao cartão, ao histórico individual, à Rotina e às estatísticas.
- **Aceite** — arquivar uma leitura semanal de 4/10, restaurar na mesma semana e conferir 4/10. Repetir atravessando uma segunda-feira e verificar o registro anterior e o novo período vazio. Cobrir também virada de mês, duas pausas, restauração no mesmo dia e conflito entre abas.

### 9F. Validação conjunta e entrega

- [ ] Preparar os testes junto com cada subetapa. Concentrar a execução da etapa 9 neste fechamento, seguindo [quando executar os testes](#quando-executar-os-testes).
- [ ] Validar migrações em banco vazio e a partir da V6 populada. Conferir isolamento entre contas, mudanças concorrentes, falhas de gravação, exclusão de categoria, ordenação e restauração nos três tipos de frequência.
- [ ] Ensaiar no Chrome em 390 e 1.280 px o percurso de criar categoria, associar hábitos, pesquisar, favoritar, agrupar por horário, duplicar, reordenar, arquivar, consultar o histórico e restaurar. Conferir teclado, foco e persistência após recarga.
- [ ] Comparar GETs e SELECTs com a [referência da etapa 8](#validação-local-da-etapa-8), usando 1 e 50 hábitos, várias categorias e itens arquivados. Verificar que filtrar e agrupar localmente dispensa novas requisições. Investigar consultas por cartão e justificar eventuais mudanças nos limites por rota.
- [ ] Atualizar contratos, guias e roteiro de apresentação. Registrar resultados e pendências, conferir o push e acompanhar o CI do último commit de código.

## 10. Frequências flexíveis, metas e registros

- [ ] Oferecer incrementos rápidos configuráveis, correção do total e desfazer a última alteração. Garantir que repetir uma requisição some o valor apenas uma vez e que desfazer respeite edições posteriores.
- [ ] Permitir selecionar dias da semana e preservar a agenda vigente em cada período. Aplicar as regras de pausa da etapa 9 às metas previstas e sequências.
- [ ] Incluir dias alternados, intervalos de N dias, dias úteis e metas de N dias distintos por semana. Distinguir dias de prática do total acumulado. Definir início e término opcionais.
- [ ] Adicionar limites máximos e hábitos de abstinência. Exigir registro explícito, inclusive zero, e avaliar a conclusão no encerramento. Mostrar a diferença entre dia sem informação e limite respeitado.
- [ ] Programar férias e pausas individuais ou coletivas com retorno automático. Aplicar a regra da 9E aos períodos dispensados. A retomada automática deve respeitar um arquivamento manual posterior.
- [ ] Permitir corrigir registros passados e incluir anotações. Definir limites de edição, usar a configuração válida na data e impedir duplicação do total semanal ou mensal.
- **Aceite** — uma meta de segunda, quarta e sexta ignora a terça. Corrigir a quarta atualiza histórico, taxa e sequência sem alterar o total de outro período. Dois treinos na segunda contam como um dia em uma meta de três dias por semana. Somar 5 a 12 e desfazer retorna a 12.

## 11. Estatísticas, calendário anual e relatórios

- [ ] Criar mapa anual de atividade, evolução semanal e mensal, comparação entre períodos, melhor sequência e desempenho por categoria e dia da semana.
- [ ] Distinguir progresso parcial, conclusão e ausência de meta. Usar o histórico de categorias da 9A e medir o custo das agregações.
- [ ] Gerar resumos semanais e mensais com metas previstas e realizadas, variações e quantidade restante. Exibir o intervalo e a base de cada cálculo. Usar regras determinísticas e indicar quando faltam dados para comparar.
- **Aceite** — os totais de um mesmo intervalo conferem com a Rotina, inclusive após correções retroativas e pausas.

## 12. Pomodoro, cronômetro e sessões de foco

- [ ] Configurar duração de foco, pausas curtas e longas. Recuperar a sessão ao recarregar ou retomar a aba e manter histórico de tempo focado.
- [ ] Oferecer cronômetro livre, tela cheia e sons ambientes opcionais com controle de volume. Excluir pausas do tempo focado e evitar duas sessões simultâneas na mesma conta.
- [ ] Vincular sessões a hábitos medidos em tempo. Somar os minutos concluídos ao total existente uma única vez, tratando concorrência, interrupções e virada de período.
- **Aceite** — uma sessão de 25 minutos sobre 40 já registrados resulta em 65, inclusive após recarga ou repetição da confirmação.

## 13. Lembretes, entrega de eventos e atualizações em tempo real

- [ ] Resolver primeiro a perda de avisos observada na 8C com **Transactional Outbox**. Salvar o evento na transação do hábito, publicar com confirmação, repetir falhas com o mesmo ID e manter a deduplicação no consumidor.
- [ ] Permitir horários recorrentes, avisos de encerramento e resumo semanal. Permitir adiar, silenciar por intervalo e escolher canais. Considerar o fuso do serviço até a etapa 16, dias previstos, pausas e metas já concluídas.
- [ ] Reaproveitar o serviço de notificações e o RabbitMQ. Definir recuperação após indisponibilidade e evitar duplicatas. Oferecer notificações do navegador mediante permissão.
- [ ] Atualizar o sino em tempo real com Server-Sent Events (SSE). Recuperar a lista ao reconectar e manter a consulta manual disponível.
- **Aceite** — parar o RabbitMQ, criar um hábito e reiniciar o broker produz um único aviso após a recuperação. Cada ocorrência gera no máximo um aviso por canal. A recusa da permissão do navegador preserva o acesso pelo sino.

## 14. Conquistas, desafios e retrospectiva

- [ ] Definir critérios para primeira conclusão, sequências, semana perfeita, retomada e tempo de foco. Usar os históricos das etapas 10 a 12.
- [ ] Oferecer desafios pessoais com prazo, níveis opcionais e retrospectiva anual baseada nos relatórios da etapa 11.
- [ ] Exibir conquistas discretamente e definir o efeito de correções retroativas sobre conquistas já liberadas.
- **Aceite** — recalcular o mesmo histórico mantém uma única conquista por conta e marco atingido.

## 15. Tema, acessibilidade, PWA e portabilidade

- [ ] Oferecer tema claro, escuro e do sistema, com preferência persistida e contraste acessível. Revisar teclado, leitores de tela, ampliação de texto e redução de movimento.
- [ ] Permitir instalação como PWA. Definir o que funciona sem conexão e como limpar dados locais ao sair ou trocar de conta.
- [ ] Exportar hábitos e registros em CSV por intervalo, incluindo categorias, unidades e datas. Preservar acentos e tratar conteúdo interpretável como fórmula em planilhas.
- [ ] Importar CSV com prévia, validação por linha e tratamento de duplicatas. Criar backup estruturado de categorias, hábitos, agendas, pausas e registros, com versão do formato e restauração transacional na conta atual. Excluir credenciais e sessões do arquivo.
- **Aceite** — restaurar o backup em conta vazia e conferir totais e vínculos. Reimportar o mesmo CSV preserva os totais. Conferir os temas no celular e desktop, instalar e reabrir a aplicação e comparar o CSV com o histórico da conta selecionada.

## 16. Conta, sessões e preferências

- [ ] Permitir alterar a senha com confirmação da atual e recuperar o acesso por contato verificado, com código de uso único e validade limitada. Definir canal para contas cadastradas apenas com telefone.
- [ ] Listar sessões ativas, identificar a atual e permitir encerrar uma ou todas. Oferecer foto de perfil opcional. Avaliar login com Google e segundo fator após o fluxo básico.
- [ ] Configurar fuso horário e primeiro dia da semana por conta. Aplicar mudanças a partir de uma data definida nas agendas, estatísticas e notificações, preservando períodos encerrados.
- **Aceite** — revogar uma sessão invalida seu token nas duas APIs e mantém as demais ativas. Trocar o fuso não duplica registros nem lembretes.

## 17. Objetivos de longo prazo

- [ ] Criar objetivos com prazo e marcos intermediários. Vincular hábitos, definir a contribuição de cada um e acompanhar o avanço acumulado por unidade.
- [ ] Usar as sessões da etapa 12 já creditadas no hábito uma única vez. Recalcular o avanço após correções e preservar contribuições históricas ao arquivar.
- **Aceite** — um objetivo de inglês mostra horas de estudo e livros concluídos separadamente. Uma sessão de 25 minutos acrescenta exatamente 25 minutos ao objetivo.

## 18. Diário pessoal, humor e energia

- [ ] Oferecer entrada diária privada e opcional com humor, energia, sono, concentração e texto livre. Permitir consultar, editar, excluir e incluir o diário no backup mediante escolha explícita.
- [ ] Cruzar entradas com a rotina do mesmo dia. Mostrar quantidade de observações e descrever associações sem atribuir causalidade.
- **Aceite** — dias sem resposta ficam fora das médias. Excluir uma entrada atualiza o relatório e preserva os registros dos hábitos.

## 19. Planejamento semanal e modelos de rotina

- [ ] Exibir os sete dias conforme as preferências da conta, com atividades previstas, tempo estimado e revisão da semana anterior. Permitir redistribuir planos futuros respeitando as recorrências da etapa 10.
- [ ] Oferecer modelos editáveis para estudos, saúde, programação e organização pessoal. Permitir selecionar hábitos, revisar metas e identificar duplicatas antes da criação em lote.
- **Aceite** — personalizar um modelo e confirmar duas vezes cria cada hábito uma única vez. Reagendar uma atividade futura preserva o histórico encerrado.

## 20. Documentação das APIs, monitoramento e desempenho

- [ ] Documentar as duas APIs com OpenAPI, incluindo autenticação, revisões, erros e exemplos sintéticos. Verificar os contratos contra as rotas implementadas.
- [ ] Medir latência, erros, tamanho das filas e eventos pendentes da Outbox. Avaliar Prometheus e Grafana em perfil opcional com acesso restrito e métricas sem dados pessoais.
- [ ] Preparar cenários de carga com k6 em ambiente isolado. Comparar painel, histórico, gravações concorrentes e entrega de avisos com as medições existentes. Avaliar cache apenas diante de gargalos medidos.
- **Aceite** — publicar instruções reproduzíveis, volume de dados, limites de erro e latência, resultados e gargalos encontrados. Manter a demonstração local independente da infraestrutura de monitoramento.

## Ideias para avaliar após a etapa 20

Grupos privados, desafios entre amigos e rankings dependem de regras de compartilhamento e privacidade. Outras possibilidades são integração com Google Calendar ou iCalendar, sincronização offline, aplicativo nativo, API pública e assistente de produtividade com IA. Avaliar demanda, custo e manutenção antes de abrir novas etapas.

## Verificação e entrega

### Validação local da etapa 8

Em 20/12/2026, a validação conjunta da 8A, 8B e 8C usou ambientes descartáveis e contas fictícias.

- Com JDK 21, os dois serviços passaram nos 21 testes Java, incluindo 18 isolados e três com MySQL e RabbitMQ via Testcontainers. Não houve falhas nem testes ignorados.
- A configuração do Compose de desenvolvimento, a instalação limpa, o lint e o build de produção passaram. O npm local com Node 26.15 avisou que bloqueou scripts de instalação do SWC e do esbuild. O aviso de `baseline-browser-mapping` desapareceu. O frontend também compilou no Linux do Docker.
- O Flyway inicializou o MySQL vazio e preservou os históricos ao reiniciar os dois serviços. A V5 manteve os registros anteriores e a V6 converteu `ATRASADO` de acordo com a conclusão salva. A sessão revogada continuou inválida e a outra permaneceu ativa nas duas APIs.
- Os fluxos integrados passaram nos perfis `docker` e `default`, com o navegador em São Paulo e UTC. Passaram as verificações de CORS, saúde das APIs, remoção da rota de teste e rejeição do status antigo. O Chrome preservou o rascunho após erro de gravação e exigiu revisão na virada do dia. As correções simultâneas respeitaram a revisão do registro. A suíte verificou a leitura de eventos antigos com e-mail e a ausência do campo nos novos.
- Os dois históricos atualizaram o limite de data ao retomar a aba, mantendo o intervalo personalizado. A Rotina contou o progresso parcial sem aumentar a taxa de conclusão. Uma falha simulada no MySQL reverteu a gravação e preservou o valor digitado para nova tentativa.
- Com o consumidor parado, três eventos aguardaram na fila e geraram três avisos após o reinício. No fim do perfil `default`, com o próprio RabbitMQ parado, a criação persistiu e a API de notificações não retornou aviso para o novo hábito.
- O [ensaio no Chrome](infra/tests/demo.mjs) passou em 390 e 1.280 px após corrigir dois problemas do teste. O seletor de “Rotina” também encontrava “Ver rotina”, e o calendário da tela anterior podia satisfazer a espera antes de os dados novos chegarem. O ensaio agora aguarda o título e o total exclusivos da Rotina.
- Com a gravação sem resposta por 15 segundos, o total salvo continuou em 4 e o rascunho de 8 ficou editável. Ao corrigir para 10, a taxa da Rotina passou de 0% para 100%. O logout confirmado invalidou a sessão nas duas APIs. Quando o pedido foi interrompido antes de chegar ao servidor, a saída removeu o token local e as duas APIs ainda aceitaram a sessão.
- As [medições](infra/tests/metrics.mjs) permaneceram dentro dos limites da 7D. Com 1 e 50 hábitos, o painel usou 5 GETs e 14 SELECTs. A Rotina usou 2 GETs e 5 SELECTs. Consultar outro intervalo de 7 ou 30 dias com 50 hábitos exigiu 1 GET e 3 SELECTs.

### Validação local da etapa 7 em 20/12/2026

- Os 21 testes Java passaram com JDK 21. Foram 18 isolados e três com MySQL e RabbitMQ via Testcontainers. A suíte cobriu concorrência, relógios em UTC e São Paulo, sessões independentes, semana na virada do ano e fevereiro bissexto.
- O Flyway criou as tabelas a partir de um banco vazio. As duas APIs mantiveram a sessão ativa e recusaram a revogada após reiniciar. No segundo banco descartável, a V5 preservou registros anteriores e transferiu o último total de 27/02/2024 para 29/02 no hábito mensal e 03/03 no semanal.
- O lint e o build de produção passaram com Node 26.15. O npm avisou sobre scripts de instalação bloqueados do SWC e do esbuild. O lint avisou sobre os dados antigos de `baseline-browser-mapping`. O ensaio no Nginx passou em 390 e 1.280 px.
- Os fluxos HTTP e Chrome passaram nos perfis `docker` e `default`, incluindo a correção do total semanal e mensal, o descarte com confirmação, a reversão da transação após falha, o logout nas duas APIs, a exclusão com duas sessões e a recuperação da fila de notificações.
- O Chrome permitiu editar enquanto o gráfico aguardava resposta. Após a falha simulada, repetir a consulta carregou só o gráfico. Retomar a aba no mesmo dia manteve a tela. Na virada simulada, houve uma única atualização da lista, do resumo e do gráfico.

A primeira medição da 7D encontrou 16 SELECTs na abertura do painel. Carregar o usuário associado ao hábito sob demanda eliminou uma consulta na lista e outra no histórico. As medições finais no perfil `docker` ficaram dentro dos limites por rota.

| Cenário | GETs | SELECTs |
| --- | ---: | ---: |
| Painel com 1 ou 50 hábitos | 5 | 14 |
| Abertura da rotina com 1 ou 50 hábitos | 2 | 5 |
| Rotina com 50 hábitos, troca para 7 ou 30 dias | 1 | 3 |

### Verificações anteriores

**Validação local da etapa 7A em 20/12/2026** — passaram os 14 testes Java, incluindo três com Testcontainers, o lint, o build, as migrações com reinício, o ensaio em 390 e 1.280 px e os fluxos HTTP e Chrome nos perfis `docker` e `default`. Com duas gravações concorrentes na mesma revisão, uma recebeu HTTP 200 e a outra HTTP 412. Uma autorização antiga de descarte não apagou o valor corrigido em outra sessão. A troca de 4/10 páginas para sim ou não e depois para 3 horas deixou o dia sem registro. Em um MySQL descartável com a V2 populada, a V3 iniciou a versão em zero e preservou os registros de 10/10 e 4/10 páginas e o resumo de 40%. O dashboard manteve 5 GETs e 14 SELECTs com 1 e 50 hábitos.

**Validação local da etapa 6 em 19/12/2026** — passaram os 13 testes Java com JDK 21, incluindo três com Testcontainers, a instalação limpa, o lint e o build do frontend com Node 26.15 e o ensaio completo nos dois tamanhos de tela. O Compose de desenvolvimento iniciou os cinco serviços com volumes novos. No Chrome, a navegação e os formulários couberam em 320, 390, 430, 768, 1.024 e 1.440 px, inclusive com nomes longos. Falhas simuladas na lista, no formulário e no histórico permitiram nova tentativa. A falha ao salvar preservou o rascunho. A conferência das saídas do Compose não encontrou os quatro valores gerados nem tokens JWT.

Os fluxos HTTP e Chrome passaram nos perfis `docker` e `default`. O dashboard manteve 5 GETs e 14 SELECTs com 1 e 50 hábitos. O teste de migrações inicializou um MySQL vazio e preservou os históricos do Flyway depois do reinício. A revisão dos documentos conferiu 100 links locais e 14 exemplos JSON. A instalação local avisou sobre scripts de dependências bloqueados pelo npm e dados antigos de `baseline-browser-mapping`. O lint e o build terminaram com código zero.

**Validação local da etapa 5 em 18/12/2026** — passaram os 13 testes Java, incluindo três com Testcontainers, lint, build, Flyway com reinício e os fluxos HTTP e Chrome nos perfis `docker` e `default`. Os [testes no navegador](infra/tests/flows.mjs) cobrem a lista vazia, o contador, a leitura no desktop e no celular e o acesso ao histórico durante uma falha da API de notificações. O teste móvel detectou rolagem horizontal na sequência semanal. Após ajustar as sete colunas, o dashboard com o sino aberto coube em 320, 390, 430, 768 e 1.280 px na verificação com dados sintéticos. A abertura do dashboard manteve 5 GETs e 14 SELECTs com 1 ou 50 hábitos.

**Validação local da etapa 4 em 18/12/2026** — passaram 12 testes Java, incluindo dois com Testcontainers, lint, build, Flyway com reinício e os fluxos HTTP e Chrome nos perfis `default` e `docker`. O [teste com duas contas](Back-end/habito-service/src/test/java/com/example/habito_service/HabitoServiceApplicationTests.java) conferiu filtros, totais, sequência de 41 dias interrompida por um registro parcial e a coleção de registros sem carregar. As três rotas de histórico rejeitaram datas inválidas, intervalos incompletos, invertidos e excessivos com HTTP 400. Em UTC e São Paulo, os dois históricos mantiveram a última seleção após receber a resposta atrasada. Concorrência, reversão de gravação, exclusão e isolamento continuaram passando.

**Validação local da 3B.3 em 18/12/2026** — passaram os 11 testes Java, incluindo dois com Testcontainers, lint, build, o teste de criação e reinício com Flyway e os fluxos HTTP e Chrome nos perfis `default` e `docker`. Nos dois fusos, o histórico exibiu 4/10 páginas (40%) na terça-feira, 31/12/2024, e 20/20 minutos (100%) na quarta-feira, 01/01/2025, mesmo depois de trocar o hábito para sim ou não. A interface também rejeitou o intervalo invertido. O teste de falha de gravação da 3B.2 continuou revertendo a transação. Em outro MySQL descartável, a aplicação do SQL da V2 sobre a V1 populada preservou o valor 4 e copiou a meta 10 e a unidade do hábito quantitativo. O registro de sim ou não ficou sem meta nem unidade.

**Validação local da 3B.2 em 15/12/2026** — passaram os nove testes Java, incluindo dois com Testcontainers, o teste de reinício com Flyway, o lint, o build e os fluxos HTTP e Chrome nos perfis `default` e `docker`. A falha de gravação simulada produziu o HTTP 500 esperado. A recarga confirmou o último valor salvo, e as verificações de edição, isolamento entre contas e notificações continuaram passando.

**Validação local da 3B.1 em 15/12/2026** — passaram os seis testes Java, lint, build, o teste de reinício com Flyway e os fluxos HTTP e Chrome nos perfis `default` e `docker`. A edição preservou o registro parcial e o concluído. A API também preservou a conclusão de um hábito `SIM_NAO` ao receber o antigo pedido de edição com progresso zero. As medições do dashboard e da rotina coincidiram com a referência de 1B.

**Validação local da 3A simplificada em 15/12/2026** — passaram os seis testes Java, incluindo dois com Testcontainers, o teste de criação e reinício do MySQL e os fluxos de navegador nos perfis `docker` e `default`. Lint e build passaram, com aviso de dados desatualizados do pacote `baseline-browser-mapping`. Os testes usaram ambientes descartáveis e deixaram o banco de desenvolvimento intacto.

### Quando executar os testes

- **Subetapas intermediárias** — implementar as mudanças, escrever os testes necessários, revisar o diff e registrar as verificações pendentes. Fazer commit com `[skip ci]` e conferir o push. Adiar a execução dos testes, o lint, o build e a criação de contêineres até o fim da etapa principal.
- **Fechamento da etapa principal** — executar as [verificações locais](README.md#executar-as-verificações) sobre as mudanças acumuladas, incluindo lint, build, testes Java, Testcontainers, migrações, fluxos integrados nos dois perfis e ensaio da apresentação. Usar dados sintéticos e ambientes descartáveis. Corrigir falhas, atualizar o plano, fazer o commit final de código sem `[skip ci]`, conferir o push e verificar o GitHub Actions.

Na etapa 9, aplicar o fluxo intermediário de 9A a 9E e fechar o conjunto na 9F. Se o último push contiver apenas documentação, garantir que o último commit de código acione o CI.

# Refatoração do MindFocus

**Projeto acadêmico com dados fictícios e descartáveis.** O objetivo é demonstrar uma aplicação funcional, com código compreensível, regras consistentes e execução local reproduzível. Podemos recriar o banco e as filas durante o desenvolvimento. Uma edição normal na interface deve continuar preservando o progresso do usuário.

**Próxima entrega — 4.** Reduzir as consultas SQL do dashboard e do histórico. Repetir as medições com 1 e 50 hábitos e verificar a troca rápida de períodos.

| Etapa | Estado | Resultado esperado |
| --- | --- | --- |
| 1A e 1B | Concluídas | Testes locais repetíveis e medições de referência |
| 2 | Concluída | Sessão e perfil coerentes entre API e interface |
| 3A | Concluída | Flyway cria as tabelas e permite reiniciar com o mesmo banco |
| 3B | Concluída | Edição, registro diário e histórico usam o dia de referência do serviço |
| 4 | Parcial | Dashboard sem GETs por cartão. Falta reduzir consultas SQL e testar a troca rápida de períodos |
| 5 | Parcial | Notificações internas com fluxo simples de demonstrar |
| 6 | Planejada | Interface revisada e roteiro de apresentação reproduzível |

## Arquitetura e limites

- O [frontend](Front-end/src) usa React e TypeScript. Agrupar tela, estado e acesso à API por funcionalidade conforme cada fluxo for revisado.
- O [serviço de hábitos](Back-end/habito-service) controla identidade, perfil, hábitos, registros diários e estatísticas. Manter as regras de progresso no backend.
- O [serviço de notificações](Back-end/notification-service) consome eventos do RabbitMQ e oferece lista, contagem e marcação de leitura. O UUID identifica o usuário.
- Manter os dois serviços Spring Boot e o MySQL compartilhado. O [Compose](infra/docker-compose.yml) também inicia o RabbitMQ e o frontend. Evitar novos serviços ou componentes de infraestrutura sem uma necessidade da demonstração.

## 1. Testes locais e medições

### 1A. Ambiente

- [x] Padronizar os wrappers Maven. Testes de contexto usam H2 e broker em memória. Os testes `*IT` usam MySQL e RabbitMQ em contêineres descartáveis.
- [x] Documentar [como executar as verificações](README.md#executar-as-verificações). O GitHub Actions continua em pausa por faturamento. O aceite é local.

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
- [x] Substituir a suíte de compatibilidade com versões antigas pelo [teste de banco novo e reinício](infra/tests/migrations.mjs). Conferir as quatro tabelas de domínio, a V1 de cada serviço, a V2 de hábitos e a estabilidade dos históricos.

Para uma mudança de esquema, adicionar o próximo SQL no serviço responsável. Usar um banco exclusivo do projeto. Se a base fictícia ficar incompatível, [recriar a demonstração](README.md#recriar-a-demonstração-do-zero). Não há exigência de recuperar dados antigos, reconstruir metas passadas ou testar o retorno a binários anteriores.

### 3B. Editar e registrar progresso

#### 3B.1. Preservar o dia ao editar

- [x] Separar os campos editáveis do estado diário no [formulário](Front-end/src/components/NewHabitModal/newhabitmodal.tsx) e na [API](Back-end/README.md#hábitos). Para renomear, basta enviar o nome no PUT. A criação usa os padrões da entidade. A edição preserva os campos omitidos e ignora tentativas de definir progresso, conclusão ou status.
- [x] Salvar meta e unidade. A meta quantitativa deve ser positiva. Ao mudar a meta ou o tipo, recalcular o dia com o registro existente. Ao trocar para `SIM_NAO`, remover meta e unidade. A 3B.3 preserva a configuração de cada data anterior.
- [x] Verificar nos [testes integrados](infra/tests/flows.mjs) que renomear e recarregar mantém 4 de 10 (40%) e depois 10 de 10 (100%) no cartão, na API e no histórico. Confirmar no MySQL um único registro com o mesmo ID e valor antes e depois de cada edição.

#### 3B.2. Unificar o registro diário

- [x] Substituir os dois POSTs de [HabitsService.ts](Front-end/src/Services/HabitsService.ts) por um único [registro transacional](Back-end/README.md#registro-diário) em `/concluir`. Remover a rota `/progresso` e bloquear o hábito durante a gravação, a edição e o desfazer.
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

**Limite de escopo** — manter os cálculos de `SEMANAL` e `MENSAL` como estão. Confirmar como as metas devem se acumular e quando reiniciar antes de alterar essas frequências. A demonstração cobre o fluxo diário.

## 4. Dashboard e histórico

Medição após a 3B.2 em 15/12/2026, com os mesmos cenários de 1B no perfil Docker.

| Cenário | GETs | SELECTs | Bytes |
| --- | ---: | ---: | ---: |
| Dashboard com 1 hábito | 5 | 15 | 1.024 |
| Dashboard com 50 hábitos | 5 | 162 | 12.837 |
| Rotina com 50 hábitos em 7 dias | 1 | 53 | 554 |
| Rotina com 50 hábitos em 30 dias | 1 | 53 | 2.164 |

- [x] Retornar valor, percentual, conclusão e sequência com a lista de hábitos. O [dashboard](Front-end/src/pages/Dashboard/dashboard.tsx) e o [cabeçalho](Front-end/src/components/HeaderDashboard/headerdashboard.tsx) usam a mesma sequência global, independente dos filtros. As duas rotas de resumo compartilham a implementação. Os testes verificam que a página não pede estatísticas nem conclusão por cartão.
- [ ] Substituir o carregamento de `Habito.concluidoList` por consultas por usuário e período. Hoje a listagem, o resumo e o histórico do dashboard ainda carregam todos os registros de cada hábito. Preservar os testes de concorrência, correção e exclusão ao mudar esse acesso.
- [x] Na 3B.3, separar a consulta da data de referência da busca por período no [histórico individual](Front-end/src/pages/HabitHistory/habithistory.tsx). Ignorar respostas antigas e sinalizar intervalos invertidos na interface.
- [ ] Simular respostas fora de ordem no Chrome e conferir a última seleção. Verificar também a validação de intervalos na API e o custo da abertura da rotina, que consulta o resumo para obter `dataConsulta`.

**Aceite** — repetir a medição de 1B. Manter o número de GETs constante e mostrar que as consultas SQL deixam de crescer por hábito ou por dia. Conferir totais, filtros e a última seleção ao trocar de período rapidamente.

## 5. Notificações internas

- [x] Manter o [contrato de eventos](Back-end/README.md#integração-com-rabbitmq) e os [testes de reentrega](infra/tests/recovery.mjs). O consumidor usa o UUID do evento para evitar duplicatas, tenta processar até três vezes e encaminha falhas persistentes à fila de erros.
- [ ] Simplificar as filas da demonstração. Hoje `habito.criado.listener.queue` entrega as mensagens. As filas `mindfocus.notification.queue` e `mindfocus.habito.queue` acumulam cópias. Ajustar o teste que lê uma dessas cópias antes de retirar vínculos sem uso.
- [ ] Alinhar o texto da interface ao comportamento real. A criação, edição e exclusão geram notificações internas. A conclusão ainda não gera evento. A opção `notificacaoAtiva` existe apenas na tela. Removê-la se a preferência não fizer parte da apresentação ou implementar a persistência e testar a opção.

**Aceite** — criar, editar e excluir um hábito. Conferir uma notificação por evento, a lista do usuário e o contador após marcar como lida duas vezes. Mostrar que a indisponibilidade das notificações não bloqueia o uso de hábitos.

**Limite da demonstração** — uma interrupção antes de o produtor publicar pode deixar o hábito salvo sem notificação. Outbox transacional, monitoramento operacional e envio externo são extensões opcionais. A recuperação do consumidor já implementada cobre mensagens recebidas pelo broker.

## 6. Interface e apresentação

- [ ] Revisar filtros e variantes de cartões, remover duplicações e arquivos sem uso. Agrupar estilos e tipos conforme a funcionalidade.
- [ ] Verificar página inicial, cadastro, login, perfil, dashboard, rotina, histórico e notificações em celular e desktop. Conferir teclado, foco nos modais, carregamento, telas vazias e mensagens de erro.
- [ ] Revisar os READMEs e padronizar as instruções de execução local. Conferir as versões necessárias de Java e Node e manter credenciais fora do Git e dos logs.
- [ ] Ensaiar a apresentação com uma base nova. Subir pelo Compose, cadastrar uma conta, criar um hábito diário, registrar progresso parcial, editar, concluir, consultar o histórico, ler a notificação e sair. Recarregar uma rota privada pelo Nginx durante o ensaio.

## Verificação e entrega

**Validação local da 3B.3 em 18/12/2026** — passaram os 11 testes Java, incluindo dois com Testcontainers, lint, build, o teste de criação e reinício com Flyway e os fluxos HTTP e Chrome nos perfis `default` e `docker`. Nos dois fusos, o histórico exibiu 4/10 páginas (40%) na terça-feira, 31/12/2024, e 20/20 minutos (100%) na quarta-feira, 01/01/2025, mesmo depois de trocar o hábito para sim ou não. A interface também rejeitou o intervalo invertido. O teste de falha de gravação da 3B.2 continuou revertendo a transação. Em outro MySQL descartável, a aplicação do SQL da V2 sobre a V1 populada preservou o valor 4 e copiou a meta 10 e a unidade do hábito quantitativo. O registro de sim ou não ficou sem meta nem unidade.

**Validação local da 3B.2 em 15/12/2026** — passaram os nove testes Java, incluindo dois com Testcontainers, o teste de reinício com Flyway, o lint, o build e os fluxos HTTP e Chrome nos perfis `default` e `docker`. A falha de gravação simulada produziu o HTTP 500 esperado. A recarga confirmou o último valor salvo, e as verificações de edição, isolamento entre contas e notificações continuaram passando.

**Validação local da 3B.1 em 15/12/2026** — passaram os seis testes Java, lint, build, o teste de reinício com Flyway e os fluxos HTTP e Chrome nos perfis `default` e `docker`. A edição preservou o registro parcial e o concluído. A API também preservou a conclusão de um hábito `SIM_NAO` ao receber o antigo pedido de edição com progresso zero. As medições do dashboard e da rotina coincidiram com a referência de 1B.

**Validação local da 3A simplificada em 15/12/2026** — passaram os seis testes Java, incluindo dois com Testcontainers, o teste de criação e reinício do MySQL e os fluxos de navegador nos perfis `docker` e `default`. Lint e build passaram, com aviso de dados desatualizados do pacote `baseline-browser-mapping`. Os testes usaram ambientes descartáveis e deixaram o banco de desenvolvimento intacto.

Em cada bloco, testar o comportamento alterado e atualizar os documentos afetados. Para a verificação integrada, executar [os testes locais](README.md#executar-as-verificações) em sequência, com dados sintéticos. Incluir `npm run test:migrations` ao mudar persistência, o lint e o build ao mudar o frontend e os fluxos HTTP e Chrome ao alterar a integração. Conferir o diff, commitar com `[skip ci]` enquanto o CI estiver em pausa e verificar o push.

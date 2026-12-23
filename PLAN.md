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

## Entregas concluídas

As etapas 1 a 3 estabeleceram os testes, as sessões, o Flyway e o registro de progresso. As etapas 4 a 6 consolidaram o painel, as notificações e a interface. As etapas 7 e 8 trataram concorrência, frequências, falhas de rede e desempenho.

Consultar o [registro das etapas 1 a 8](docs/VALIDACOES.md#registro-das-etapas-concluídas), os [limites por rota](docs/VALIDACOES.md#7d-interface-desempenho-e-regressão) e a [validação da etapa 8](docs/VALIDACOES.md#validação-local-da-etapa-8).

## Prioridades e dependências

| Prioridade | Etapas | Dependências que orientam a execução |
| --- | --- | --- |
| Essencial | 9 a 13 | A 9 fornece o calendário para a 10. A 11 usa as duas. A 12 reutiliza os incrementos da 10. A 13 exige as preferências de calendário antes de agendar avisos. |
| Complementar | 14 a 16 | A 14 usa os históricos de 10 a 12. A 15 estabelece o formato de backup. A 16 amplia as preferências iniciadas na 13. |
| Expansão | 17 a 20 | A 17 depende da 12, a 18 depende da 11 e da 15, a 19 depende da 10 e da 16. A 20 consolida contratos e medições. |

Os itens experimentais, como sons ambientes, login com Google e monitoramento com Grafana, ficam sujeitos ao custo e à utilidade na demonstração. Registrar a decisão ao fechar a etapa correspondente.

## Decisões técnicas permanentes

- **Regras de negócio** — manter um total editável por hábito e período. A API determina a data. Até haver preferência por conta, usar o fuso do serviço, segunda-feira como início da semana e dia 1 como início do mês. Preservar períodos encerrados nas edições normais.
- **Interface** — manter rascunhos em falhas e conflitos. Separar a organização visual da lista dos cálculos globais de progresso. Oferecer alternativas por teclado e toque.
- **Contratos e infraestrutura** — iniciar OpenAPI na 9A pelas rotas novas ou alteradas. Documentar autenticação, revisões, respostas e erros a cada entrega. Manter migrações Flyway incrementais e testar o isolamento por conta.
- **Portabilidade** — a partir da 15, toda nova informação persistida exige decidir se entra no backup. Atualizar versão, importação e testes de compatibilidade quando necessário. Excluir credenciais e sessões.

## Pendências técnicas conhecidas

- **9A e 9C** — o [serviço de hábitos](Back-end/habito-service/src/main/java/com/example/habito_service/services/HabitoService.java) emite um aviso em toda edição. Distinguir mudanças organizacionais desde a primeira associação de categoria.
- **9E e 10A** — o cálculo de sequências precisa reconhecer pausas. Períodos sem registro podem não ter a configuração histórica necessária para correção retroativa.
- **13A** — se o RabbitMQ estiver indisponível na publicação, o hábito pode ser salvo sem aviso. A recuperação da fila cobre apenas eventos já recebidos pelo broker.
- **16B** — se o logout não chegar ao servidor, a sessão permanece válida até expirar ou ser revogada. Permitir encerrá-la por outra sessão.

## 9. Organização e personalização dos hábitos

**Objetivo** — organizar a tela Hoje, localizar hábitos por categoria e retirar atividades da rotina com a opção de retomá-las. O serviço de hábitos continua responsável por essas regras. A 9A define os dados usados pela 9B e pelos relatórios da etapa 11. A 9C organiza a visualização, a 9D salva a ordem e a 9E integra o arquivamento. A 9F valida o conjunto.

### 9A. Categorias por conta e persistência

- [ ] Criar a próxima migração Flyway de hábitos (V7 prevista) para categorias com ID, proprietário, nome, cor e ícone. Cada hábito pode ter uma categoria ou ficar **Sem categoria**. Manter os hábitos existentes nessa segunda opção, com os registros e revisões preservados.
- [ ] Implementar CRUD em `/api/categorias`. Aceitar nomes de 1 a 50 caracteres após aparar e reduzir espaços consecutivos. Preservar a grafia e comparar nomes ativos por conta sem distinguir caixa ou acentos. Garantir unicidade no banco e validar cor e ícone contra opções predefinidas.
- [ ] Aceitar `categoriaId` na criação e edição de hábitos. Na edição, omitir o campo preserva a associação e enviar `null` remove o vínculo. Validar o proprietário em todas as operações e manter a proteção contra edições concorrentes.
- [ ] Usar intervalos de vigência como fonte única da associação, com início inclusivo e fim exclusivo no calendário da API. Cobrir desde a criação, inclusive o histórico anterior à V7 como **Sem categoria**. Impedir sobreposição. No mesmo dia vale a última escolha.
- [ ] Na etapa 11, usar a categoria da data de referência da meta e agrupar pelo ID. Mostrar o último nome conhecido, inclusive após renomeação. Excluir logicamente a categoria, liberar o nome para outro ID e apagar os dados ao excluir a conta.
- [ ] Exigir `If-Match` ao editar ou excluir categorias. Documentar 400 para dados inválidos, 404 para recurso ausente ou alheio, 409 para duplicidade, 428 para revisão ausente e 412 para revisão vencida.
- [ ] Na exclusão, bloquear a categoria e desvincular hábitos ativos e arquivados em uma transação. Atualizar a revisão de cada hábito desvinculado. Serializar associações concorrentes com a exclusão e rejeitar vínculos com categorias inativas. Uma renomeação altera só a revisão da categoria.
- [ ] Garantir integridade dos vínculos por conta. Indexar o catálogo por proprietário e os intervalos por hábito e data. Buscar as categorias em conjunto com a lista. Consultar o catálogo completo sob demanda. Suprimir avisos de edição exclusivamente organizacional.
- **Aceite** — duas contas podem criar “Estudos” e só acessam suas próprias categorias. Renomear ou excluir uma categoria preserva hábitos, metas, registros e sequências. Ao mover “Ler” de “Estudos” para “Lazer” em maio, as metas fechadas em abril continuam em “Estudos”. Cobrir também duas alterações no mesmo dia e exclusão seguida de recriação com o mesmo nome. Simular exclusão simultânea com edição do hábito e confirmar que uma revisão antiga não restaura o vínculo.

### 9B. Personalização, pesquisa e filtros

- [ ] Centralizar o gerenciamento de categorias em uma tela com contagem de hábitos ativos. Na 9E, incluir a contagem de arquivados separadamente. Mostrar as quantidades disponíveis na confirmação de exclusão.
- [ ] Permitir criar e selecionar categorias no formulário de hábito, preservando o rascunho ao voltar. Oferecer edição de nome, cor e ícone e confirmar a exclusão informando o efeito sobre os hábitos vinculados.
- [ ] Mostrar nome e ícone nos cartões, com cor de apoio, contraste legível e rótulos acessíveis. Prever nomes longos, lista vazia, falha de gravação e uso por teclado e celular.
- [ ] Pesquisar por termos do nome do hábito e da categoria na lista carregada, ignorando acentos e maiúsculas. Distinguir uma conta vazia de uma busca sem resultados e oferecer **Limpar filtros**.
- [ ] Combinar o filtro de categoria, inclusive **Sem categoria**, com tipo, frequência e status. Filtrar a lista já carregada e manter o resumo e o gráfico globais. Limpar a seleção se a categoria for removida. Ao recarregar ou retomar a aba, reconciliar categorias removidas em outra sessão. Oferecer a opção de lembrar filtros por conta neste dispositivo e limpar o estado em memória na troca de conta.
- **Aceite** — criar “Estudos”, associar dois hábitos, localizar “Inglês” com “ingles” e o filtro de categoria ativo, editar a cor e recarregar a página. Os cartões refletem a edição. Excluir “Estudos” torna ambos visíveis em **Sem categoria**.

### 9C. Favoritos, períodos do dia e duplicação

- [ ] Persistir o favorito e um período preferencial por hábito em nova migração. Os existentes começam desmarcados e disponíveis em **Qualquer horário**. Essas opções organizam a tela e ficam independentes da frequência e dos lembretes.
- [ ] Destacar favoritos sem mudar sua posição. Permitir filtrar favoritos e agrupar por **Manhã**, **Tarde**, **Noite** e **Qualquer horário**. Esta última opção remove a preferência. Manter a lista completa como padrão. Filtrar antes de agrupar, sem duplicar cartões, preservando a ordem dentro de cada grupo.
- [ ] Abrir **Duplicar** com o nome sugerido “Cópia de {nome}”, categoria, período preferencial, tipo, frequência, meta e unidade preenchidos. Permitir ajustes antes de salvar. Criar outro ID, com progresso e sequência zerados, sem copiar histórico, favorito ou pausas. Bloquear confirmações repetidas durante o envio.
- [ ] Preservar o rascunho do cartão ao favoritar. Em falha de gravação, restaurar o estado confirmado. Alterações apenas de organização ficam fora do sino. Duplicar gera o aviso normal de criação.
- **Aceite** — favoritar “Ler” e associá-lo à noite, recarregar e conferir a combinação de busca, categoria e favoritos. Duplicar uma meta de 4/10 cria outra de 0/10. Cancelar a duplicação preserva a quantidade de hábitos.

### 9D. Ordem manual persistente

- [ ] Definir uma ordem inicial estável por data de criação e ID para a base existente. Persistir a posição por conta em nova migração. Inserir novos hábitos no fim.
- [ ] Criar um modo **Organizar** para a lista completa de ativos. Permitir mover para cima e para baixo por teclado ou toque, salvar e cancelar. Suspender filtros, busca e agrupamento durante a edição e restaurá-los ao sair. A posição é global para a conta e os favoritos conservam sua posição.
- [ ] Oferecer arrastar e soltar e restaurar a ordem inicial por criação e ID. Sinalizar alterações pendentes e confirmar descarte ao sair. Só persistir ao salvar.
- [ ] Salvar a ordem em uma única operação transacional. Validar a revisão da lista, a conta e o conjunto completo de IDs. Invalidar a revisão ao criar, excluir, arquivar, restaurar ou mover hábitos. Registrar progresso em outra aba preserva a revisão da ordem. Rejeitar IDs duplicados, ausentes ou de terceiros. Após falha de rede, consultar a ordem salva antes de reenviar.
- **Aceite** — mover o último hábito para o início, salvar e conferir em outra sessão. Cancelar preserva a ordem anterior. Uma lista desatualizada exige recarga antes de salvar. Reordenar não gera avisos nem altera o progresso. Criar ou excluir outro hábito em uma segunda aba durante a organização e conferir que nenhuma mudança se perde.

### 9E. Arquivamento e restauração

- [ ] Registrar intervalos de arquivamento em nova migração para representar várias pausas. Usar o dia da API e manter o arquivamento independente de `PENDENTE` e `CONCLUIDO`.
- [ ] Oferecer **Arquivar** no cartão e uma lista **Arquivados** com histórico, restauração e exclusão definitiva com confirmação. Exigir a revisão atual para arquivar e restaurar. Bloquear edições e registros de progresso enquanto o hábito estiver arquivado.
- [ ] Centralizar no serviço de hábitos a classificação dos períodos previstos, dispensados e suspensos. Usar a mesma regra em cartões, histórico, Rotina, estatísticas e sequências. Reutilizar o calendário nas etapas 10 e 11.
- [ ] Retirar o hábito de Hoje e do resumo de ativos imediatamente. Enquanto arquivado, exibir o total aberto apenas no histórico individual e suspender sua contagem na Rotina. Mostrar a sequência até o último período fechado elegível. Recalcular no fechamento ou na restauração.
- [ ] Preservar períodos encerrados e contar cada registro uma única vez. Ao restaurar, inserir no fim da lista com favorito e horário preservados. Se a categoria foi excluída, usar **Sem categoria**.

| Situação | Resultado esperado |
| --- | --- |
| Arquivado no fechamento, sem registro | Dispensar a meta, excluí-la da taxa e ignorá-la na sequência |
| Período inteiro arquivado, sem registro | Aplicar a mesma dispensa, inclusive em pausas consecutivas |
| Arquivado no fechamento, com registro parcial ou zero abaixo da meta | Manter o registro, contar como pendente e interromper a sequência |
| Arquivado no fechamento, com meta atingida | Preservar a conclusão e contabilizá-la na sequência |
| Restauração no mesmo período, inclusive no mesmo dia | Retomar o único total existente e recalcular a sequência pela regra normal |
| Restauração em novo período | Iniciar sem registro. Ao concluir, ignorar os períodos dispensados ao reconstruir a sequência |

- **Aceite** — arquivar uma leitura semanal de 4/10, restaurar na mesma semana e conferir 4/10. Repetir atravessando uma segunda-feira e verificar o registro anterior e o novo período vazio. Cobrir também virada de mês, duas pausas, restauração no mesmo dia e conflito entre abas.

### 9F. Validação conjunta e entrega

- [ ] Preparar os testes junto com cada subetapa. Concentrar a execução da etapa 9 neste fechamento, seguindo [quando executar os testes](#quando-executar-os-testes).
- [ ] Validar migrações em banco vazio e incrementalmente da V6 populada até cada nova versão. Conferir isolamento entre contas, mudanças concorrentes, falhas de gravação, exclusão de categoria, ordenação e restauração nos três tipos de frequência. Excluir uma conta com categorias removidas e hábitos arquivados. Conferir a limpeza completa e a preservação da segunda conta.
- [ ] Ensaiar no Chrome em 320, 390 e 1.280 px o percurso de criar categoria, associar hábitos, pesquisar, favoritar, agrupar por horário, duplicar, reordenar, arquivar, consultar o histórico e restaurar. Conferir teclado, foco e persistência após recarga. Verificar contraste, nomes acessíveis e ausência de rolagem horizontal.
- [ ] Comparar GETs e SELECTs com a [referência da etapa 8](docs/VALIDACOES.md#validação-local-da-etapa-8), usando 1 e 50 hábitos e um cenário adicional de 500 hábitos, várias categorias e itens arquivados. Verificar que filtrar e agrupar localmente dispensa novas requisições. Investigar consultas por cartão e justificar eventuais mudanças nos limites por rota.
- [ ] Repetir os fluxos de regressão das etapas anteriores e os conflitos com duas sessões. Confirmar que categoria, favorito, horário, ordem, arquivamento e restauração não geram avisos isoladamente e que duplicar gera um único aviso de criação.
- [ ] Atualizar contratos, guias e roteiro de apresentação. Registrar resultados e pendências, conferir o push e acompanhar o CI do último commit de código.

## 10. Frequências flexíveis, metas e registros

- [ ] **10A. Histórico de configurações** — Versionar tipo, meta, unidade e agenda por vigência, inclusive sem registro. Preservar os dados históricos disponíveis. Bloquear correções quando a configuração original for desconhecida e informar o motivo.
- [ ] **10B. Frequências e metas** — Permitir selecionar dias da semana e preservar a agenda vigente em cada período. Aplicar as regras de pausa da etapa 9 às metas previstas e sequências.
- [ ] Incluir dias alternados, intervalos de N dias, dias úteis e metas de N dias distintos por semana. Distinguir dias de prática do total acumulado. Definir início e término opcionais.
- [ ] Adicionar limites máximos e hábitos de abstinência. Exigir registro explícito, inclusive zero, e avaliar a conclusão no encerramento. Mostrar a diferença entre dia sem informação e limite respeitado.
- [ ] **10C. Incrementos** — Oferecer incrementos rápidos configuráveis, correção do total e desfazer a última alteração. Garantir que repetir uma requisição some o valor apenas uma vez e que desfazer respeite edições posteriores. Persistir uma chave única por conta e operação na mesma transação do crédito. Repetições idênticas retornam o resultado salvo. Rejeitar o reuso da chave com dados diferentes.
- [ ] **10D. Pausas** — Programar férias e pausas individuais ou coletivas com retorno automático. Aplicar a regra da 9E aos períodos dispensados. A retomada automática deve respeitar um arquivamento manual posterior.
- [ ] **10E. Correções retroativas** — Permitir corrigir registros passados e incluir anotações. Definir limites de edição, usar a configuração válida na data e impedir duplicação do total semanal ou mensal.
- [ ] **10F. Validação** — Verificar migrações, mudanças de agenda, pausas, correções sem configuração conhecida, concorrência e repetição após perda da resposta.
- **Aceite** — uma meta de segunda, quarta e sexta ignora a terça. Corrigir a quarta atualiza histórico, taxa e sequência sem alterar o total de outro período. Dois treinos na segunda contam como um dia em uma meta de três dias por semana. Somar 5 a 12 e desfazer retorna a 12.

## 11. Estatísticas, calendário anual e relatórios

- [ ] **11A. Estatísticas** — Comparar períodos e mostrar evolução semanal e mensal, melhor sequência e desempenho por categoria e dia da semana.
- [ ] Distinguir progresso parcial, conclusão e ausência de meta. Usar o histórico de categorias da 9A e medir o custo das agregações.
- [ ] **11B. Calendário anual** — Criar mapa de atividade com legenda e acesso aos detalhes por dia.
- [ ] **11C. Relatórios** — Gerar resumos semanais e mensais com metas previstas e realizadas, variações e quantidade restante. Exibir o intervalo e a base de cada cálculo. Usar regras determinísticas e indicar quando faltam dados para comparar.
- **Aceite** — os totais de um mesmo intervalo conferem com a Rotina, inclusive após correções retroativas e pausas.

## 12. Pomodoro, cronômetro e sessões de foco

- [ ] **12A. Cronômetro** — Oferecer cronômetro livre, tela cheia e sons ambientes opcionais com controle de volume. Excluir pausas do tempo focado e evitar duas sessões simultâneas na mesma conta.
- [ ] **12B. Pomodoro** — Configurar duração de foco, pausas curtas e longas. Recuperar a sessão ao recarregar ou retomar a aba e manter histórico de tempo focado.
- [ ] **12C. Integração com hábitos** — Vincular sessões a hábitos medidos em tempo. Somar os minutos concluídos ao total existente uma única vez, tratando concorrência, interrupções e virada de período. Usar a operação da 10C com o ID da sessão como chave.
- **Aceite** — uma sessão de 25 minutos sobre 40 já registrados resulta em 65, inclusive após recarga ou repetição da confirmação.

## 13. Lembretes, entrega de eventos e atualizações em tempo real

- [ ] **13A. Outbox** — Resolver primeiro a perda de avisos observada na 8C com **Transactional Outbox**. Salvar o evento na transação do hábito, publicar com confirmação, repetir falhas com o mesmo ID e manter a deduplicação no consumidor.
- [ ] **13B. Calendário e agendamento** — Configurar fuso horário e primeiro dia da semana por conta. Aplicar mudanças a partir de uma data definida nas agendas, estatísticas e notificações, preservando períodos encerrados. Verificar transições sem sobreposição nem lacunas antes de ativar lembretes.
- [ ] Permitir horários recorrentes, avisos de encerramento e resumo semanal. Permitir adiar, silenciar por intervalo e escolher canais. Considerar o calendário da conta, dias previstos, pausas e metas já concluídas.
- [ ] **13C. Notificações do navegador** — Reaproveitar o serviço de notificações e o RabbitMQ. Definir recuperação após indisponibilidade e evitar duplicatas. Oferecer notificações do navegador mediante permissão.
- [ ] **13D. Tempo real** — Atualizar o sino em tempo real com Server-Sent Events (SSE). Recuperar a lista ao reconectar e manter a consulta manual disponível.
- **Aceite** — parar o RabbitMQ, criar um hábito e reiniciar o broker produz um único aviso após a recuperação. Cada ocorrência gera no máximo um aviso por canal. A recusa da permissão do navegador preserva o acesso pelo sino.

## 14. Conquistas, desafios e retrospectiva

- [ ] Definir critérios para primeira conclusão, sequências, semana perfeita, retomada e tempo de foco. Usar os históricos das etapas 10 a 12.
- [ ] Oferecer desafios pessoais com prazo, níveis opcionais e retrospectiva anual baseada nos relatórios da etapa 11.
- [ ] Exibir conquistas discretamente e definir o efeito de correções retroativas sobre conquistas já liberadas.
- **Aceite** — recalcular o mesmo histórico mantém uma única conquista por conta e marco atingido.

## 15. Tema, acessibilidade, PWA e portabilidade

- [ ] **15A. Temas** — Oferecer tema claro, escuro e do sistema, com preferência persistida e contraste acessível.
- [ ] **15B. Acessibilidade** — Revisar teclado, leitores de tela, ampliação de texto e redução de movimento.
- [ ] **15C. PWA** — Permitir instalação como PWA. Definir o que funciona sem conexão e como limpar dados locais ao sair ou trocar de conta.
- [ ] **15D. Importação e exportação** — Exportar hábitos e registros em CSV por intervalo, incluindo categorias, unidades e datas. Preservar acentos e tratar conteúdo interpretável como fórmula em planilhas.
- [ ] Importar CSV com prévia, validação por linha e tratamento de duplicatas. Criar backup estruturado de categorias, hábitos, agendas, pausas e registros, com versão do formato e restauração transacional na conta atual. Excluir credenciais e sessões do arquivo.
- **Aceite** — restaurar o backup em conta vazia e conferir totais e vínculos. Reimportar o mesmo CSV preserva os totais. Conferir os temas no celular e desktop, instalar e reabrir a aplicação e comparar o CSV com o histórico da conta selecionada.

## 16. Conta, sessões e preferências

- [ ] **16A. Segurança da conta** — Permitir alterar a senha com confirmação da atual e recuperar o acesso por contato verificado, com código de uso único e validade limitada. Definir canal para contas cadastradas apenas com telefone.
- [ ] **16B. Sessões** — Listar sessões ativas, identificar a atual e permitir encerrar uma ou todas. Oferecer foto de perfil opcional. Avaliar login com Google e segundo fator após o fluxo básico.
- [ ] **16C. Preferências** — Consolidar na conta as preferências de calendário da 13B, canais de lembretes e tema. Exibir quando as mudanças entram em vigor.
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

- [ ] **20A. Contratos** — Consolidar a documentação OpenAPI das duas APIs iniciada na 9A, incluindo autenticação, revisões, erros e exemplos sintéticos. Verificar os contratos contra as rotas implementadas.
- [ ] **20B. Observabilidade** — Medir latência, erros, tamanho das filas e eventos pendentes da Outbox. Avaliar Prometheus e Grafana em perfil opcional com acesso restrito e métricas sem dados pessoais.
- [ ] **20C. Desempenho** — Preparar cenários de carga com k6 em ambiente isolado. Comparar painel, histórico, gravações concorrentes e entrega de avisos com as medições existentes. Avaliar cache apenas diante de gargalos medidos.
- **Aceite** — publicar instruções reproduzíveis, volume de dados, limites de erro e latência, resultados e gargalos encontrados. Manter a demonstração local independente da infraestrutura de monitoramento.

## Ideias para avaliar após a etapa 20

Grupos privados, desafios entre amigos e rankings dependem de regras de compartilhamento e privacidade. Outras possibilidades são integração com Google Calendar ou iCalendar, sincronização offline, aplicativo nativo, API pública e assistente de produtividade com IA. Avaliar demanda, custo e manutenção antes de abrir novas etapas.

## Verificação e entrega

### Critérios gerais de conclusão

- Cumprir os critérios de aceite, verificar o fluxo principal e tratar falhas, acesso entre contas e concorrência quando aplicáveis.
- Conferir as migrações e os contratos alterados, comparar o custo das rotas afetadas e justificar regressões ou mudanças de limite.
- Atualizar os guias, registrar evidências em [VALIDACOES.md](docs/VALIDACOES.md) e resumir no plano o resultado, os riscos restantes e o próximo passo.

### Quando executar os testes

- **Subetapas intermediárias** — implementar as mudanças, escrever os testes necessários, revisar o diff e registrar as verificações pendentes. Fazer commit com `[skip ci]` e conferir o push. Adiar a execução dos testes, o lint, o build e a criação de contêineres até o fim da etapa principal.
- **Fechamento da etapa principal** — executar as [verificações locais](README.md#executar-as-verificações) sobre as mudanças acumuladas, incluindo lint, build, testes Java, Testcontainers, migrações, fluxos integrados nos dois perfis e ensaio da apresentação. Usar dados sintéticos e ambientes descartáveis. Corrigir falhas, atualizar o plano, fazer o commit final de código sem `[skip ci]`, conferir o push e verificar o GitHub Actions.

Na etapa 9, aplicar o fluxo intermediário de 9A a 9E e fechar o conjunto na 9F. Se o último push contiver apenas documentação, garantir que o último commit de código acione o CI.

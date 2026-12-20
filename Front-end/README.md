# MindFocus na web

A interface usa React 19, TypeScript, React Router e Axios. Para iniciar o sistema completo, siga o [início rápido](../README.md#início-rápido).

## Desenvolvimento com Vite

Com as duas APIs disponíveis e a porta 5173 livre, use Node 22.12+ ou 20.19 na série 20. Execute na pasta `Front-end`.

```sh
npm ci
npm run lint
npm run build
npm run dev
```

Abra [localhost:5173](http://localhost:5173). A ilustração da serra e as [fontes Fraunces e DM Sans](public/font-licenses.txt) são servidas localmente.

O Vite usa a porta 5173 em desenvolvimento e a 4173 em pré-visualização. Se a porta estiver ocupada, ele avisa e encerra. Para escolher outra, use, por exemplo, `npm run dev -- --port 5174` e inclua a origem na [configuração das APIs](../Back-end/README.md#configuração-local).

## Rotas e navegação

| Rota | Tela |
| --- | --- |
| `/` e `/landingPage` | Página inicial com exemplo de leitura sem persistência |
| `/cadastro` e `/login` | [Formulários de acesso](src/pages/Access/Access.tsx) |
| `/dashboard` | Hoje, com metas do período atual e avisos. `/meus-habitos` redireciona para este painel |
| `/rotina` | Calendário de todos os hábitos |
| `/habits/:id/history` | Histórico de um hábito |
| `/profile` | Edição e exclusão do perfil |

As [rotas privadas](src/routes/AppRoutes.tsx) exigem login. No celular, **Hoje** e **Rotina** ficam na barra inferior. Perfil e saída ficam no topo. O formulário de hábito abre com foco no nome. Use Tab para avançar, as setas para mudar o tipo e Esc para cancelar antes de salvar.

## Configuração de ambiente

O cliente [Axios](src/config/api.ts) lê duas variáveis do Vite durante o build. Para alterar os valores abaixo em desenvolvimento, use `Front-end/.env.local` e reinicie o Vite.

```dotenv
VITE_API_BASE_URL=http://localhost:8080
VITE_NOTIFICATION_BASE_URL=http://localhost:8090
```

## Progresso por período

**Hoje** mostra as metas ativas de todos os hábitos. **Filtros** combina tipo, frequência e status sobre a lista carregada e mantém o resumo global. O gráfico mostra os últimos sete dias até a data da API. A contagem semanal inclui as metas encerradas desde segunda-feira e as metas atuais atingidas. A maior sequência conta períodos consecutivos, na frequência de cada hábito.

O painel libera os cartões assim que recebe a lista e o resumo. Se o gráfico falhar, **Tentar novamente** busca apenas os sete dias do gráfico.

Hoje, Rotina e o histórico individual se atualizam à meia-noite no fuso da API ou ao retomar a aba depois desse horário. Se o dia mudar durante a edição de um hábito, o formulário mantém o rascunho e bloqueia o envio. Quando a configuração original permanece igual, use **Revisar para hoje** e confira os campos antes de salvar. Se a configuração mudou, reabra o cartão atualizado. O formulário de criação permanece aberto.

Em **Registrar progresso**, informe o total do dia, da semana ou do mês. Por exemplo, se você já registrou 4 páginas nesta semana e leu mais 3, use **Corrigir progresso** e informe 7. **Desregistrar** remove o total do período em aberto. Para hábitos de sim ou não, use **Concluir** e **Desconcluir** uma vez por período.

O registro diário reinicia à meia-noite, o semanal na segunda-feira e o mensal no dia 1, no fuso da API. O cartão indica até quando vale a meta semanal ou mensal.

A tela exibe o valor salvo e o percentual calculado pela [API](../Back-end/README.md#registro-por-período). Se a gravação falhar, o painel mostra o erro e tenta recarregar os dados salvos. O total digitado permanece editável enquanto a revisão continuar válida.

Os campos ficam bloqueados durante o envio. As chamadas têm limite padrão de 15 segundos. Se a resposta demorar demais, confira se a alteração foi salva antes de repetir. Os rascunhos ficam apenas na tela atual e se perdem ao recarregar a página.

Editar o nome ou a meta na mesma unidade mantém o valor registrado. Metas positivas aceitam casas decimais. Trocar a frequência inicia outra sequência hoje e leva o registro atual para o novo período. Se houver registro, trocar o tipo ou a unidade exige marcar a opção de remoção antes de salvar. Os períodos encerrados permanecem no histórico.

O cartão envia a [revisão do hábito](../Back-end/README.md#revisão-do-hábito) exibido. Se a API rejeitar uma revisão antiga, o painel avisa e busca os dados atuais. Um total digitado na revisão anterior fica apenas para consulta enquanto o hábito continuar quantitativo. Confira o cartão antes de informar o valor novamente.

## Histórico

Em **Ver Histórico**, a taxa mostra a parcela de metas atingidas no intervalo selecionado. A contagem começa na criação do hábito. Em **Rotina**, cada data mostra quantas metas previstas foram atingidas. A taxa divide os dias com todas as metas atingidas pelo número de dias com metas. **Dias com progresso** inclui dias com algum hábito de sim ou não concluído ou com um valor positivo em uma meta quantitativa, mesmo abaixo da meta. Registrar zero mantém o dia sem progresso se nenhuma outra meta avançou.

A rotina abre nos últimos 31 dias. O intervalo padrão acompanha a mudança de dia. Se você ajustar uma das datas em qualquer histórico, as duas permanecem fixas e o limite de datas disponíveis acompanha o dia da API.

Uma meta semanal aparece no domingo e uma mensal no último dia do mês. Enquanto estiverem em andamento, as duas aparecem só na data de hoje. Dias sem meta ficam fora das taxas. Um traço indica que o intervalo inteiro ficou sem meta. Excluir um hábito remove seus registros da rotina.

Os filtros aceitam até 3.660 dias por consulta, sem datas futuras. Ao trocar as datas rapidamente, vale a última seleção. A tela usa as datas de calendário da API mesmo quando o navegador está em outro fuso. Cada mês do período tem seu próprio calendário.

## Notificações internas

Abra o sino no dashboard para consultar os avisos de criação, edição e exclusão de hábitos. O número indica quantos estão pendentes de leitura. Selecione **Marcar como lida** para atualizar a contagem e manter o aviso na lista. Use **Esc** para fechar.

A API informa o instante de criação do aviso em UTC. O sino exibe a data e a hora no fuso do navegador. A data de referência dos hábitos continua sendo a do serviço de hábitos.

A entrega é assíncrona. O dashboard consulta o contador ao abrir e após essas três operações. Abrir o sino atualiza a lista e a contagem. Se o serviço de notificações parar, os eventos já enfileirados aguardam sua volta. Se o RabbitMQ não receber um evento, a alteração do hábito pode ficar sem aviso. Concluir uma meta não gera aviso. Não há lembretes agendados ou envio por e-mail.

## Autenticação

O login usa e-mail ou telefone. A sessão mantém o JWT em `localStorage`. As rotas privadas compartilham o perfil obtido na entrada e atualizam o nome após salvar. O formulário aceita um ou ambos os contatos. A troca de senha fica fora desse fluxo.

O cliente guarda o `ETag` recebido da API e envia a revisão em `If-Match` ao salvar. Se outra aba gravar primeiro, o formulário preserva o rascunho. Use **Recarregar perfil** para buscar os dados atuais. Os campos editados localmente mantêm seus valores. Confira o formulário antes de salvar de novo, sobretudo se as duas abas alteraram o mesmo campo.

Ao receber 401 da API de hábitos em uma chamada autenticada da sessão atual, o cliente volta ao login. Se a consulta inicial falhar por indisponibilidade ou interrupção da rede, use **Tentar novamente**. As notificações podem ficar indisponíveis sem bloquear hábitos.

**Sair** encerra o login atual nas duas APIs quando o servidor confirma a operação. As abas que compartilham o mesmo `localStorage` saem juntas. Outros logins da mesma conta continuam válidos. Sem conexão, a saída local ainda remove o token, mas a sessão pode permanecer válida no servidor até expirar. A exclusão confirmada da conta encerra todas as sessões. Veja os [contratos e dados removidos](../Back-end/README.md#perfil) e os [testes no navegador](../README.md#executar-as-verificações).

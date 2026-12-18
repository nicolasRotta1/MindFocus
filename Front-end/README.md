# MindFocus — Front-end (React + TS + Vite)

Interface web do sistema MindFocus, permitindo que o usuário:

✔ faça login e registro
✔ crie e gerencie hábitos
✔ conclua hábitos diariamente
✔ visualize estatísticas
✔ acompanhe histórico de hábitos
✔ utilize um dashboard de produtividade

---

#  Tecnologias Utilizadas

* React
* Vite
* React Router
* Axios
* Context API / Hooks
* localStorage para persistência de token

---

# Instalação e execução local

```bash
cd Front-end
npm ci
npm run dev
```

Aplicação rodará em:

```
http://localhost:5173
```

---

# Configuração de ambiente

O cliente [Axios](src/config/api.ts) lê duas variáveis do Vite durante o build. Para alterar os valores abaixo em desenvolvimento, use `Front-end/.env.local` e reinicie o Vite.

```dotenv
VITE_API_BASE_URL=http://localhost:8080
VITE_NOTIFICATION_BASE_URL=http://localhost:8090
```

# Progresso de hoje

No cartão quantitativo, use **Registrar Progresso** e informe o total de hoje. **Corrigir progresso** substitui o total, inclusive depois de atingir a meta. **Desregistrar** remove o registro do dia. Em hábitos de sim ou não, use **Concluir** e **Desconcluir**.

A tela exibe o valor salvo e o percentual calculado pela [API](../Back-end/README.md#registro-diário). Se a gravação falhar, o dashboard mostra o erro e tenta recarregar os dados salvos.

# Histórico

Em **Ver Histórico**, consulte o valor e a meta de cada dia. A seleção inicial termina em `dataConsulta` e a tela exibe apenas dias a partir da criação do hábito. Em **Rotina**, consulte o percentual diário de hábitos concluídos. A rotina abre nos últimos 31 dias, com o período informado pela API.

Os filtros aceitam até 3.660 dias por consulta. Ao trocar as datas rapidamente, vale a última seleção. A tela usa as datas de calendário da API mesmo quando o navegador está em outro fuso. Cada mês do período tem seu próprio calendário.

# Notificações internas

Abra o sino no dashboard para consultar os avisos de criação, edição e exclusão de hábitos. O número indica quantos estão pendentes de leitura. Selecione **Marcar como lida** para atualizar a contagem e manter o aviso na lista. Use **Esc** para fechar.

A entrega é assíncrona. O dashboard consulta o contador ao abrir e após essas três operações. Abrir o sino atualiza a lista e a contagem. A conclusão diária não gera aviso. Não há lembretes agendados ou envio por e-mail.

# Autenticação

O login usa e-mail ou telefone. A sessão mantém o JWT em `localStorage`. As rotas privadas compartilham o perfil obtido na entrada e atualizam o nome após salvar. O formulário aceita um ou ambos os contatos. A troca de senha fica fora desse fluxo.

O cliente guarda o `ETag` recebido da API e envia a revisão em `If-Match` ao salvar. Se outra aba gravar primeiro, o formulário preserva o rascunho. Use **Recarregar perfil** para buscar os dados atuais. Os campos editados localmente mantêm seus valores. Confira o formulário antes de salvar de novo, sobretudo se as duas abas alteraram o mesmo campo.

Ao receber 401 da API de hábitos em uma chamada autenticada da sessão atual, o cliente volta ao login. Se a consulta inicial falhar por indisponibilidade ou interrupção da rede, use **Tentar novamente**. As notificações podem ficar indisponíveis sem bloquear hábitos.

**Sair** remove o token local mesmo sem conexão. Nesse caso, a API pode não receber a revogação. A exclusão da conta só encerra a sessão após confirmação da API. Veja os [contratos e dados removidos](../Back-end/README.md#perfil) e os [testes no navegador](../README.md#executar-as-verificações).

# Estrutura de Pastas

```
Front-end/
└── src/
    ├── assets/               # imagens e ativos estáticos
    │   └── react.svg
    ├── components/           # componentes reutilizáveis (cards, layout, forms, etc.)
    │   ├── Benefits/
    │   ├── HabitCard/
    │   ├── Header/
    │   ├── ProgressSection/
    │   ├── SideBar/
    │   ├── StatCard/
    │   └── cadastro.tsx
    ├── config/               # configuração central da API / axios
    │   └── api.ts
    ├── pages/                # páginas/rotas (cada pasta = uma tela)
    │   ├── Cadastro/
    │   │   └── cadastro.tsx
    │   ├── Dashboard/
    │   │   └── dashboard.tsx
    │   ├── LandingPage/
    │   │   └── landingPage.tsx
    │   └── Login/
    │       └── Login.tsx
    ├── routes/               # definição de rotas do app
    │   └── AppRoutes.tsx
    ├── Services/             # chamadas à API (Axios)
    │   ├── Auth.ts
    │   └── HabitsService.ts
    ├── App.tsx
    ├── main.tsx
    ├── Types.tsx
    ├── App.css
    └── index.css
```
---

#  Rotas do Front-end

| Rota           | Descrição          | Requer login |
| -------------- | ------------------ | ------------ |
| `/`            | landing            | ❌           |
| `/login`       | login              | ❌           |
| `/cadastro`    | registrar          | ❌           |
| `/profile`     | edição e exclusão  | ✔            |
| `/dashboard`   | visualização geral | ✔            |
| `/rotina` | rotina por período | ✔ |
| `/habits/:id/history` | histórico individual | ✔ |

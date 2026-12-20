# Ambiente local

Siga o [início rápido](../README.md#início-rápido) na raiz. O [Compose](docker-compose.yml) publica os serviços apenas em loopback. O projeto `mindfocus-local` possui volumes próprios. O nome anterior `infra` pode continuar aparecendo no Docker Desktop.

## Configuração

- `node infra/init-env.mjs` cria `infra/.env` com quatro valores aleatórios a partir de [.env.example](.env.example). O script preserva arquivos existentes. Se trocar de máquina, gere uma configuração para o banco novo.
- `MYSQL_ROOT_PASSWORD` é exclusivo do MySQL. As APIs usam o usuário de aplicação `mindfocus_user` com `MYSQL_PASSWORD` e o usuário `mindfocus` com `RABBITMQ_DEFAULT_PASS` no RabbitMQ. As duas APIs recebem o mesmo `JWT_SECRET`.
- As duas APIs aceitam o frontend local em HTTP nas portas 5173 e 4173 de `localhost` e `127.0.0.1`. Se usar outra origem, defina `MINDFOCUS_CORS_ORIGINS` em `infra/.env` com a lista completa, por exemplo `http://localhost:5173,http://localhost:5174`. Recrie os serviços com o comando de inicialização para aplicar a mudança.
- O broker escuta na porta 5672 dentro da rede. Para evitar conflito com uma instalação local, a porta publicada padrão é 5673. Use `AMQP_PORT` para alterá-la. O painel fica em [localhost:15672](http://localhost:15672).
- Guarde o arquivo local enquanto reutilizar os volumes. Alterar as senhas do arquivo não redefine usuários já criados. Para uma nova demonstração descartável, consulte [como recriar a base](../README.md#recriar-a-demonstração-do-zero).
- Valide com `docker compose -f infra/docker-compose.yml config --quiet`. Sem `--quiet`, o Compose imprime os valores expandidos. Mantenha também tokens, cabeçalhos de autenticação e arquivos de ambiente fora de capturas e relatórios.

## Verificações isoladas

O [Compose de testes](compose.test.yml) usa um nome aleatório e credenciais efêmeras a cada execução. Os testes não precisam do arquivo do ambiente de desenvolvimento. Com Node 22.12+, Chrome e Docker, execute na pasta `infra`, um comando por vez.

```sh
npm ci
npm run test:demo
npm test
npm test -- --local
npm run test:migrations
```

O ensaio cobre 1.280 e 390 px. No desktop, uma gravação fica sem resposta para verificar a recuperação após 15 segundos. No celular, o ensaio interrompe o pedido de logout e confere a diferença entre a remoção do token local e a revogação nas APIs.

No fim do perfil `--local`, a suíte para o RabbitMQ do ambiente descartável e confere se a API continua salvando hábitos. O perfil `docker` mede a quantidade de requisições e consultas ao banco.

Os testes reservam as portas 18080 e 18090. Se necessário, defina `TEST_HABITO_PORT` e `TEST_NOTIFICATION_PORT` no terminal antes de iniciar. As demais portas são aleatórias. Apenas no Compose de testes as APIs aceitam origens HTTP em qualquer porta de `127.0.0.1`, para que o navegador alcance o frontend temporário. Veja o [roteiro da demonstração](../README.md#roteiro-de-apresentação) e a [cobertura dos fluxos](../README.md#fluxos-completos-e-medições-com-docker).

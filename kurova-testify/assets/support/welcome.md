---
id: welcome
title: Receber membros novos
topic: setup
keywords: boas-vindas, receber, saudação, mensagem de entrada, membro novo, mensagem de boas-vindas, canal de boas-vindas, entrou
questions: Como configuro uma mensagem de boas-vindas? | Como recebo os membros novos? | Como escolho o canal de boas-vindas?
commands: welcome
related: welcome-styles, goodbye, auto-role, welcome-not-sending
---
A {bot} pode receber todo mundo que entra, em um canal que você escolher.

### No Discord
1. Rode `/boas-vindas configurar` para abrir o painel de boas-vindas.
2. Escolha o canal, edite a mensagem e escolha um estilo.
3. Rode `/boas-vindas testar` para receber a saudação que um membro novo receberia.

### No painel web
Abra seu servidor e depois **Boas-vindas**, em Comunidade. A prévia atualiza enquanto você digita.

### Marcadores
- `{user}` menciona o membro novo.
- `{username}` é o nome dele sem menção.
- `{server}` é o nome do servidor.
- `{count}` é a nova contagem de membros.

A mensagem pode ter até {fact:welcome.maxMessage} caracteres.

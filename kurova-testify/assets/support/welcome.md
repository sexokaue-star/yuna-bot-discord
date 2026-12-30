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

### No painel
Abra com `/painel`, depois **Boas-vindas**, em Comunidade. Escolha o canal, edite a mensagem e escolha um estilo. A prévia atualiza enquanto você digita, e o teste te envia a saudação que um membro novo receberia.

### Marcadores
- `{user}` menciona o membro novo.
- `{username}` é o nome dele sem menção.
- `{server}` é o nome do servidor.
- `{count}` é a nova contagem de membros.

A mensagem pode ter até {fact:welcome.maxMessage} caracteres.

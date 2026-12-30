---
id: goodbye
title: Se despedir quando um membro sai
topic: setup
keywords: despedida, mensagem de saída, adeus, membro saiu, saindo, sai, tchau, partida
questions: Como configuro uma mensagem de despedida? | O bot pode avisar quando alguém sai? | Como desligo as mensagens de saída?
commands: welcome
related: welcome
---
A {bot} pode postar uma mensagem quando alguém sai, num canal que você escolhe.

### No Discord
Rode `/boas-vindas despedida` para abrir o painel de despedida. Escolha o canal, edite a mensagem, escolha texto simples ou embed e ligue. **Pré-visualizar** mostra a despedida como ela apareceria para você.

### No painel
Abra seu servidor e depois **Boas-vindas**, dentro de Comunidade. O cartão de despedida fica embaixo da saudação.

### Marcadores
Os mesmos da saudação: `{user}`, `{username}`, `{server}` e `{count}`, que é quantos membros restaram. Ninguém é mencionado, porque o membro já saiu. Uma menção a alguém que saiu pode aparecer como usuário desconhecido, então `{username}` costuma ficar melhor.

A mensagem pode ter até {fact:welcome.maxMessage} caracteres.

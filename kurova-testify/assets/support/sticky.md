---
id: sticky
title: Mensagens fixas
topic: setup
keywords: fixa, mensagem fixa, mensagem grudada, manter mensagem no fim, fixar no fim, repostar, sticky
questions: Como mantenho uma mensagem no fim de um canal? | Como funcionam as mensagens fixas?
commands: sticky-message
related: announcements
---
Uma mensagem fixa fica no fim de um canal: depois de um número definido de mensagens novas, a {bot} posta ela de novo embaixo.

### No Discord
- `/mensagem-fixa configurar` recebe o canal, a mensagem e o **limite**: quantas mensagens passam antes de ela repostar, de {fact:sticky.minCap} a {fact:sticky.maxCap}.
- `/mensagem-fixa verificar` lista as que estão ativas.
- `/mensagem-fixa desativar` remove uma.

### No painel
Abra seu servidor e depois **Mensagem fixa**, em Mensagens.

Pode ter uma por canal, e até {fact:sticky.maxPerServer} em um servidor.

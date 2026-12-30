---
id: tickets-for-staff
title: Cuidar dos tickets como equipe
topic: setup
keywords: assumir ticket, fechar ticket, bloquear ticket, adicionar membro ao ticket, transcrição, botões do ticket, cargo da equipe, atender tickets
questions: Como fecho um ticket? | Como assumo um ticket? | Como adiciono alguém a um ticket?
commands: ticket
related: tickets
---
Todo canal de ticket começa com uma mensagem com os controles.

- **Assumir** marca o ticket como seu, para o resto da equipe saber que está sendo atendido.
- **Bloquear** impede o membro de escrever, e **Desbloquear** deixa ele escrever de novo.
- **Membros** adiciona ou remove outro membro do ticket.
- **Fechar** posta uma transcrição no canal de transcrições e apaga o ticket depois de {fact:ticket.closeDelay}.

Só o cargo da equipe pode assumir, bloquear ou adicionar membros. O membro que abriu o ticket também pode fechar.

> **Dica:** Um membro pode ter um ticket aberto por vez, então pedem para ele fechar o atual antes de abrir outro.

### No painel
Abra seu servidor e depois **Tickets**, em Moderação. Todo ticket aberto é listado, do mais antigo para o mais novo, com quem abriu e quem assumiu. **Fechar** arquiva a transcrição e apaga o canal, igual ao botão, e pede o cargo da equipe.

Os tickets fechados ficam listados embaixo, do mais novo para o mais antigo, por {fact:ticket.transcriptKeep}. Cada um abre a transcrição dele, lida da postagem no canal de transcrições, então você só vê os que estão em um canal que você consegue ver. **Excluir transcrição** apaga essa postagem no Discord também, e pede Gerenciar Mensagens naquele canal.

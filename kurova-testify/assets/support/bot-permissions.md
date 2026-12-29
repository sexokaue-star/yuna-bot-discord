---
id: bot-permissions
title: As permissões que a {bot} pede
topic: getting-started
keywords: permissões do bot, permissões do convite, por que permissões, administrador, qual acesso, gerenciar cargos, conectar, falar
questions: De quais permissões o bot precisa? | Por que o bot pede essas permissões? | O bot precisa de administrador?
related: role-order, missing-permissions, add-the-bot
---
O convite pede uma lista fixa, em vez de Administrador:

{fact:invite.permissions}.

### Por que essas
- **Gerenciar Cargos** para recompensas de nível, cargos ao entrar, verificação e o `/cargo`.
- **Gerenciar Canais** para tickets, canais de contagem de membros, o `/trancar` e o `/modo-lento`.
- **Gerenciar Mensagens** para o `/limpar`, o filtro de links e as mensagens fixadas.
- **Expulsar Membros**, **Banir Membros** e **Moderar Membros** para os comandos de moderação.
- **Ver Registro de Auditoria** para o registro de auditoria poder dizer quem fez uma mudança.

### Bom saber
- A música precisa de **Conectar** e **Falar** no canal de voz. A maioria dos servidores dá isso para todo mundo, mas confira o canal se o bot não conseguir entrar.
- O `/imitar` precisa de **Gerenciar Webhooks** e o `/adicionar` precisa de **Gerenciar Expressões**, que o convite não inclui. Dê essas permissões ao cargo do bot se você quiser esses comandos.
- As permissões específicas de um canal ainda podem tirar qualquer uma dessas naquele canal só.

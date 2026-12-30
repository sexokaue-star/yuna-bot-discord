---
id: reminders
title: Criando um lembrete
topic: community
keywords: lembrar, lembrete, lembretes, me lembre, timer, alarme, depois, cancelar lembrete, lembrete por dm, me marcar
questions: Como crio um lembrete? | Ela pode me lembrar de fazer algo depois? | Como cancelo um lembrete? | Um lembrete pode vir por DM? | Posso mudar um lembrete?
commands: remind
related: how-commands-work
---
O `/lembrar me` recebe quando e o quê, como `/lembrar me em:2h sobre:ver o forno`. Só você vê a resposta e, quando a hora chega, a {bot} marca você no canal em que você criou o lembrete.

- **Por DM:** aperte **Enviar por DM** na resposta. Um lembrete criado em uma DM sempre chega por DM.
- **Cancelar um:** aperte **Cancelar** na resposta ou use `/lembrar listar`, que mostra todos os seus lembretes com um Cancelar ao lado de cada um.
- **Com o prefixo:** `{prefix}lembrar me 2h ver o forno` faz o mesmo.
- **No painel:** a aba Lembretes da [sua conta](/account) lista todos os que você tem, em todos os servidores, e muda o texto, o horário ou como eles chegam.

Um lembrete pode ser de {fact:reminder.min} a {fact:reminder.max} no futuro, e você pode ter {fact:reminder.maxActive} de uma vez. Eles ficam guardados no banco de dados, então uma reinicialização não perde nenhum.

> **Dica:** Se você tiver saído do servidor, ou a {bot} não puder mais postar naquele canal, o lembrete vem por DM. Se as suas DMs também estiverem fechadas, ele não consegue chegar até você e é descartado.

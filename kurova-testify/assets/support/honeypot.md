---
id: honeypot
title: O canal armadilha, uma armadilha paro bots de spam
topic: moderation
keywords: canal armadilha, armadilha, canal isca, bot de spam, bots de spam, golpe, conta hackeada, conta comprometida, nitro grátis, removido por postar, honeypot
questions: Como pego bots de spam? | O que é um canal armadilha? | Por que fui removido por postar num canal? | Como impeço contas hackeadas de fazer spam?
commands: honeypot
related: raid-protection, bans, moderation-cases, audit-log
---
Um canal armadilha é um canal onde ninguém deve postar. Bots de spam e contas hackeadas postam em todos os canais que conseguem ver, então quem posta lá é removido na hora e tem as mensagens recentes apagadas no servidor inteiro.

### O que acontece com quem cai nela
1. A {bot} manda uma mensagem para a pessoa explicando o motivo, com um convite de volta que funciona uma vez e dura {fact:honeypot.inviteLasts}.
2. Ela é banida, o que apaga as mensagens recentes dela, e desbanida logo em seguida.
3. Isso fica registrado como um softban que você pode consultar com `/caso`. Se o registro de auditoria tiver **Captura na armadilha** ligado, ele posta tudo lá uma vez só, em vez do banimento, do desbanimento e de cada exclusão.

Bots, webhooks, o dono do servidor e a equipe com a permissão que você escolher ficam de fora.

### Configurar
Crie um canal novo que todo mundo consiga ver e onde todo mundo consiga postar. Depois rode `/armadilha`, que pede Gerenciar Servidor e Banir Membros, ou abra seu servidor no painel e escolha **Canal armadilha**, dentro de Moderação. Escolha o canal, ligue, e a {bot} posta um aviso lá.

Um canal que seus membros já usam é recusado, porque todo mundo que conversa lá seria removido. Se outro recurso, como a contagem, for apontado para a armadilha depois, ninguém é removido até um dos dois ser movido, e o `/armadilha` avisa isso. A {bot} precisa de **Banir Membros**, de **Criar Convite** para mandar um caminho de volta e de um cargo acima dos membros que ela deve remover.

### Se você foi removido
Use o convite que a {bot} mandou para você. Se você não postou naquele canal, provavelmente outra pessoa está usando sua conta: troque sua senha do Discord, depois abra **Configurações do usuário → Aplicativos autorizados** e remova tudo o que você não conhecer. Se suas mensagens estiverem fechadas para membros do servidor, peça um convite novo a alguém do servidor.

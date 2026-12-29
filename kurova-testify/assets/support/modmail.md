---
id: modmail
title: Correio da moderação
topic: moderation
keywords: correio da moderação, modmail, falar com a equipe, mensagem para a equipe, mensagem para os mods, denunciar em privado, mensagem privada para a equipe, caixa de entrada da equipe, dm para o bot
questions: Como falo com a equipe em privado? | Como configuro o correio da moderação? | Como os membros falam com os mods? | Como respondo ao correio da moderação?
commands: modmail
related: moderation, tickets-for-staff
---
O correio da moderação permite que um membro escreva em privado para a sua equipe. Cada conversa ganha um tópico próprio em um canal que só a equipe vê, e tudo é retransmitido pelas mensagens diretas da {bot}.

### Configurando
Use `/correio-moderacao configuracoes`, escolha o canal e ative. Você precisa de **Gerenciar Servidor**. Escolha um cargo para marcar quando uma conversa abrir e se as respostas serão assinadas com o nome de cada membro da equipe ou como a equipe do servidor. No painel, é **Correio da moderação**, em Moderação.

### Escrevendo para a equipe
Os membros usam `/correio-moderacao abrir` no servidor ou enviam uma mensagem direta para a {bot} e escolhem o servidor. A primeira mensagem deles abre o tópico, e tudo que enviarem para a {bot} depois disso vai para o mesmo tópico até ele fechar. Um membro pode ter uma conversa aberta por vez.

### Respondendo
Tudo que a equipe escreve no tópico vai para o membro, exceto uma mensagem começando com `//`, que fica no tópico como anotação. Um ✅ significa que foi entregue.

### Fechando
**Fechar** na primeira postagem do tópico, ou `/correio-moderacao fechar` dentro do tópico, encerra a conversa e tranca o tópico. Os dois exigem **Gerenciar Mensagens**. O membro também pode fechar, pela mensagem que a {bot} enviou para ele.

> **Dica:** Nada do que é retransmitido marca ninguém, seja lá o que disser.

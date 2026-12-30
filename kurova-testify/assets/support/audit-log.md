---
id: audit-log
title: Registrar os eventos do servidor
topic: setup
keywords: registro de auditoria, logs, canal de logs, registrar eventos, mensagem apagada, mensagens editadas, entradas, saídas, banimentos, acompanhar mudanças, canais de log separados, quem apagou, quem baniu
questions: Como configuro os registros? | Como registro mensagens apagadas? | Como vejo quem mudou alguma coisa? | Como envio registros diferentes para canais diferentes? | Por que o registro não diz quem fez?
commands: audit-logging
related: moderation, honeypot
---
O registro de auditoria posta os eventos do servidor em um canal que você escolhe, para a moderação ver o que aconteceu e quem fez.

### O que ele pode registrar
Mensagens apagadas e editadas; canais, cargos e tópicos criados, alterados ou apagados; membros entrando, saindo e mudando; banimentos e desbanimentos; mudanças em emojis, convites e no servidor; atividade em canais de voz; e capturas da armadilha (honeypot).

### Como configurar
- **No Discord:** rode `/registro-auditoria` e escolha um canal. Tudo passa a ser registrado a partir daí, e cada mudança que você fizer no painel salva na hora.
- **No painel:** abra o seu servidor e depois **Registro de auditoria**, em Moderação. Ligue **Registrar os eventos do servidor**, escolha o canal principal, marque os eventos que você quer, ou um grupo inteiro de uma vez, e clique em **Salvar alterações**.

### Registros diferentes em canais diferentes
Todo registro vai para o canal principal até você dizer o contrário. Dê a um grupo, como Mensagens ou Membros, um canal próprio, ou a um evento só, como Membro entrou. No Discord, clique em **Alterar** ao lado de um grupo; no painel, use o seletor ao lado dele.

Clique em **Enviar um teste** para postar um exemplo em cada canal que o registro usa e ver quais foram alcançados. Se um canal for apagado, ou o bot não puder mais postar nele, os registros dele se perdem até você escolher outro: eles nunca são movidos para o canal principal, que mais gente pode conseguir ler.

### Quem fez
As postagens nomeiam a pessoa que fez a mudança, e o motivo dela, quando o bot tem a permissão **Ver Registro de Auditoria**. O Discord não diz quem apagou uma mensagem quando a própria pessoa apaga, então essas postagens nomeiam só quem escreveu.

### Os botões abaixo de uma postagem
Uma postagem sobre um membro tem botões para os detalhes dele, os casos, um aviso, um castigo (timeout) ou tirar um banimento. Eles só funcionam para quem tem a permissão que o próprio comando pede, e só essa pessoa vê a resposta.

> **Dica:** Escolha um canal que só a moderação possa ler, porque o registro cita mensagens e nomeia quem fez o quê.

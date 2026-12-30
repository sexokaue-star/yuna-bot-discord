---
id: bans
title: Banimentos, desbanimentos e banimentos temporários
topic: moderation
keywords: banir, banir um membro, desbanir, banimento temporário, expulsar, expulsar um membro, remover membro, duração do banimento, quanto tempo, horas, dias, semana
questions: Como bano alguém? | Como expulso alguém? | Como desbano alguém? | Como bano alguém temporariamente? | O que é um banimento temporário?
commands: kick, bans, softban
related: moderation, dashboard-members
---
Todos precisam de **Banir Membros**, menos expulsar, que precisa de **Expulsar Membros**.

- `/expulsar` remove um membro, que pode voltar com um convite.
- `/banimentos banir` mantém a pessoa fora de vez. Também pode apagar até 7 dias de mensagens dela.
- `/banimentos desbanir` deixa a pessoa voltar. Usa o ID de usuário dela.

### Banimentos temporários
Um banimento temporário é um banimento que se desfaz sozinho. O `/banimento-temporario adicionar` aceita uma duração como `12h` ou `7d`, e o banimento termina sozinho quando o tempo acaba.
- `/banimento-temporario listar` mostra os ativos.
- `/banimento-temporario remover` tira um antes da hora. O botão **Tirar agora**, na página do membro no painel, faz o mesmo.

### No painel
Abra o seu servidor e depois **Banimentos**, em Moderação. Ele lista todo mundo que está banido, com o motivo que o Discord guarda e quando um banimento temporário acaba, e **Desbanir** ao lado de cada um. Busque por nome, ID ou motivo. Precisa de **Banir Membros**, e cada desbanimento vira um caso numerado.

---
id: moderation
title: Moderando membros
topic: moderation
keywords: moderação, moderar, punir, disciplina, comandos de moderação, ferramentas de moderador, quem quebra as regras
questions: Quais comandos de moderação existem? | Como modero meu servidor?
commands: warn, silence, kick, bans, softban, case, clear, channel, slowmode
related: warnings, timeouts, bans, moderation-cases, raid-protection, honeypot, audit-log
---
Cada comando de moderação da {bot} exige a permissão correspondente do Discord, e ela também precisa tê-la.

### Lidando com um membro
- **Advertências** mantêm um registro: `/advertir`.
- **Timeouts** impedem alguém de falar por um tempo: `/silencio silenciar` e `/silencio dessilenciar`.
- **Expulsões** removem alguém que pode voltar: `/expulsar`.
- **Banimentos** mantêm alguém fora: `/banimentos banir`, `/banimentos desbanir` e `/banimento-temporario` para um banimento que se desfaz sozinho.

Cada um desses é um caso numerado que você pode consultar depois com `/caso`, o `/protecao-raid` segura contas recém-criadas antes que causem problemas, e o `/armadilha` configura um canal armadilha que pego bots de spam.

### Mantendo os canais organizados
- `/limpar` apaga mensagens recentes em massa.
- `/canal trancar` e `/canal destrancar` fecham e reabrem um canal.
- `/modo-lento` limita a frequência com que as pessoas podem postar.

### No painel
Abra seu servidor, depois **Membros** e então um membro. As advertências dele e qualquer banimento temporário estão na página dele, e você pode gerenciar os dois por lá.

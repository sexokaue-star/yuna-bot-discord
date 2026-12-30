---
id: birthdays
title: Aniversários
topic: community
keywords: aniversário, aniversários, bolo, parabéns, comemorar, data de nascimento, idade
questions: Como defino meu aniversário? | O bot consegue dar parabéns para as pessoas? | Como ligo as postagens de aniversário? | O bot sabe quantos anos eu tenho?
commands: birthday
related: welcome, privacy
---
Os membros compartilham o próprio aniversário com um servidor, e a {bot} posta uma mensagem lá no dia.

### Compartilhar o seu
Rode `/aniversario definir` com o dia e o mês. Só esses dois são guardados, nunca o ano, então ninguém descobre a sua idade. Ele é compartilhado com aquele servidor só, então defina de novo em cada servidor que você quiser avisar. O `/aniversario remover` retira, e sair do servidor faz ela esquecer.

### Ligar as postagens
Rode `/aniversario configuracoes` para abrir o painel, que precisa de Gerenciar Servidor. Escolha o canal, edite a mensagem e ligue. A mensagem pode usar `{user}`, que menciona a pessoa, `{username}` e `{server}`, e pode ter até {fact:birthday.maxMessage} caracteres. Só o membro é mencionado.

### No painel
Abra o seu servidor e depois **Aniversários**, em Comunidade. Ele também lista de quem é o próximo aniversário.

> Os aniversários são postados uma vez por dia, pela data em UTC. Um aniversário em 29 de fevereiro é postado no dia 28 nos outros anos.

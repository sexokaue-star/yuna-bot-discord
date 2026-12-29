---
id: afk
title: Ficar ausente com /ausente
topic: community
keywords: afk, ausente, ausência, recado de ausência, mensagem de ausência, já volto, ocupado, volto depois
questions: Como defino uma mensagem de ausência? | Como aviso que estou ausente? | Como desligo o ausente? | Por que meu recado de ausência sumiu?
commands: afk
related: reminders
---
O `/ausente` deixa um recado, como `/ausente observacao:volto depois do almoço`. Quem mencionar você, ou responder a você, nesse servidor é avisado de que você está ausente, com o seu recado e há quanto tempo você saiu.

- **Ao voltar:** o recado sai na próxima vez que você enviar uma mensagem nesse servidor, e a {bot} dá as boas-vindas de volta.
- **Um servidor por vez:** um recado em um servidor não aparece em outro.
- **Sem barulho:** o aviso não menciona ninguém, e cada canal é avisado sobre você no máximo uma vez a cada {fact:afk.noticeEvery}.
- **Curto:** o recado pode ter até {fact:afk.maxNote} caracteres. Um recado que você nunca voltar para limpar é apagado depois de {fact:afk.keep}.

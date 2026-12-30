---
id: missing-permissions
title: “Você precisa” ou “eu preciso” destas permissões
topic: troubleshooting
keywords: você precisa destas permissões, eu preciso destas permissões, erro de permissão, permissão faltando, não permitido, proibido, missingpermission
questions: Por que diz que eu preciso de permissões? | Por que o bot diz que precisa de permissões?
related: role-order, permissions, bot-permissions
---
Um comando confere as permissões antes de rodar, e a resposta diz de quem elas estão faltando.

### “Você precisa destas permissões”
Você não tem o que o comando exige, como **Banir Membros** para o `/banimentos banir`. Peça a um administrador um cargo que tenha essa permissão.

### “Eu preciso destas permissões”
Está faltando para ela o que ela precisa. Dê essa permissão ao cargo dela em **Configurações do Servidor → Cargos** e confira as permissões específicas do canal, que podem tirá-la em um canal só.

> **Dica:** Para cargos, o cargo dela também precisa estar acima do cargo que ela está alterando.

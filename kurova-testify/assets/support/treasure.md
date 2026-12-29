---
id: treasure
title: Drops aleatórios de dinheiro
topic: setup
keywords: tesouro, drops, drop de dinheiro, dinheiro aleatório, recompensas no chat, loot, drops de tesouro
questions: Como funcionam os drops de tesouro? | Como dou dinheiro aleatório aos membros por conversarem?
commands: treasure
related: economy
---
O tesouro distribui dinheiro aleatoriamente enquanto o pessoal conversa. De vez em quando, quem enviar a mensagem em que ele cair encontra o tesouro, e ele vai direto para a carteira da pessoa.

### O que você controla
- Quantas mensagens passam entre os drops: por padrão, um número aleatório de {fact:treasure.minMessages} a {fact:treasure.maxMessages}.
- Quanto vale um drop: por padrão, de {fact:treasure.minAmount} a {fact:treasure.maxAmount}.
- O menor tempo entre dois drops: por padrão, {fact:treasure.cooldown}.

### Configurando
- **No Discord:** `/tesouro configurar` liga e define os intervalos, e `/tesouro status` mostra eles.
- **No painel:** abra seu servidor e depois **Tesouro**, em Economia.

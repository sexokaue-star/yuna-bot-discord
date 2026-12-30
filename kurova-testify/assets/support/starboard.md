---
id: starboard
title: Configurar os destaques
topic: community
keywords: destaques, starboard, estrelas, estrela, canal de destaques, melhores mensagens, hall da fama, repostar, reação de estrela
questions: Como configuro os destaques? | Como reposto mensagens que recebem muitas estrelas? | Por que uma mensagem com estrelas não foi para os destaques? | De quantas estrelas uma mensagem precisa?
commands: starboard
related: ideas
---
Os destaques repostam as mensagens que seus membros mais gostam. Reaja a uma mensagem com ⭐ e, quando ela tiver estrelas suficientes, a {bot} posta uma cópia no seu canal de destaques com um link de volta para a original.

### Configurando
Rode `/quadro-estrelas`, escolha o canal para onde as repostagens vão e ligue. Você precisa de **Gerenciar Servidor**. No painel, é **Destaques**, em Comunidade.
- **Estrelas necessárias:** de {fact:starboard.minStars} a {fact:starboard.maxStars}. Começa em {fact:starboard.defaultStars}.
- **A estrela do próprio autor:** desligada no começo, para ninguém colocar a própria mensagem nos destaques.

### Como funciona
- A contagem em uma repostagem acompanha as estrelas adicionadas e tiradas, e a repostagem fica mesmo se a contagem cair.
- Estrelas no próprio canal de destaques não contam.
- Apagar a mensagem original tira a repostagem também. Uma repostagem que um moderador apaga fica fora dos destaques para sempre.
- Uma mensagem de um canal com restrição de idade só chega a um canal de destaques que também tenha restrição de idade.

> **Dica:** se nada chegar aos destaques, confira se a {bot} consegue ver o canal onde a mensagem está, com **Ver Canal** e **Ler Histórico de Mensagens**, e se consegue **Enviar Mensagens** e **Inserir Links** no canal de destaques. O painel no Discord e o painel web avisam quando ela não consegue postar lá.

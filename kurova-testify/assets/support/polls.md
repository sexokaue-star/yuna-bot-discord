---
id: polls
title: Fazendo uma enquete
topic: community
keywords: enquete, enquetes, votar, votação, pesquisa, múltipla escolha, perguntar ao servidor, opinião, escolher
questions: Como faço uma enquete? | Como faço uma votação? | As pessoas podem escolher mais de uma resposta? | Quanto tempo dura uma enquete?
commands: poll
related: ideas
---
O `/enquete` posta uma das enquetes do próprio Discord, que o Discord conta e fecha sozinho.

- **Respostas:** de {fact:poll.minAnswers} a {fact:poll.maxAnswers}, separadas por `|`, como `/enquete pergunta:Pizza hoje à noite? respostas:Sim | Não | Talvez`.
- **Duração:** {fact:poll.defaultDuration}, a menos que você diga outra, e até {fact:poll.maxDuration}, informada em horas.
- **Mais de uma resposta:** ative `multiplo`.

Você precisa da permissão **Enviar Enquetes** no canal, que o Discord chama de Criar Enquetes, e a {bot} também. Ninguém é marcado pela pergunta.

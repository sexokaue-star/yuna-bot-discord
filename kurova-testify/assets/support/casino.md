---
id: casino
title: O cassino
topic: community
keywords: cassino, estatísticas do cassino, taxa de vitória, vantagem da casa, apostar, aposta, roleta, blackjack, caça-níqueis, maior ou menor, cara ou coroa, dados, chances, ganhar dinheiro
questions: Como funciona o cassino? | Como vejo as estatísticas do cassino? | Quais são as chances do caça-níqueis? | Como jogo roleta? | Como aposto dinheiro? | Como jogo blackjack?
commands: casino
related: earning-money, games
---
O `/cassino` guarda os jogos. Toda aposta sai direto da sua carteira, e todo prêmio volta direto para ela. O `/cassino info` mostra quanto cada jogo paga e os limites de aposta do seu servidor.

- `/cassino roleta`: abre uma mesa de zero único, pública por padrão para qualquer pessoa no canal poder entrar; escolha `privado` para ficar só para você, e clique em **Girar agora** quando estiver pronto. Clique em um botão para colocar uma ficha no vermelho, preto, ímpar, par, uma dúzia, uma coluna ou um número; os botões 🪙 definem cada ficha em 100, 500, 1.000, 2.500, 5.000 ou qualquer outro valor, e dizem quanto a sua carteira cobre. Um número paga 35 para 1, uma dúzia ou coluna paga 2 para 1, e o resto paga o dobro. A roleta gira 30 segundos depois da primeira aposta. O resultado mostra a aposta de cada jogador, os prêmios e todas as apostas, e **Nova rodada** começa outra na mesma mensagem. A mesa mostra os últimos cinco giros, do mais novo para o mais antigo.
- `/cassino blackjack`: vença o dealer sem passar de 21. Um blackjack natural paga 3 para 2, e você pode dobrar nas suas duas primeiras cartas.
- `/cassino caca-niqueis`: três rolos. Três diamantes pagam {fact:casino.slotsTop}, e a máquina devolve {fact:casino.slotsReturn} do que recebe ao longo do tempo.
- `/cassino maior-menor`: diga se cada próxima carta é maior ou menor. Cada acerto aumenta o pote, menos uma taxa de {fact:casino.hiloCut}, e você pode sacar quando quiser, até {fact:casino.hiloCap} a sua aposta.
- `/cassino cara-ou-coroa`: escolha cara ou coroa por {fact:casino.coinflipReturn} a sua aposta.
- `/cassino dados`: dois dados. Menos de 7 ou mais de 7 paga o dobro, e exatamente 7 paga {fact:casino.diceSeven}.

O `/cassino estatisticas` mostra quanto o seu servidor apostou, pagou e ficou, a taxa de vitória, o maior prêmio e a maior aposta únicos, os jogadores mais na frente e mais atrás, e o seu próprio histórico. Escolha um `jogo` para ver um jogo sozinho.

Aposte um número, `half` (metade) ou `all` (tudo). Uma mão de blackjack ou maior-menor deixada parada por {fact:casino.handIdle} é jogada por você e paga, então sair andando nunca custa o pote.

### Administrar o cassino no seu servidor
Quem tem Gerenciar Servidor pode fechar o cassino, desligar jogos individuais e definir a aposta mínima e a máxima com `/cassino configuracoes`, ou na tela do cassino no painel. Uma mão já distribuída ainda pode terminar quando o cassino fecha.

> **Dica:** Só aposte o que está na sua carteira e o que você aceita perder. Todo jogo guarda uma pequena vantagem para a casa.

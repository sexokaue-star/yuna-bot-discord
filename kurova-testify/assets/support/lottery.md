---
id: lottery
title: Fazendo a loteria funcionar
topic: setup
keywords: loteria, bilhetes de loteria, prêmio acumulado, sorteio, prêmio, taxa de entrada, explicação
questions: Como funciona a loteria? | Como configuro uma loteria? | Como participo da loteria?
commands: lottery
related: economy, giveaways
---
A loteria é um prêmio acumulado em que os membros compram bilhetes, sorteado em horários programados.

### Para os membros
- `/loteria participar` compra bilhetes. Cada bilhete adiciona sua taxa ao prêmio acumulado.
- `/loteria info` mostra o prêmio acumulado e quando será o próximo sorteio.

### Para quem gerencia
- `/loteria configurar` define o preço do bilhete, o canal dos resultados, a frequência do sorteio (de hora em hora, diária ou semanal), o número de vencedores e um prêmio inicial adicionado a cada rodada.
- `/loteria congelar` pausa a venda de bilhetes, e `/loteria apagar` remove a loteria.
- No painel, abra seu servidor e depois **Loteria**, em Economia.

Configurar, congelar e apagar exigem **Gerenciar Servidor**. O prêmio é dividido igualmente entre até {fact:lottery.maxWinners} vencedores.

---
id: warnings
title: Advertências
topic: moderation
keywords: advertir, advertência, advertências, pesquisar advertências, advertências recentes, infração, lista de advertências, limpar advertências, apagar advertência, editar advertência, punição, punições, escalar, silenciar automático, expulsar automático, banir automático, expirar, validade, advertências antigas
questions: Como advirto alguém? | Como vejo as advertências de alguém? | Como tiro uma advertência? | Uma advertência pode silenciar, expulsar ou banir alguém automaticamente? | Como defino as punições das advertências? | As advertências expiram?
commands: warn
related: moderation, dashboard-members, link-filter
---
As advertências são um registro do que um membro fez, guardado por servidor. Elas precisam de **Moderar Membros**.

### Comandos
- `/advertir criar` adverte um membro, com um motivo.
- `/advertir listar` mostra as advertências de um membro.
- `/advertir info` mostra uma advertência inteira, com o histórico de edições dela.
- `/advertir editar` muda o motivo de uma advertência.
- `/advertir remover` apaga uma advertência, e `/advertir limpar` apaga todas.
- `/advertir punicoes` define o que cada advertência faz. Precisa de **Gerenciar Servidor**.

Quando um comando precisa de uma advertência específica, comece a digitar e escolha ela na lista, sem precisar copiar ID nenhum.

### Punições
Cada número de advertência pode fazer alguma coisa além de ser registrado: nada a mais, um timeout de cinco minutos a uma semana, uma expulsão ou um banimento. Por exemplo, a primeira advertência pode ser só uma advertência, a segunda um timeout de dez minutos, a terceira uma expulsão e a quarta um banimento. Depois do último passo, o último se repete.

As advertências também podem parar de contar depois de um tempo: escolha uma janela de sete dias a um ano em `/advertir punicoes`, ou no painel. Uma advertência mais velha que isso não empurra mais o membro pelos passos, então um membro advertido uma vez há um ano começa de novo do primeiro passo. Ela continua no registro dele, e o `/advertir listar` marca ela como não contando mais.

O membro é avisado do motivo e do que acontece em seguida antes de acontecer. Se a Kurova não conseguir aplicar um passo, porque o cargo dela não fica acima do cargo do membro ou porque falta a permissão, a advertência ainda é registrada e quem deu ela é avisado do porquê.

### No painel
**Advertências**, em Moderação, mostra as cinco advertências mais recentes com o motivo, quem deu, quando e o que cada uma fez, e cada uma pode ser editada ou removida. Pesquise pelo nome ou pelo ID do Discord de um membro para ver todas as dele. Você pode advertir alguém achando a pessoa pelo nome ou colando o ID do Discord dela, e definir as punições por lá também. A página de um membro, acessada por **Membros**, tem os mesmos controles para aquela pessoa.

> **Dica:** O filtro de links registra cada link que remove como uma advertência, então as advertências dele também contam para as punições.

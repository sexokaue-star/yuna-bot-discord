---
id: music-queue
title: Gerenciando a fila
topic: music
keywords: fila, pular, pausar, continuar, parar, repetir, loop, embaralhar, remover faixa, limpar a fila, tocando agora, sair, desconectar, adicionar à fila
questions: Como pulo uma música? | Como repito uma música? | Como vejo a fila? | Como faço ela sair? | Como adiciono uma música à fila?
commands: queue, nowplaying, skip, pause, resume, loop, shuffle, remove, clearqueue, stop, disconnect
related: music, music-volume
---
A maioria também tem um botão no painel do player.

### Adicionando à fila
- `/play` adiciona uma música. O **Adicionar à fila** no painel do player também, e qualquer pessoa com permissão para usar o sistema de música pode apertá-lo.

### Passando pelas faixas
- `/queue` mostra o que está tocando e o que vem depois. `/nowplaying` mostra só a faixa atual.
- `/skip` vai para a próxima faixa.
- `/pause` e `/resume` pausam e retomam.

### Alterando a fila
- `/loop` repete a faixa atual, a fila inteira ou nada.
- `/shuffle` embaralha o que ainda não tocou.
- `/remove` tira uma faixa pela posição dela na fila.
- `/clearqueue` remove tudo depois da faixa atual.

### Parando
- `/stop` para e limpa a fila.
- `/disconnect` para e sai do canal de voz.
- Ela sai sozinha dois minutos depois que a fila acaba, ou depois que a última pessoa sai do canal.

Os atalhos curtos de prefixo também funcionam: `{prefix}q`, `{prefix}np`, `{prefix}s` e `{prefix}dc`.

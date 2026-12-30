---
id: music-queue
title: Gerenciando a fila
topic: music
keywords: fila, pular, pausar, continuar, parar, repetir, loop, embaralhar, remover faixa, limpar a fila, tocando agora, sair, desconectar, adicionar à fila
questions: Como pulo uma música? | Como repito uma música? | Como vejo a fila? | Como faço ela sair? | Como adiciono uma música à fila?
commands: music
related: music, music-volume
---
A maioria também tem um botão no painel do player.

### Adicionando à fila
- `/play` adiciona uma música. O **Adicionar à fila** no painel do player também, e qualquer pessoa com permissão para usar o sistema de música pode apertá-lo.

### Passando pelas faixas
- `/music queue` mostra o que está tocando e o que vem depois. `/music nowplaying` mostra só a faixa atual.
- `/music skip` vai para a próxima faixa.
- `/music pause` e `/music resume` pausam e retomam.

### Alterando a fila
- `/music loop` repete a faixa atual, a fila inteira ou nada.
- `/music shuffle` embaralha o que ainda não tocou.
- `/music remove` tira uma faixa pela posição dela na fila.
- `/music clearqueue` remove tudo depois da faixa atual.

### Parando
- `/music stop` para e limpa a fila.
- `/music disconnect` para e sai do canal de voz.
- Ela sai sozinha dois minutos depois que a fila acaba, ou depois que a última pessoa sai do canal.

Os atalhos curtos de prefixo também funcionam: `{prefix}q`, `{prefix}np`, `{prefix}s` e `{prefix}dc`.

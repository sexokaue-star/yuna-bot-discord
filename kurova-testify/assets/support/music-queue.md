---
id: music-queue
title: Gerenciando a fila
topic: music
keywords: fila, pular, pausar, continuar, parar, repetir, loop, embaralhar, remover faixa, limpar a fila, tocando agora, sair, desconectar, adicionar à fila
questions: Como pulo uma música? | Como repito uma música? | Como vejo a fila? | Como faço ela sair? | Como adiciono uma música à fila?
commands: music
related: music, music-volume
---
Todos estes ficam em `/musica`, e a maioria também tem um botão no painel do player.

### Adicionando à fila
- `/tocar` adiciona uma música. O **Adicionar à fila** no painel do player também, e qualquer pessoa com permissão para usar o sistema de música pode apertá-lo.

### Passando pelas faixas
- `/musica fila` mostra o que está tocando e o que vem depois. `/musica tocando-agora` mostra só a faixa atual.
- `/musica pular` vai para a próxima faixa.
- `/musica pausar` e `/musica continuar` pausam e retomam.

### Alterando a fila
- `/musica repetir` repete a faixa atual, a fila inteira ou nada.
- `/musica embaralhar` embaralha o que ainda não tocou.
- `/musica remover` tira uma faixa pela posição dela na fila.
- `/musica limpar` remove tudo depois da faixa atual.

### Parando
- `/musica parar` para e limpa a fila.
- `/musica sair` para e sai do canal de voz.
- Ela sai sozinha dois minutos depois que a fila acaba, ou depois que a última pessoa sai do canal.

Os atalhos curtos de prefixo também funcionam: `{prefix}q`, `{prefix}np`, `{prefix}s` e `{prefix}dc`.

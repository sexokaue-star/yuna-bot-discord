---
id: music
title: Tocando música
topic: music
keywords: música, tocar, música, músicas, youtube, soundcloud, player, voz, ouvir, tocar música, spotify, playlist, explicação
questions: Como toco música? | Como toco uma música do YouTube? | Posso usar links do Spotify?
commands: play, music
related: music-queue, music-access, music-not-playing
featured: true
---
### Tocando alguma coisa
1. Entre em um canal de voz.
2. Use `/play` com um link do YouTube, do SoundCloud ou do Spotify, ou só uma busca.
3. Ela entra no seu canal e começa a tocar. Tudo que for adicionado enquanto uma música toca entra na fila, e tudo que for adicionado depois que a fila acabar toca na hora.

Adicione `proximo` ao `/play` para colocar uma faixa logo depois da atual. Um link de playlist adiciona as faixas dela, até as 100 primeiras.

### O player
Ela posta um painel do player com a capa da faixa, que se atualiza enquanto a faixa toca e tem botões para os controles mais comuns. Os comandos `/music skip`, `/pause`, `/music queue` e os outros controles têm o resto.
- **Adicionar à fila** abre uma caixa para um link ou uma busca. Qualquer pessoa com permissão para usar o sistema de música pode apertá-lo, não só quem iniciou o player.

### O que funciona
- Links e buscas do **YouTube** e do **SoundCloud**. Enquanto você digita, o `/play` sugere músicas dos dois, cada uma marcada com a origem.
- Coloque `yt:`, `sc:` ou `sp:` antes de uma busca para usar só um deles.
- Se o YouTube não responder, a busca é tentada no SoundCloud, e o player avisa isso.
- Quem é dono do bot pode escolher a fonte no painel: todas, só YouTube, só SoundCloud ou só Spotify. O `/musica status` diz qual ela está usando.
- **Links do Spotify tocam pela faixa correspondente**: o áudio do Spotify é protegido, então ela lê o nome e o artista do link e toca a mesma música de outra fonte.

> **Dica:** Você precisa estar no mesmo canal de voz que ela para controlá-la.

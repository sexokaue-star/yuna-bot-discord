---
id: music-not-playing
title: A música não está tocando
topic: music
keywords: música não funciona, sem som, silêncio, bot não entra na voz, não consigo tocar, vídeo indisponível, música parou, nada toca, youtube não funciona, a página precisa ser recarregada
questions: Por que a música não está tocando? | Ela não entra no meu canal de voz | Por que a música parou?
commands: music, play
related: music-access, music, bot-permissions
---
### Confira isto primeiro
1. **Você está em um canal de voz?** Entre em um antes de usar o `/tocar`.
2. **Ela consegue entrar nele?** Ela precisa de **Conectar** e **Falar** ali, e o canal não pode estar cheio.
3. **A música está ativada?** Um servidor pode desligá-la ou limitá-la aos cargos de DJ.
4. **A faixa está disponível?** Vídeos privados, removidos e com restrição de idade não podem ser tocados, e o player mostra o motivo por um minuto.

### O YouTube recusa, mas o SoundCloud funciona
Quando o YouTube diz que não vai entregar o áudio, ele deixou de confiar no servidor onde ela roda — a música está bem. Coloque `sc:` antes da sua busca para usar o SoundCloud enquanto isso e avise quem hospeda o bot: talvez precise atualizar o player dela ou trocar a música para o SoundCloud.

### Ainda nada
O `/musica status` mostra quais players quem hospeda instalou e há quanto tempo. Se ele relatar algo faltando, só a pessoa que hospeda o bot pode resolver.

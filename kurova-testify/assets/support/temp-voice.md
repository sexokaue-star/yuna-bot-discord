---
id: temp-voice
title: Canais de voz entrar-para-criar
topic: community
keywords: entrar para criar, voz temporária, canal de voz temporário, canais temporários, canal de voz próprio, canal de voz privado, saguão de voz, canais de voz automáticos, salas de voz
questions: Como dou aos membros um canal de voz próprio? | Como configuro o entrar-para-criar? | Por que nenhum canal de voz é criado quando alguém entra no saguão? | Como faço canais de voz que se apagam sozinhos?
commands: temp-voice
related: voice-stats
---
O entrar-para-criar dá a todo mundo que entra em um canal de voz saguão um canal próprio. A {bot} move a pessoa para ele e apaga o canal quando a última pessoa sai.

### Configurando
Rode `/voz-temporaria`, escolha um canal de voz para ser o saguão ou aperte o botão que cria um, e ligue. Você precisa de **Gerenciar Servidor**, e criar um saguão pelo painel também precisa de **Gerenciar Canais**. No painel, é **Entrar para criar**, em Comunidade.
- **Categoria:** os canais novos vão para a categoria do próprio saguão, a menos que você escolha outra, e pegam as permissões dessa categoria.
- **Nome:** `{user}` vira o nome do membro.
- **Pessoas por canal:** 0 para sem limite, até {fact:tempVoice.maxPeople}.

### Como funciona
- Quem já tem um canal é movido de volta para ele, em vez de ganhar um segundo.
- Um membro ganha no máximo um canal novo a cada {fact:tempVoice.makePause}, então ficar entrando e saindo do saguão não enche o servidor.
- Quando a {bot} tem **Gerenciar Cargos**, o dono de cada canal pode renomear ele ou mudar o limite.
- A {bot} só apaga canais que ela mesma criou.

> **Dica:** A {bot} precisa de **Gerenciar Canais** e **Mover Membros**. Sem isso nada é criado, e o painel no Discord e o painel web avisam.

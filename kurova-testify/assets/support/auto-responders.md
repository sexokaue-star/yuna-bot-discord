---
id: auto-responders
title: Responder palavras automaticamente
topic: setup
keywords: resposta automática, responder automaticamente, resposta pronta, gatilho, palavra-gatilho, resposta por palavra-chave
questions: Como faço o bot responder a uma palavra? | Como configuro uma resposta automática? | O bot consegue responder uma pergunta automaticamente? | Por que a resposta automática não respondeu?
commands: auto-responder
related: sticky, scheduled-messages
---
Uma resposta automática responde às palavras que você escolher com um texto que você escreve. Quem perguntar "como pego cargos" pode ser direcionado ao seu canal de cargos sem ninguém precisar digitar de novo.

### Como configurar
Rode `/resposta-automatica` e clique em **Nova resposta automática**, ou abra **Respostas automáticas**, em Mensagens, no painel. Você precisa de **Gerenciar Servidor**.

### Como as palavras são reconhecidas
- **Em qualquer lugar, como palavras inteiras:** "oi" responde a "oi, tudo bem?", mas não a "oito".
- **Só a mensagem inteira:** a mensagem precisa ser as palavras e nada mais.
- **No começo da mensagem.**

Maiúsculas e espaços nunca importam.

### Como ela se comporta
- Responde a membros, nunca o bots, então nunca responde à própria resposta.
- Uma resposta automática responde em um canal no máximo uma vez a cada {fact:autoResponder.pause}, não importa quantas vezes as palavras apareçam.
- A resposta nunca menciona ninguém, mesmo se citar um cargo ou todo mundo.
- Comandos de prefixo, contagem e links que o filtro apaga nunca são respondidos.
- Um servidor pode ter {fact:autoResponder.maxPerServer}.

> **Dica:** se ela ficar quieta, confira se a {bot} consegue enviar mensagens e ler o histórico de mensagens naquele canal.

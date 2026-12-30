---
id: scheduled-messages
title: Agendar uma mensagem
topic: setup
keywords: agendar, mensagem agendada, post agendado, mensagem programada, postar depois, mensagem recorrente, mensagem diária, mensagem semanal, repetir mensagem
questions: Como agendo uma mensagem? | A Kurova pode postar uma mensagem todo dia? | Como posto um aviso depois? | Por que minha mensagem agendada não foi postada?
commands: schedule
related: announcements, auto-responders
---
A {bot} pode postar uma mensagem depois, uma única vez ou todo dia ou toda semana a partir daí.

### No Discord
`/agendar adicionar` recebe o canal, daqui a quanto tempo, com que frequência e a mensagem, por exemplo `/agendar adicionar canal:#avisos em:2h repetir:uma vez mensagem:A noite de jogos começou!`. `/agendar listar` mostra todas, da mais próxima para a mais distante, e altera ou apaga qualquer uma delas. Você precisa de **Gerenciar Servidor**.

### No painel
**Mensagens agendadas**, em Mensagens, recebe uma data e hora no seu próprio fuso horário.

### Como funciona
- Uma mensagem diária repete a cada 24 horas a partir da primeira postagem, e uma semanal a cada 7 dias. Ela mantém esse momento, então no seu relógio ela muda uma hora quando o horário muda.
- Uma postagem mais de {fact:schedule.lateBy} atrasada, por exemplo porque a {bot} estava offline, é pulada em vez de postada atrasada. Uma que se repete continua no próximo horário.
- Ninguém mencionado nela é pingado.
- Um servidor pode guardar {fact:schedule.maxPerServer}, agendadas com até {fact:schedule.maxAhead} de antecedência.

> **Dica:** se uma postagem for pulada, confira se a {bot} consegue enviar mensagens no canal dela. O painel no Discord e o painel web avisam quando ela não consegue.

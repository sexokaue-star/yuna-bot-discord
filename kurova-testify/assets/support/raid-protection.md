---
id: raid-protection
title: Proteção contra raids
topic: moderation
keywords: raid, raids, anti raid, antiraid, pico de entradas, entrada em massa, contas novas, contas alternativas, idade da conta, bots entrando
questions: Como impeço raids? | Ela consegue segurar contas recém-criadas? | Como sou avisado quando muita gente entra? | A proteção contra raids expulsa pessoas?
commands: raid-protection, silence
related: moderation, timeouts, verification
---
A proteção contra raids segura contas recém-criadas e avisa a sua equipe quando muita gente entra de uma vez. Ela nunca expulsa nem bane ninguém.

### Segurando contas novas
Defina uma idade mínima da conta em minutos, horas ou dias, até {fact:raid.maxAccountAge}. Uma conta mais nova que isso fica em timeout até ter idade suficiente, e a {bot} avisa o motivo para ela. {fact:raid.maxAccountAge} é o máximo porque esse é o timeout mais longo do Discord. Libere uma conta antes com `/silencio dessilenciar`. A {bot} precisa da permissão Moderar Membros para isso.

### Alertas de pico
Escolha um canal e a {bot} posta lá quando vários membros entrarem em poucos minutos, nomeando os mais novos e quão novas são as contas deles. Ela pode marcar um cargo da equipe, que é a única coisa que um alerta marca. Um pico que continua é relatado de novo a cada {fact:raid.alertEvery}, e não a cada entrada. Cada conta segurada também é relatada no mesmo canal.

### Configurando
Use `/protecao-raid`, que exige Gerenciar Servidor e Moderar Membros, ou abra seu servidor no painel e escolha **Proteção contra raids**, em Moderação.

> Se uma raid estiver acontecendo, pause os convites ou eleve o nível de verificação em **Configurações do Servidor → Configuração de Segurança** no Discord.

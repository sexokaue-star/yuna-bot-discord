---
id: right-click-actions
title: Ações do botão direito
topic: moderation
keywords: botão direito, clique direito, menu de apps, menu de contexto, pressionar e segurar, denunciar mensagem, denunciar uma mensagem, advertir pelo menu, silenciar pelo menu, adicionar ao quadro de estrelas, estrelar uma mensagem
questions: Como denuncio uma mensagem? | Posso advertir alguém clicando com o botão direito nela? | Como coloco uma mensagem no quadro de estrelas eu mesmo? | Onde fica o menu Apps?
commands: warn, silence, modmail, starboard
related: modmail, starboard, warnings
---
Algumas coisas que a {bot} faz ficam no menu do botão direito, então você pode fazê-las sem digitar um comando.

### Onde encontrá-las
Clique com o botão direito em um membro ou em uma mensagem, ou pressione e segure no celular, e abra **Apps**. Elas só aparecem em um servidor, e só para quem poderia usá-las.

### Em um membro
- **Advertir** abre um formulário para o motivo e depois adverte a pessoa exatamente como o `/advertir criar`: a advertência é numerada, conta para as punições do servidor e é enviada para ela. Exige Moderar Membros.
- **Silenciar** abre um formulário para o tempo, como `10m`, `2h` ou `3d`, e um motivo opcional, e depois aplica o timeout como o `/silencio silenciar` faz. Exige Moderar Membros, para você e para a {bot}.

### Em uma mensagem
- **Denunciar mensagem** envia a mensagem, quem a escreveu e o que você diz estar errado nela para o canal do correio da moderação do servidor, onde a equipe pode ir direto até ela. Qualquer pessoa pode denunciar, algumas vezes por hora, e só uma vez por mensagem. Funciona depois que o servidor configura o correio da moderação com `/correio-moderacao configuracoes`.
- **Adicionar ao quadro de estrelas** coloca a mensagem no quadro de estrelas, não importa quantas estrelas ela tenha. Exige Gerenciar Mensagens, e o quadro de estrelas precisa estar ativado.

> As respostas só são mostradas para você. Desligar um comando em um servidor desliga a ação dele também: `/advertir` para Advertir, `/silencio silenciar` para Silenciar, `/correio-moderacao` para Denunciar mensagem e `/quadro-estrelas` para Adicionar ao quadro de estrelas.

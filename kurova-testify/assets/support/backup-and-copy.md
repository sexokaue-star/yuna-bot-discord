---
id: backup-and-copy
title: Fazer backup das configurações de um servidor, ou copiá-las para outro
topic: dashboard
keywords: backup, exportar, importar, restaurar configurações, copiar configurações, copiar setup, clonar servidor, arquivo de configurações, outro servidor, mesma configuração
questions: Como faço backup das configurações do meu servidor? | Posso copiar minha configuração para outro servidor? | Como restauro configurações de um backup? | Posso exportar minhas configurações para um arquivo?
related: dashboard-tour
---
O painel consegue salvar as configurações de um servidor em um arquivo, colocá-las de volta depois, ou copiar a configuração de outro servidor. Abra o seu servidor e depois **Backup e cópia**, na barra lateral.

### Salvar um backup
Clique em **Baixar um backup**. O arquivo guarda como a {bot} está configurada — boas-vindas, níveis, starboard, proteção contra raid, o prefixo e o resto — e nenhuma mensagem nem dado de ninguém. Uma seção que você não tem permissão para ler fica de fora, e a página diz quais.

### Trazer configurações
Escolha um arquivo de backup, ou escolha outro servidor que você gerencia e clique em **Ler as configurações dele**. Nada muda ainda: a página lista cada seção, diz o que mudaria e quais canais e cargos não encontrou, e deixa marcado só o que é diferente. Clique em **Aplicar** para salvar o que estiver marcado.
- **Canais e cargos são combinados pelo nome**, porque os de outro servidor têm IDs diferentes. O que não tiver correspondente aqui fica como está.
- **Cada seção é salva do mesmo jeito que a tela dela salva**, então valem as mesmas permissões, e uma seção que você não poderia mudar na mão é recusada, com o motivo.
- Cada seção salva vira uma alteração na [página de Alterações](/guilds), então dá para desfazer por lá.
- **Só um backup baixado desta página pode ser trazido.** O arquivo é lido no seu navegador e nunca é enviado, e um programa, um script, um arquivo compactado ou qualquer outra coisa que não seja exatamente um backup é recusado antes de qualquer coisa dele ser lida. Escolher um programa ou um script avisa os donos do bot quem escolheu. Se alguém mandar você escolher um arquivo ali, pare e confira se é um backup que você mesmo baixou daquela página.

> Um backup não guarda tickets, sorteios, menus de cargos nem postagens. Ele é como a {bot} está configurada, não o que ela postou.

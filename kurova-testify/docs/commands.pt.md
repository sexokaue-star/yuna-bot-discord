<div align="center">

# 📋 Comandos

**Todo comando funciona como `/nome` e como `k!nome` — uma implementação, dois jeitos de usar.**

![comandos: 105](https://img.shields.io/badge/comandos-105-8b5cf6?style=for-the-badge) ![subcomandos: 141](https://img.shields.io/badge/subcomandos-141-0ea5e9?style=for-the-badge) ![apelidos de prefixo: 129](https://img.shields.io/badge/apelidos%20de%20prefixo-129-16a34a?style=for-the-badge)

</div>

> [!NOTE]
> Este arquivo é gerado por `npm run docs:commands` a partir dos próprios comandos — edite os comandos, não este arquivo.
> Comandos só do dono ficam de fora. Use `/ajuda` no Discord para a versão navegável.

| Categoria                                                                                             | Comandos | Subcomandos |
| ----------------------------------------------------------------------------------------------------- | :------: | :---------: |
| [<:kv_clan:1587535589777875004> Comunidade](#kv_clan1587535589777875004-comunidade)                   |    11    |     17      |
| [<:kv_moedas:1587535772662235256> Economia](#kv_moedas1587535772662235256-economia)                   |    20    |     27      |
| [<:kv_dado:1587535622288179291> Cassino](#kv_dado1587535622288179291-cassino)                         |    1     |      9      |
| [<:kv_controle:1587535606299361437> Diversão](#kv_controle1587535606299361437-diversão)               |    2     |     15      |
| [<:kv_missao:1587535761903980617> Jogos](#kv_missao1587535761903980617-jogos)                         |    1     |      6      |
| [<:kv_livro:1587535733969658007> Informações](#kv_livro1587535733969658007-informações)               |    15    |     12      |
| [<:kv_nivel:1587535788122312714> Níveis](#kv_nivel1587535788122312714-níveis)                         |    2     |      6      |
| [<:kv_moderacao:1587535766777757807> Moderação](#kv_moderacao1587535766777757807-moderação)           |    20    |     22      |
| [<:kv_musica:1587535778395725915> Música](#kv_musica1587535778395725915-música)                       |    14    |      2      |
| [<:kv_engrenagem:1587535638104768522> Configurações](#kv_engrenagem1587535638104768522-configurações) |    15    |     18      |
| [<:kv_ticket:1587535866572837171> Tickets](#kv_ticket1587535866572837171-tickets)                     |    1     |      3      |
| [<:kv_sorteio:1587535848973533347> Sorteios](#kv_sorteio1587535848973533347-sorteios)                 |    1     |      4      |
| [<:kv_sugestao:1587535861342404789> Feedback](#kv_sugestao1587535861342404789-feedback)               |    2     |      0      |

## <:kv_clan:1587535589777875004> Comunidade

| Comando            | Descrição                                                                         | Subcomandos                                                        | Apelidos de prefixo                                                                                       | Precisa de                              |
| ------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `/aniversario`     | Compartilha seu aniversário com este servidor, ou configura posts de aniversário. | `definir`, `remover`, `listar`, `configuracoes`                    | `k!aniversario`, `k!birthdays`                                                                            | Gerenciar servidor para `configuracoes` |
| `/ausente`         | Avisa quem te mencionar que você está ausente, até você falar de novo.            | —                                                                  | `k!ausente`                                                                                               | —                                       |
| `/buscar`          | Busca alguma coisa para você.                                                     | `conselho`, `fato-animal`, `meme`, `minecraft`, `traduzir`, `wiki` | `k!buscar`, `k!advice`, `k!animal-fact`, `k!animalfact`, `k!meme`, `k!minecraft`, `k!translate`, `k!wiki` | —                                       |
| `/calcular`        | Avalia uma expressão matemática.                                                  | —                                                                  | `k!calcular`                                                                                              | —                                       |
| `/convites`        | Mostra de quem vieram os convites dos membros e ativa o rastreamento.             | `ver`, `topo`, `configuracoes`                                     | `k!convites`                                                                                              | Gerenciar servidor para `configuracoes` |
| `/enquete`         | Publica uma votação.                                                              | —                                                                  | `k!enquete`                                                                                               | Criar enquetes                          |
| `/ideia`           | Envia uma ideia para este servidor, para os membros votarem.                      | `enviar`, `configuracoes`                                          | `k!ideia`                                                                                                 | Gerenciar servidor para `configuracoes` |
| `/imitar`          | Envia uma mensagem através de um webhook que se parece com outro membro.          | —                                                                  | `k!imitar`                                                                                                | Gerenciar webhooks                      |
| `/lembrar`         | Lembra você de alguma coisa mais tarde.                                           | `me`, `listar`                                                     | `k!lembrar`, `k!remindme`, `k!reminders`                                                                  | —                                       |
| `/quadro-estrelas` | Configura os destaques, onde mensagens com ⭐ suficientes são repostadas.         | —                                                                  | `k!quadro-estrelas`                                                                                       | Gerenciar servidor                      |
| `/voz-temporaria`  | Configura canais de voz criados ao entrar, apagados quando esvaziam.              | —                                                                  | `k!voz-temporaria`                                                                                        | Gerenciar servidor                      |

## <:kv_moedas:1587535772662235256> Economia

| Comando          | Descrição                                                           | Subcomandos                                                   | Apelidos de prefixo                         | Precisa de                                                                  |
| ---------------- | ------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------- |
| `/assalto`       | Inicia um assalto em grupo do qual outros membros podem participar. | —                                                             | `k!assalto`                                 | —                                                                           |
| `/dar`           | Concede moeda ou XP a um membro.                                    | `moedas`, `xp`                                                | `k!dar`                                     | Administrador                                                               |
| `/depositar`     | Leva dinheiro da sua carteira para o banco.                         | —                                                             | `k!depositar`, `k!dep`                      | —                                                                           |
| `/diario`        | Resgata sua recompensa diária.                                      | —                                                             | `k!diario`                                  | —                                                                           |
| `/economia`      | Gerencia sua conta de economia.                                     | `criar`, `apagar`, `configuracoes`, `cargo-loja`, `status`    | `k!economia`                                | Gerenciar servidor para `configuracoes`; Gerenciar cargos para `cargo-loja` |
| `/info-economia` | Informações detalhadas sobre a economia.                            | `conta`, `servidor`                                           | `k!info-economia`                           | —                                                                           |
| `/inventario`    | Mostra o que você tem e permite usar.                               | —                                                             | `k!inventario`, `k!inv`, `k!use`, `k!items` | —                                                                           |
| `/loja`          | Navega e compra na loja.                                            | —                                                             | `k!loja`, `k!store`, `k!buy`                | —                                                                           |
| `/loteria`       | Gerencia e permite entrar na loteria do servidor.                   | `info`, `participar`, `configurar`, `congelar`, `apagar`      | `k!loteria`                                 | Gerenciar servidor para `configurar`, `congelar`, `apagar`                  |
| `/mendigar`      | Pede um trocado a estranhos.                                        | —                                                             | `k!mendigar`                                | —                                                                           |
| `/pet`           | Cuida do seu pet. Adote um na loja.                                 | `loja`, `renomear`, `novo-lar`, `ver`, `alimentar`, `passear` | `k!rehome`                                  | —                                                                           |
| `/ranking`       | Mostra os dez primeiros, por dinheiro ou por nível.                 | `economia`, `niveis`                                          | `k!ranking`, `k!lb`, `k!top`                | —                                                                           |
| `/redefinir`     | Redefine dados de economia ou de nível.                             | `usuario`, `servidor`, `niveis`                               | `k!redefinir`                               | Administrador                                                               |
| `/roubar`        | Tenta roubar a carteira de outro membro.                            | —                                                             | `k!roubar`                                  | —                                                                           |
| `/sacar`         | Move dinheiro do banco para a sua carteira.                         | —                                                             | `k!sacar`, `k!with`                         | —                                                                           |
| `/saldo`         | Mostra uma carteira e saldo bancário.                               | —                                                             | `k!saldo`, `k!bal`, `k!money`               | —                                                                           |
| `/tempos-espera` | Mostra seus tempos de espera ativos da economia.                    | —                                                             | `k!tempos-espera`                           | —                                                                           |
| `/tesouro`       | Configura drops aleatórios de dinheiro no chat.                     | `configurar`, `status`                                        | `k!tesouro`                                 | Gerenciar servidor                                                          |
| `/trabalhar`     | Trabalha um turno por dinheiro.                                     | —                                                             | `k!trabalhar`                               | —                                                                           |
| `/transferir`    | Envia dinheiro da sua carteira para outra pessoa.                   | —                                                             | `k!transferir`                              | —                                                                           |

## <:kv_dado:1587535622288179291> Cassino

| Comando    | Descrição                                                 | Subcomandos                                                                                                             | Apelidos de prefixo                                                                                       | Precisa de                              |
| ---------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `/cassino` | Roleta, blackjack, caça-níqueis e mais, com sua carteira. | `roleta`, `blackjack`, `caca-niqueis`, `maior-menor`, `cara-ou-coroa`, `dados`, `info`, `estatisticas`, `configuracoes` | `k!cassino`, `k!roulette`, `k!blackjack`, `k!bj`, `k!slots`, `k!hilo`, `k!coinflip`, `k!gamble`, `k!dice` | Gerenciar servidor para `configuracoes` |

## <:kv_controle:1587535606299361437> Diversão

| Comando     | Descrição                                                                    | Subcomandos                                                                                                | Apelidos de prefixo                                                                                                                                                                                                         | Precisa de |
| ----------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `/diversao` | Piadas, geradores e outras bobagens.                                         | `ascii`, `piada`, `tweet-falso`, `hackear`, `qi`, `nitro`, `mestre-oogway`, `placa-pepe`, `relacionamento` | `k!diversao`, `k!ascii`, `k!dad-joke`, `k!dadjoke`, `k!fake-tweet`, `k!faketweet`, `k!tweet`, `k!hack`, `k!iq`, `k!nitro`, `k!master-oogway`, `k!oogway`, `k!pepe-sign`, `k!sign`, `k!pepesign`, `k!relationship`, `k!ship` | —          |
| `/quanto`   | Calcula o quanto de algo você é. Os resultados são definitivamente precisos. | `gay`, `suspeito`, `burro`, `simp`, `bebado`, `doido`                                                      | `k!quanto`                                                                                                                                                                                                                  | —          |

## <:kv_missao:1587535761903980617> Jogos

| Comando | Descrição        | Subcomandos                                                                                                | Apelidos de prefixo                                                                                                                                                                   | Precisa de |
| ------- | ---------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `/jogo` | Algo para jogar. | `bola-8`, `digitacao-rapida`, `adivinhe-numero`, `adivinhe-pokemon`, `pedra-papel-tesoura`, `voce-prefere` | `k!jogo`, `k!8ball`, `k!fast-type`, `k!fasttype`, `k!guess-the-number`, `k!guessnumber`, `k!guess-the-pokemon`, `k!pokemon`, `k!guesspokemon`, `k!rps`, `k!would-you-rather`, `k!wyr` | —          |

## <:kv_livro:1587535733969658007> Informações

| Comando               | Descrição                                                        | Subcomandos                              | Apelidos de prefixo                                           | Precisa de         |
| --------------------- | ---------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------- | ------------------ |
| `/ajuda`              | Tudo o que a Kurova pode fazer, categoria por categoria.         | —                                        | `k!ajuda`, `k!commands`, `k!h`                                | —                  |
| `/apagar-meus-dados`  | Apaga tudo que a Kurova guarda sobre você. Não dá para desfazer. | —                                        | `k!apagar-meus-dados`, `k!deletemydata`                       | —                  |
| `/avatar`             | Mostra o avatar e banner de um usuário.                          | —                                        | `k!av`, `k!pfp`                                               | —                  |
| `/avisos-bot`         | Mostra avisos dos donos da Kurova, como um recurso fora do ar.   | —                                        | `k!avisos-bot`, `k!notifications`, `k!notices`                | —                  |
| `/bot`                | Informação sobre a própria Kurova.                               | `info`, `tempo-online`, `especificacoes` | —                                                             | —                  |
| `/canal-estatisticas` | Publica estatísticas da Kurova que se atualizam em um canal.     | `definir`, `remover`                     | `k!canal-estatisticas`                                        | Gerenciar servidor |
| `/contagem-membros`   | Mostra gráficos da composição de membros deste servidor.         | —                                        | `k!contagem-membros`                                          | —                  |
| `/perfil`             | Veja e edite seu perfil público.                                 | `ver`, `definir`, `apagar`               | `k!perfil`                                                    | —                  |
| `/perguntar`          | Responde perguntas sobre a Kurova, o painel e a configuração.    | —                                        | `k!perguntar`, `k!support`, `k!faq`                           | —                  |
| `/permissoes`         | Lista as permissões que um membro tem neste servidor.            | —                                        | `k!permissoes`                                                | —                  |
| `/ping`               | Verifica a latência da Kurova.                                   | —                                        | `k!latency`                                                   | —                  |
| `/privacidade`        | Mostra o que as estatísticas de uso registram e permite sair.    | `info`, `recusar`, `aceitar`, `apagar`   | `k!privacidade`                                               | —                  |
| `/roleinfo`           | Mostra informações sobre um cargo.                               | —                                        | `k!role-info`, `k!info-cargo`                                 | —                  |
| `/serverinfo`         | Mostra informações sobre este servidor.                          | —                                        | `k!server`, `k!guildinfo`, `k!server-info`, `k!info-servidor` | —                  |
| `/userinfo`           | Mostra informações sobre um usuário.                             | —                                        | `k!whois`, `k!ui`, `k!user-info`, `k!info-usuario`            | —                  |

## <:kv_nivel:1587535788122312714> Níveis

| Comando   | Descrição                                  | Subcomandos                                                                 | Apelidos de prefixo    | Precisa de         |
| --------- | ------------------------------------------ | --------------------------------------------------------------------------- | ---------------------- | ------------------ |
| `/niveis` | Configura o sistema de níveis.             | `configurar`, `editar`, `impulsos`, `recompensas`, `ignorados`, `redefinir` | `k!niveis`, `k!levels` | Gerenciar servidor |
| `/rank`   | Mostra seu nível e posição neste servidor. | —                                                                           | `k!level`, `k!xp`      | —                  |

## <:kv_moderacao:1587535766777757807> Moderação

| Comando                 | Descrição                                                                | Subcomandos                                                          | Apelidos de prefixo              | Precisa de                                                                 |
| ----------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------- |
| `/adicionar`            | Adiciona um emoji ou adesivo ao servidor.                                | `emoji`, `adesivo`                                                   | `k!adicionar`                    | Criar expressões                                                           |
| `/advertir`             | Aplica e gerencia advertências.                                          | `criar`, `punicoes`, `listar`, `info`, `editar`, `remover`, `limpar` | `k!advertir`                     | Moderar membros; Gerenciar servidor para `punicoes`                        |
| `/anunciar`             | Publica um anúncio em embed em um canal.                                 | —                                                                    | `k!anunciar`                     | Gerenciar servidor                                                         |
| `/apelido`              | Muda ou limpa o apelido de um membro.                                    | —                                                                    | `k!apelido`                      | Gerenciar apelidos                                                         |
| `/banimento-temporario` | Bane um usuário temporariamente e remove o ban automaticamente.          | `adicionar`, `remover`, `listar`                                     | `k!banimento-temporario`         | Banir membros                                                              |
| `/banir`                | Bani um usuário do servidor.                                             | —                                                                    | `k!banir`                        | Banir membros                                                              |
| `/cargo`                | Adiciona ou remove um cargo de um membro.                                | `adicionar`, `remover`                                               | `k!cargo`                        | Gerenciar cargos                                                           |
| `/caso`                 | Busca casos de moderação e escolhe onde eles são registrados.            | `ver`, `listar`, `registro`                                          | `k!caso`, `k!cases`              | Moderar membros para `ver`, `listar`; Gerenciar servidor para `registro`   |
| `/correio-moderacao`    | Membros escrevem em particular para a equipe, em tópicos só dela.        | `abrir`, `fechar`, `configuracoes`                                   | `k!correio-moderacao`            | Gerenciar mensagens para `fechar`; Gerenciar servidor para `configuracoes` |
| `/criar`                | Cria embeds e tópicos.                                                   | `embed`, `topico`                                                    | `k!criar`                        | Gerenciar mensagens                                                        |
| `/desbanir`             | Desbane um usuário pelo ID.                                              | —                                                                    | `k!desbanir`                     | Banir membros                                                              |
| `/dessilenciar`         | Remove o silenciamento de um membro.                                     | —                                                                    | `k!dessilenciar`                 | Moderar membros                                                            |
| `/destrancar`           | Permite que todo mundo volte a enviar mensagens em um canal.             | —                                                                    | `k!destrancar`                   | Gerenciar canais                                                           |
| `/dizer`                | Envia uma mensagem pela Kurova.                                          | —                                                                    | `k!dizer`                        | Gerenciar servidor                                                         |
| `/expulsar`             | Expulsa um membro do servidor.                                           | —                                                                    | `k!expulsar`                     | Expulsar membros                                                           |
| `/limpar`               | Apaga várias mensagens recentes deste canal de uma vez.                  | —                                                                    | `k!limpar`, `k!purge`, `k!prune` | Gerenciar mensagens                                                        |
| `/modo-lento`           | Define o modo lento de um canal.                                         | —                                                                    | `k!modo-lento`                   | Gerenciar canais                                                           |
| `/recursos`             | Permite que membros banidos apelem no painel e escolhe onde a equipe vê. | —                                                                    | `k!recursos`                     | Gerenciar servidor                                                         |
| `/silenciar`            | Silencia um membro temporariamente.                                      | —                                                                    | `k!silenciar`, `k!timeout`       | Moderar membros                                                            |
| `/trancar`              | Impede todo mundo de enviar mensagens em um canal.                       | —                                                                    | `k!trancar`                      | Gerenciar canais                                                           |

## <:kv_musica:1587535778395725915> Música

| Comando        | Descrição                                       | Subcomandos         | Apelidos de prefixo                          | Precisa de                        |
| -------------- | ----------------------------------------------- | ------------------- | -------------------------------------------- | --------------------------------- |
| `/desconectar` | Para e sai do canal de voz.                     | —                   | `k!desconectar`, `k!leave`, `k!dc`, `k!sair` | —                                 |
| `/limpar-fila` | Limpa tudo depois da faixa atual.               | —                   | `k!limpar-fila`, `k!clear-queue`             | —                                 |
| `/loop`        | Repete a faixa, a fila ou nada.                 | —                   | `k!repetir`                                  | —                                 |
| `/musica`      | Configura o sistema de música.                  | `sistema`, `status` | `k!musica`                                   | Gerenciar servidor para `sistema` |
| `/nowplaying`  | Mostra a faixa que está tocando.                | —                   | `k!np`, `k!tocando-agora`, `k!tocando`       | —                                 |
| `/pause`       | Pausa a reprodução.                             | —                   | `k!pausar`                                   | —                                 |
| `/play`        | Toca uma música ou adiciona à fila.             | —                   | `k!p`, `k!tocar`                             | —                                 |
| `/queue`       | Mostra o que está tocando e o que vem a seguir. | —                   | `k!q`, `k!fila`                              | —                                 |
| `/remover`     | Remove uma faixa da fila.                       | —                   | `k!remover`                                  | —                                 |
| `/resume`      | Continua a reprodução.                          | —                   | `k!continuar`, `k!retomar`                   | —                                 |
| `/shuffle`     | Embaralha o que ainda não tocou.                | —                   | `k!embaralhar`                               | —                                 |
| `/skip`        | Pula a faixa atual.                             | —                   | `k!s`, `k!pular`                             | —                                 |
| `/stop`        | Para de tocar e limpa a fila.                   | —                   | `k!parar`                                    | —                                 |
| `/volume`      | Define o volume do player.                      | —                   | `k!vol`                                      | —                                 |

## <:kv_engrenagem:1587535638104768522> Configurações

| Comando                | Descrição                                                                | Subcomandos                                                                         | Apelidos de prefixo                                                       | Precisa de                          |
| ---------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------- |
| `/agendar`             | Publica uma mensagem depois, uma vez ou todo dia/semana.                 | `adicionar`, `listar`                                                               | `k!agendar`, `k!schedules`                                                | Gerenciar servidor                  |
| `/anti-link`           | Apaga links de membros sem a permissão de exceção.                       | —                                                                                   | `k!antilink`, `k!link-filter`                                             | Gerenciar servidor                  |
| `/armadilha`           | Define um canal de armadilha que remove bots de spam e contas hackeadas. | —                                                                                   | `k!armadilha`, `k!honey-pot`, `k!trap`, `k!trap-channel`                  | Banir membros; Gerenciar servidor   |
| `/automod`             | Cria regras para o Discord AutoMod.                                      | `palavras-sinalizadas`, `spam`, `spam-mencoes`, `palavra-chave`, `listar`, `apagar` | —                                                                         | Gerenciar servidor                  |
| `/boas-vindas`         | Recebe novos membros e se despede quando eles saem.                      | `configurar`, `fundo`, `despedida`, `testar`                                        | `k!boas-vindas`, `k!welcome-system`, `k!greet`, `k!goodbye`               | Gerenciar servidor                  |
| `/cargo-automatico`    | Dá cargos automaticamente a novos membros.                               | —                                                                                   | `k!cargo-automatico`, `k!autorole`, `k!join-roles`                        | Gerenciar cargos                    |
| `/contagem`            | Executa o jogo de contagem em um canal.                                  | —                                                                                   | `k!contagem`, `k!count`                                                   | Gerenciar servidor                  |
| `/estatisticas-voz`    | Mostra contagens ao vivo em nomes de canais de voz.                      | —                                                                                   | `k!estatisticas-voz`, `k!voicestats`, `k!counters`                        | Gerenciar servidor                  |
| `/mensagem-fixa`       | Mantém uma mensagem fixa no fim de um canal.                             | `configurar`, `desativar`, `verificar`                                              | `k!mensagem-fixa`                                                         | Gerenciar servidor                  |
| `/menu-cargos`         | Publica menus para membros escolherem os próprios cargos.                | —                                                                                   | `k!menu-cargos`, `k!rolemenu`, `k!self-roles`, `k!selfroles`              | Gerenciar cargos                    |
| `/prefixo`             | Mostra e altera o prefixo dos comandos de texto.                         | —                                                                                   | `k!prefixo`                                                               | Gerenciar servidor                  |
| `/protecao-raid`       | Segura contas novas e alerta a equipe quando as entradas disparam.       | —                                                                                   | `k!protecao-raid`, `k!raid`, `k!anti-raid`                                | Gerenciar servidor; Moderar membros |
| `/registro-auditoria`  | Escolhe quais eventos do servidor são registrados, e onde.               | —                                                                                   | `k!registro-auditoria`, `k!auditlog`, `k!logging`                         | Gerenciar servidor                  |
| `/resposta-automatica` | Palavras que a Kurova responde com uma resposta que você escreve.        | —                                                                                   | `k!resposta-automatica`, `k!autoresponder`, `k!auto-reply`, `k!autoreply` | Gerenciar servidor                  |
| `/verificar`           | Configura o sistema de verificação.                                      | `configurar`, `editar`, `desativar`                                                 | `k!verificar`, `k!verification`                                           | Gerenciar servidor                  |

## <:kv_ticket:1587535866572837171> Tickets

| Comando   | Descrição                                                | Subcomandos                         | Apelidos de prefixo | Precisa de         |
| --------- | -------------------------------------------------------- | ----------------------------------- | ------------------- | ------------------ |
| `/ticket` | Configura o painel de tickets para falar com sua equipe. | `configurar`, `status`, `desativar` | —                   | Gerenciar servidor |

## <:kv_sorteio:1587535848973533347> Sorteios

| Comando    | Descrição          | Subcomandos                                  | Apelidos de prefixo | Precisa de         |
| ---------- | ------------------ | -------------------------------------------- | ------------------- | ------------------ |
| `/sorteio` | Gerencia sorteios. | `iniciar`, `encerrar`, `resortear`, `apagar` | `k!sorteio`         | Gerenciar servidor |

## <:kv_sugestao:1587535861342404789> Feedback

| Comando         | Descrição                                   | Subcomandos | Apelidos de prefixo | Precisa de |
| --------------- | ------------------------------------------- | ----------- | ------------------- | ---------- |
| `/relatar-erro` | Relata um erro aos desenvolvedores.         | —           | `k!relatar-erro`    | —          |
| `/sugerir`      | Envia uma sugestão para os desenvolvedores. | —           | `k!sugerir`         | —          |

## 🖱️ Ações do botão direito

Em um servidor, clique com o botão direito em um membro ou em uma mensagem (ou segure no celular) e abra **Apps**.

| Ação                          | Em           | O que faz                                                                                     | Precisa de          |
| ----------------------------- | ------------ | --------------------------------------------------------------------------------------------- | ------------------- |
| **Adicionar aos destaques**   | Uma mensagem | Coloca uma mensagem nos destaques, tenha ela quantas estrelas tiver.                          | Gerenciar mensagens |
| **Denunciar mensagem**        | Uma mensagem | Envia uma mensagem, e o que há de errado com ela, para o canal de modmail do servidor.        | —                   |
| **Silenciar temporariamente** | Um membro    | Silencia um membro pelo tempo digitado em um formulário, exatamente como `/silenciar`.        | Moderar membros     |
| **Advertir**                  | Um membro    | Adverte um membro, com o motivo digitado em um formulário, exatamente como `/advertir criar`. | Moderar membros     |

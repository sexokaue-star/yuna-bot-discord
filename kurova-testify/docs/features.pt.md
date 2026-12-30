# O que a Kurova faz

## Recursos

A Kurova é um bot só que cobre o que a maioria dos servidores adiciona vários bots para fazer. Todo comando funciona
como comando de barra e com prefixo (`/banir` e `k!banir`), e o servidor pode desligar o que não quiser.

[`commands.pt.md`](commands.pt.md) lista todos os comandos, subcomandos e apelidos, gerada a partir do código, então
está sempre atualizada. No Discord, `/ajuda` mostra a mesma lista.

### Moderação

- Banir, banimento temporário, expulsar, silenciar, trancar canais, modo lento, apelidos e cargos
- Advertências que aumentam: o servidor escolhe o que a primeira, a segunda e a terceira fazem, de silenciamento a
  banimento
- Casos de moderação numerados para cada advertência, silenciamento, expulsão e banimento, venha de comando ou do
  painel
- Proteção contra raid: contas novinhas são seguradas e a equipe é avisada de uma onda repentina de entradas
- Canal armadilha: onde qualquer bot de spam ou conta hackeada que postar é removida na hora, com as mensagens
  recentes, e recebe um convite de volta
- Recursos de banimento, escritos no site e decididos no Discord ou no painel
- Correio da moderação: membros escrevem para o bot e cada conversa vira um tópico que a equipe responde
- Ações com clique direito para advertir ou silenciar um membro, denunciar uma mensagem ou mandar para os destaques
- Os filtros do próprio AutoMod do Discord para palavras, spam, menções e links
- Registro de auditoria de 19 tipos de evento do servidor: quem fez e por quê, antes e depois, com botões para agir, e
  um canal próprio para cada grupo ou evento
- Tickets de suporte com painéis, assumir, trancar e transcrições guardadas no Discord e legíveis no painel

### Níveis

- Níveis com XP, recompensas de cargos, bônus de XP para cargos escolhidos e cartões de nível desenhados
- Um ranking dos maiores níveis do servidor
- Cada servidor define a própria taxa de XP e o tempo de espera

### Comunidade

- Sorteios que continuam mesmo com reinício
- Menus de cargos onde os membros escolhem os próprios cargos
- Um quadro de ideias onde os membros postam e votam
- Destaques que repostam as mensagens populares
- Canais de voz criados quando alguém entra no saguão, apagados quando esvaziam
- Rastreamento de convites: de quem veio cada membro
- Lembretes, aniversários (só dia e mês, nunca o ano), enquetes e notas de ausente
- Respostas automáticas e mensagens agendadas
- Cartões de boas-vindas para novos membros e mensagem quando alguém sai
- Contagem, mensagens fixas, cargos ao entrar, verificação, canais de contagem de membros e uma mensagem de
  estatísticas do bot que se atualiza sozinha

### Todo o resto

- Informações de usuários, servidores, cargos, avatares e banners, e perfis pessoais
- Jogos: adivinhe o número, adivinhe o Pokémon, digitação rápida, pedra papel tesoura e a bola 8 mágica
- `/perguntar`, uma central de ajuda que responde a partir de artigos escritos
- Qualquer comando pode ser desligado em um servidor, ou pelo dono do bot em todos
- Os menus de barra e as respostas comuns do bot em nove idiomas, seguindo o idioma do Discord de cada pessoa
- Avisos dos donos do bot, por exemplo quando um recurso cai; qualquer um pode dar um joinha, e só os donos veem quem

## No Discord

O bot desenha as próprias imagens.

<table>
<tr>
<td width="50%" align="center"><img alt="Um cartão de nível: avatar, nível 24, posição 3, barra de progresso até o próximo nível e bônus de XP de 1,5×" src="images/bot/rank-card.png"><br><sub><b>/rank</b>: nível, posição e progresso</sub></td>
<td width="50%" align="center"><img alt="Um cartão de boas-vindas: o avatar do novo membro sobre o fundo do servidor, com o número de membro" src="images/bot/welcome-card.png"><br><sub><b>Cartão de boas-vindas</b>, enviado quando alguém entra</sub></td>
</tr>
<tr>
<td align="center" valign="top"><img alt="O ranking de níveis: os dez primeiros com medalhas para os três primeiros e a sua linha destacada" src="images/bot/leaderboard.png"><br><sub><b>/ranking</b>: os dez primeiros, com a sua linha destacada</sub></td>
</tr>
</table>

## Barra e prefixo

Todo comando funciona dos dois jeitos:

```text
/banir usuario:@alguem motivo:spam
k!banir @alguem spam
```

O prefixo é `k!` a menos que o servidor troque, e maiúsculas não importam, então `K!ajuda` também funciona. `/prefixo`
mostra o prefixo do servidor, e quem tem **Gerenciar servidor** pode trocar ali, voltar para `k!` ou desligar os
comandos com prefixo para só funcionarem os de barra.

Muitos comandos também têm nomes curtos para o prefixo, como `k!lb` para `k!top`. [`commands.pt.md`](commands.pt.md)
lista eles ao lado de cada comando.

Alguns comandos de barra respondem só para você, o que o Discord mostra como "Só você pode ver esta mensagem". Uma
mensagem comum não consegue fazer isso, então a versão com prefixo responde no canal e apaga as duas mensagens depois
de 20 segundos, com contagem regressiva.

## Categorias de comandos

| Categoria     | O que tem nela                                                                                                           |
| ------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Moderação     | Banir, expulsar, silenciar, advertir, casos, banimento temporário, trancar, limpar, cargos e modo lento                  |
| Informações   | Info de usuário, servidor e cargo, perfis, ajuda, `/perguntar` e apagar meus dados                                       |
| Configurações | AutoMod, proteção contra raid, canal armadilha, registro de auditoria, respostas automáticas, agendamentos e boas-vindas |
| Comunidade    | Aniversários, enquetes, lembretes, ideias, destaques, voz temporária e mais                                              |
| Diversão      | Arte ASCII, tweets falsos, QI e outras brincadeiras                                                                      |
| Níveis        | Cartões de nível, o ranking de níveis e as configurações de níveis                                                                            |
| Feedback      | Sugestões e relatos de erro, enviados aos desenvolvedores do bot                                                         |
| Jogos         | Adivinhe o número, adivinhe o Pokémon, digitação rápida, pedra papel tesoura, bola 8                                     |
| Sorteios      | Começar, encerrar, refazer e apagar                                                                                      |
| Tickets       | Configurar, conferir e desligar tickets de suporte                                                                       |
| Dono          | Comandos que só os donos do bot podem usar                                                                               |

O Discord permite no máximo 100 comandos de barra por bot, então alguns, como `/jogo` e `/diversao`, guardam
muitos subcomandos sob um nome só.

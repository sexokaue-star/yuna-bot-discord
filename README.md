# 🖤 Kurova — bot de Discord (discord.js v14)

Visual black: cartões e painéis em preto, configurável por servidor e por usuário.

Bot com slash commands, botões, menu de cargos, embeds e moderação.

São 53 comandos públicos + `/dono` oculto (54 registrados).

## Comandos

| Comando | O que faz |
| --- | --- |
| `/ping` | Latência, tempo de resposta e status da database (só para quem usa) |
| `/ajuda` | Lista todos os comandos |
| `/avatar [usuário]` | Avatar de um usuário |
| `/userinfo [usuário]` | Informações de um usuário |
| `/servidor` | Informações do servidor |
| `/limpar <quantidade>` | Apaga mensagens (moderação) |
| `/kick <usuário> [motivo]` | Expulsa um membro, com confirmação (moderação) |
| `/ban <usuário> [motivo]` | Bane um membro, com confirmação e opção de apagar mensagens recentes (moderação) |
| `/warn aplicar/historico` | Advertências com histórico por servidor (moderação) |
| `/unban <id> [motivo]` | Desbane pelo ID do usuário (moderação) |
| `/lock [canal] [motivo]` | Tranca o canal para o @everyone (moderação) |
| `/unlock [canal]` | Destranca o canal e restaura as permissões (moderação) |
| `/tempban <usuário> [motivo]` | Bane por tempo determinado e desbane sozinho (moderação) |
| `/rank [usuário]` | Nível, XP e progresso |
| `/leaderboard` | Top 10 por nível/XP |
| `/saldo [usuário]` | Moedas de um usuário |
| `/daily` | Resgata 100 moedas por dia |
| `/semanal` | Resgata 700 moedas por semana |
| `/mensal` | Resgata 3.000 moedas por mês |
| `/trabalhar` | Ganha 50–150 moedas (1x por hora) |
| `/crime` | Golpe no jogo: ganha 50–300 ou paga multa e vai preso (1x por hora) |
| `/roubar <usuário>` | Tenta roubar 5–15% da carteira de alguém (1x a cada 2h) |
| `/roleta <valor> <cor>` | Aposta no vermelho/preto (2×) ou verde (14×) |
| `/pescar` | Pesca e vende um peixe (1x a cada 30min) |
| `/caçar` | Caça e vende um animal (1x a cada 30min) |
| `/minerar` | Minera e vende um minério (1x a cada 30min) |
| `/caixa` | Menu com 3 caixas: Comum 250 (prêmio 50–2.000), Rara 1.000 (300–8.000) e Lendária 5.000 (1.500–30.000) + XP; 1 caixa a cada 6h, com botão de lembrete |
| `/rep <usuário>` | Dá +1 de reputação pra alguém (1x por dia) |
| `/afk [motivo] [tempo]` | Marca você como ausente neste servidor; quem mencionar você recebe um aviso |
| `/apostar <valor>` | 50% de chance de dobrar as moedas |
| `/transferir <usuário> <valor>` | Envia moedas pra outro usuário |
| `/top` | Top 10 mais ricos |
| `/config` | Central de configurações em 8 seções: boas-vindas, logs, transferências e mais (admin) |
| `/autorole` | Cargos automáticos para quem entra no servidor (admin) |
| `/cblock` | Bloqueio de comandos fora dos canais/categorias permitidos (admin) |
| `/investir` | Bolsa da Kurova: comprar e vender cotas com moedas da carteira |
| `/loja` | Loja por categorias com vitrine: temas, banners, decorações, personalizados, presets, inventário e ração do pet |
| `/pet` | Adotar e cuidar de um pet (ração comprada na /loja; dá pra equipar no /perfil) |
| `/antiraid` | Proteção contra raids: idade mínima da conta, entradas por minuto e menções em massa (admin) |
| `/missoes` | 3 missões diárias com recompensa em moedas + XP |
| `/casar <usuário>` | Pedir alguém em casamento (1.000 moedas se aceitar) |
| `/divorciar` | Encerrar o casamento atual |
| `/cla` | Criar/entrar em clã, tesouro comum e ranking de clãs |
| `/pd` | PD/Lady do servidor: cargo configurável para quem tem permissão |
| `/ticket` | Tickets de atendimento configuráveis: painel público com banner e botão por categoria (emoji e cor editáveis), equipe, limite, textos e transcrição (admin) |
| `/painel` | Mensagens formatadas do servidor enviadas pela Kurova: boas-vindas, regras, novidades e suporte, com banner, botões e textos editáveis (admin) |

**Níveis:** cada mensagem dá 15–25 XP (com cooldown de 60s). Subir de nível precisa de 100 XP × nível atual. Quando alguém sobe de nível, o bot avisa no canal.

**Boas-vindas:** quando alguém entra, o bot manda um embed no canal do sistema ou no canal definido em `/config` → Boas-vindas.

**Economia:** o banco rende 1% ao dia sobre o saldo do início do dia (teto de 500/dia), creditado na primeira interação do dia. Moedas salvas em `data/economia.json`, níveis em `data/levels.json`. Pra zerar tudo, é só apagar os arquivos da pasta `data/` com o bot desligado.

Também tem: menu de cargos (select menu) e embeds — tudo em `src/index.js`.

## Como rodar

1. Crie o bot no [Portal de Desenvolvedor do Discord](https://discord.com/developers/applications) → **New Application** → **Bot** → **Reset Token** (copie o token) → ative as intents **Server Members** e **Message Content**.
2. Copie o **Application ID** (CLIENT_ID) e o **ID do servidor** (GUILD_ID — ative o Modo Desenvolvedor no Discord, clique com o botão direito no servidor → Copiar ID).
3. Convide o bot: no portal → **OAuth2 → URL Generator** → marque `bot` + `applications.commands` e as permissões que quiser → abra o link gerado.
4. Preencha o `.env` com `DISCORD_TOKEN`, `CLIENT_ID` e `GUILD_ID`.
5. Instale e rode:

```bash
npm install
npm run deploy   # registra os slash commands (com GUILD_ID aparece na hora)
npm start        # liga o bot
```

## Estrutura

```
.
├── .env            # seus segredos (nunca compartilhe!)
├── .env.example    # modelo do .env
├── package.json
├── data/           # banco de dados (JSON, criado sozinho)
│   ├── levels.json    # XP e níveis
│   ├── economia.json  # moedas
│   └── config.json    # config por servidor
└── src/
    ├── index.js              # cliente, carrega comandos e eventos
    ├── deploy-commands.js    # registra os slash commands
    ├── commands/             # um arquivo por comando, por pasta
    │   ├── geral/            # ping, ajuda, avatar, userinfo, servidor
    │   ├── moderacao/        # limpar, kick, ban, configurar
    │   ├── economia/         # saldo, daily, trabalhar, apostar, transferir, top
    │   └── niveis/           # rank, leaderboard
    ├── events/               # um arquivo por evento
    │   ├── ready.js              # bot logado
    │   ├── messageCreate.js      # XP por mensagem
    │   ├── guildMemberAdd.js     # boas-vindas
    │   └── interactionCreate.js  # slash, botões, modal, menus
    ├── database/             # banco de dados
    │   ├── db.js             # ler/escrever JSON
    │   ├── levels.js         # XP e níveis
    │   ├── economy.js        # moedas
    │   └── config.js         # config por servidor
    └── utils/
        └── embeds.js         # botões e menus reutilizáveis
```

## Adicionar um comando novo

Crie um arquivo em `src/commands/<categoria>/nome.js` seguindo o modelo de `ping.js`, depois rode `npm run deploy` de novo.

## Adicionar um evento novo

Crie um arquivo em `src/events/nome.js` exportando `{ name, once, execute }` — o `index.js` carrega sozinho.

## ⚠️ Segurança

- Nunca mande o token no chat nem suba o `.env` pro GitHub (já está no `.gitignore`).
- Se o token vazar, gere um novo no portal (**Reset Token**).

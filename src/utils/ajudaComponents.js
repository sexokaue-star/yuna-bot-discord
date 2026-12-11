// Central de ajuda da Kurova — container Components V2 no estilo do
// /ajuda da Zany (pedido do Vitor, 2026-12-11), com a diferença que
// ele pediu: container V2 com accent na cor do painel do servidor
// (padrão preto 0x111111; em DM, preto) — nada de borda roxa.
//
// Telas (o parâmetro `vista` de containerAjuda):
//   null              → hub: saudação, primeira vez, como usar um
//                       comando, lista completa e menu de categorias.
//   'primeiros-passos'→ tour rápido de primeiros passos.
//   <categoria>       → lista os comandos da categoria (4 categorias
//                       reais: Economia, Níveis, Geral, Moderação).
//   <comando>         → detalhe do comando: descrição, como usar,
//                       opções e subcomandos reais (lidos do
//                       SlashCommandBuilder do próprio comando, nada
//                       inventado), cooldown e nota verificada.
//
// Navegação — CONTRATO COM src/events/interactionCreate.js (que NÃO
// pode ser mudado daqui):
//   - O menu é sempre `menu_ajuda`. O handler só aceita valores que
//     existem em CATEGORIAS, por isso os 27 nomes de comando também
//     são chaves de CATEGORIAS (tipo 'comando'); a vista de detalhe
//     usa o nome do comando, SEM ':', porque o handler de Atualizar
//     lê só resto[0] do customId (um ':' a mais quebraria a volta).
//   - Os botões são os mesmos de antes: btn_ajuda_voltar (volta ao
//     hub), btn_ajuda_atualizar:<vista> e btn_ajuda_fechar.
//   - O executor viaja no customId (menu_ajuda:<executorId>,
//     btn_ajuda_voltar:<executorId>,
//     btn_ajuda_atualizar:<vista>:<executorId>,
//     btn_ajuda_fechar:<executorId>), no padrão da /loja: só o
//     executor navega; outro usuário recebe rejeição efêmera em
//     interactionCreate.js. Painéis antigos (sem executor no
//     customId) continuam sem restrição, porque não há como saber
//     quem abriu. Sem executor (usuario sem id, ex.: testes), o
//     customId sai no formato antigo, sem sufixo.
//
// Regras V2 seguidas aqui: Section sempre com acessório (miniatura
// do avatar da Kurova); container com no máximo 10 componentes;
// nenhuma edição usa o campo legado `content`; descrições de comando
// começam com emoji Unicode (vêm do próprio comando) e, dentro dos
// painéis, emojis personalizados via emojiText()/emojiOption() com
// nomes que existem em src/utils/emojis.js.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { emojiText, emojiOption } = require('./emojis');
const { nomeMoeda, getCorPainel } = require('../database/config');
const { COOLDOWN_MS } = require('./cooldowns');

// Página pública da Kurova (lista completa de comandos). Não existe
// servidor de suporte — não inventar um aqui.
const URL_PAGINA_PUBLICA = 'https://muse.ai/s/pagina-da-yuna-wq6xjx0fzz1xim/BCj06an_7RHt6WOIzELo-IYDGgXv3hvSYU8y5FIwAZM';
const VISTA_PRIMEIROS_PASSOS = 'primeiros-passos';

// Nome da moeda do servidor, para os textos do painel não fixarem
// "moedas" quando o servidor renomeou a moeda (/config → Personalização).
// Sem guild (DM ou testes), volta o padrão "moedas".
function moedaDaGuild(guildId) {
  return nomeMoeda(guildId);
}

// Troca "moedas"/"Moedas" no texto pelo nome configurado da moeda,
// mantendo a maiúscula inicial quando o original tinha.
function comMoeda(texto, moeda) {
  if (!texto || moeda === 'moedas') return texto;
  return texto.replace(/\b[Mm]oedas\b/g, (m) =>
    m[0] === 'M' ? moeda[0].toUpperCase() + moeda.slice(1) : moeda,
  );
}

// Os comandos reais do bot (verificado contra src/commands/*/*.js).
// /inventario e /banner NÃO existem mais — estão dentro de /loja.
// Comando novo entra aqui com categoria, exemplo, detalhe e emoji;
// sem entrada em CATEGORIA_DO_COMANDO ele cai em Geral e nunca some.
const COMANDOS_ESPERADOS = [
  'ajuda', 'apostar', 'avatar', 'ban', 'bio', 'clear', 'config',
  'daily', 'depositar', 'enquete', 'extrato', 'kick', 'leaderboard',
  'loja', 'perfil', 'ping', 'rank', 'sacar', 'saldo', 'serverinfo',
  'solicitar', 'sugerir', 'top', 'trabalhar', 'trabalhos', 'transferir',
  'userinfo',
];

// Categoria de cada comando — as 4 categorias reais do bot (pastas
// de src/commands: economia 12, niveis 2, geral 9, moderacao 4).
// O resto (nome, descrição, exemplo) é puxado ao vivo de
// client.commands — comando novo sem entrada aqui cai em Geral e
// nunca some do painel.
const CATEGORIA_DO_COMANDO = {
  ajuda: 'geral',
  ping: 'geral',
  serverinfo: 'geral',
  sugerir: 'geral',
  enquete: 'geral',
  avatar: 'geral',
  userinfo: 'geral',
  perfil: 'geral',
  bio: 'geral',
  ban: 'moderacao',
  config: 'moderacao',
  kick: 'moderacao',
  clear: 'moderacao',
  apostar: 'economia',
  daily: 'economia',
  depositar: 'economia',
  extrato: 'economia',
  sacar: 'economia',
  saldo: 'economia',
  solicitar: 'economia',
  top: 'economia',
  trabalhar: 'economia',
  trabalhos: 'economia',
  transferir: 'economia',
  loja: 'economia',
  leaderboard: 'niveis',
  rank: 'niveis',
};

// Emoji personalizado (nome em src/utils/emojis.js) de cada comando,
// usado nos menus de detalhe. Nenhum nome aqui é inventado.
const EMOJI_DO_COMANDO = {
  ajuda: 'robo',
  ping: 'raquete',
  serverinfo: 'mundo',
  sugerir: 'lampada',
  enquete: 'grafico',
  avatar: 'quadro',
  userinfo: 'usuario',
  ban: 'martelo',
  config: 'engrenagem',
  kick: 'bota',
  clear: 'vassoura',
  apostar: 'espada',
  daily: 'calendario',
  depositar: 'banco',
  extrato: 'lista',
  sacar: 'dinheiro',
  saldo: 'moeda',
  solicitar: 'msg',
  top: 'trofeu',
  trabalhar: 'maleta',
  trabalhos: 'caixa',
  transferir: 'moeda',
  loja: 'presente',
  leaderboard: 'coroa',
  rank: 'estrela',
  perfil: 'sorriso',
  bio: 'msg',
};

const CATEGORIAS = {
  economia: { tipo: 'categoria', label: 'Economia', emoji: 'moeda', descricao: 'Banco, daily, trabalhos, loja e transferências' },
  niveis: { tipo: 'categoria', label: 'Níveis', emoji: 'estrela', descricao: 'Nível e XP separados em cada servidor' },
  geral: { tipo: 'categoria', label: 'Geral', emoji: 'lista', descricao: 'Perfil, avatar, enquetes e utilidades' },
  moderacao: { tipo: 'categoria', label: 'Moderação', emoji: 'escudo', descricao: 'Ban, kick, clear e a central /config' },
};

// Vista de detalhe por comando: o nome do comando é chave de CATEGORIAS
// para o handler de interactionCreate.js aceitar o valor do menu e da
// Atualizar. O menu do hub e o resumo só listam tipo 'categoria'.
for (const nome of COMANDOS_ESPERADOS) {
  CATEGORIAS[nome] = { tipo: 'comando', categoria: CATEGORIA_DO_COMANDO[nome] ?? 'geral' };
}

function ehCategoria(valor) {
  return CATEGORIAS[valor]?.tipo === 'categoria';
}

function ehComando(valor) {
  return CATEGORIAS[valor]?.tipo === 'comando';
}

// Exemplo real de uso de cada comando — todas as opções do exemplo
// existem no comando, nada inventado.
const EXEMPLOS = {
  ajuda: '/ajuda',
  ping: '/ping',
  serverinfo: '/serverinfo',
  sugerir: '/sugerir',
  enquete: '/enquete pergunta:Qual o melhor jogo? opcao1:Minecraft opcao2:Roblox',
  avatar: '/avatar usuario:@Kurova',
  userinfo: '/userinfo usuario:@Kurova',
  ban: '/ban usuario:@alguém motivo:Quebrou as regras',
  config: '/config',
  kick: '/kick usuario:@alguém motivo:Spam',
  clear: '/clear quantidade:10',
  apostar: '/apostar duelo adversario:@alguém',
  daily: '/daily',
  depositar: '/depositar valor:500',
  extrato: '/extrato tipo:enviadas periodo:7dias',
  sacar: '/sacar valor:500',
  saldo: '/saldo usuario:@Kurova',
  solicitar: '/solicitar usuario:@alguém valor:100',
  top: '/top',
  trabalhar: '/trabalhar',
  trabalhos: '/trabalhos',
  transferir: '/transferir usuario:@alguém valor:100',
  loja: '/loja',
  leaderboard: '/leaderboard',
  rank: '/rank usuario:@Kurova',
  perfil: '/perfil usuario:@Kurova',
  bio: '/bio definir texto:Olá!',
};

// Nota curta por comando, só com fatos verificados no código do comando
// (ou do sistema que ele usa). Nada aqui é inventado.
const DETALHES = {
  ajuda: 'Esta central de ajuda. Escolha uma categoria no menu ou use /ajuda comando:<nome> para ver o detalhe de um comando.',
  ping: 'Mostra a latência da Kurova.',
  serverinfo: 'Informações do servidor.',
  sugerir: 'Envia uma sugestão para a Kurova.',
  enquete: 'Enquete com 2 opções; os membros votam reagindo com o emoji de cada opção.',
  avatar: 'Mostra avatar, banner e informações públicas; navega no mesmo painel.',
  userinfo: 'Informações completas. "Entrou no servidor em" só aparece quando a pessoa está no servidor.',
  perfil: 'Cartão PNG com banner, bio, moedas (carteira + banco), nível e XP do servidor, sequência do daily e mensagens. A cor de fundo vem da /loja.',
  bio: 'A frase aparece no /perfil. Máximo de 100 caracteres, sem menções em massa nem links. /bio remover volta à frase padrão.',
  ban: 'Bane o membro do servidor. O motivo é opcional.',
  config: 'Central única de configurações do servidor: 9 seções (Boas-vindas, Despedidas, Logs, Moderação, Cargos automáticos, Avisos e automações, Personalização, Transferências, Configurações gerais). Boas-vindas, logs, avisos e automações, nome da moeda e limites de transferências são configurados aqui, em containers com menus. Só para administradores ou quem tem Gerenciar Servidor.',
  kick: 'Expulsa o membro do servidor. O motivo é opcional.',
  clear: 'Apaga de 1 a 500 mensagens do canal; pode filtrar por usuário.',
  apostar: 'Arena: duelos de 5 perguntas, campeonatos, ranking e conquistas. Recompensas em XP — sem moedas. Categorias: Conhecimentos gerais, Matemática, História, Geografia, Ciências, Tecnologia, Cultura pop, Português. Dificuldades: Fácil, Médio, Difícil.',
  daily: '+100 moedas e +15–25 XP. A sequência continua se resgatar em até 48h e dá +5% a cada 3º dia. O botão Definir lembrete avisa neste canal.',
  depositar: 'Moedas da carteira vão para o banco. Moedas no banco não entram em transferências; saque com /sacar para usá-las.',
  extrato: 'Extrato de transferências neste servidor, com filtros de tipo e período.',
  sacar: 'Moedas do banco voltam para a carteira.',
  saldo: 'Cartão com carteira, banco e total.',
  solicitar: 'O pedido expira em 24h; quem recebe aceita ou recusa.',
  top: 'Top 10 mais ricos do servidor, em imagem PNG com paginação.',
  trabalhar: 'Cooldown de 1h por servidor, compartilhado entre as profissões. A profissão é escolhida em /trabalhos e algumas exigem nível.',
  trabalhos: 'Profissões: Organizador de Estoque (nível 0), Atendente (nível 5), Cozinheiro (nível 10), Mecânico (nível 15), Programador (nível 20), Gerente (nível 30), Empresário (nível 50).',
  transferir: 'Confirmação antes de enviar, moedas saem da carteira. O banco não entra em transferências.',
  loja: 'Hub único: Comprar temas, Meu inventário, Banner personalizado e Cor de fundo. Temas: Padrão (grátis), Noturno 500, Céu Roxo 800, Dourado 1200, Oceano 1500 moedas. Banner: 150 moedas por mudança, cooldown de 1h. Cor de fundo: grátis, cooldown de 5 min.',
  leaderboard: 'Top 10 do servidor por nível e XP, em imagem PNG com paginação. O XP é por servidor.',
  rank: 'Cartão de nível com XP, progresso e posição no ranking do servidor.',
};

function comandosDaCategoria(client, categoria) {
  return [...client.commands.values()]
    .filter((cmd) => (CATEGORIA_DO_COMANDO[cmd.data.name] ?? 'geral') === categoria)
    .sort((a, b) => a.data.name.localeCompare(b.data.name));
}

// Tira o emoji Unicode inicial da descrição do comando (o menu já tem
// o emoji personalizado como ícone da opção).
function descricaoLimpa(descricao) {
  return String(descricao ?? '').replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '').trim();
}

function menuCategorias(selecionada, executorId, moeda = 'moedas') {
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`menu_ajuda${executorId ? `:${executorId}` : ''}`)
    .setPlaceholder('Escolha uma categoria de comandos')
    .addOptions(
      Object.entries(CATEGORIAS)
        .filter(([, cat]) => cat.tipo === 'categoria')
        .map(([valor, cat]) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(cat.label)
            .setValue(valor)
            .setDescription(comMoeda(cat.descricao, moeda))
            .setEmoji(emojiOption(cat.emoji))
            .setDefault(valor === selecionada),
        ),
    );
  return new ActionRowBuilder().addComponents(menu);
}

// Menu de comandos de uma categoria (usado na vista da categoria e na
// de detalhe, para trocar de comando sem voltar ao hub). O valor é o
// nome do comando — o handler aceita porque o nome é chave de
// CATEGORIAS. Máximo de 25 opções: a maior categoria (Economia) tem 12.
function menuComandos(client, categoria, selecionado, executorId) {
  const comandos = comandosDaCategoria(client, categoria);
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`menu_ajuda${executorId ? `:${executorId}` : ''}`)
    .setPlaceholder('Escolha um comando para ver detalhes')
    .addOptions(
      comandos.map((cmd) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(`/${cmd.data.name}`)
          .setValue(cmd.data.name)
          .setDescription(descricaoLimpa(cmd.data.description).slice(0, 100))
          .setEmoji(emojiOption(EMOJI_DO_COMANDO[cmd.data.name] ?? 'robo'))
          .setDefault(cmd.data.name === selecionado),
      ),
    );
  return new ActionRowBuilder().addComponents(menu);
}

// Botões do painel: Começar agora (verde) e Ver no site (link para
// a página pública), mais a navegação de sempre — Voltar fora do hub, Atualizar (o customId carrega a
// vista: menu, categoria, comando ou primeiros-passos) e Fechar.
// Máximo de 5 botões por linha.
function botoesAjuda(vista, executorId) {
  const suf = executorId ? `:${executorId}` : '';
  const row = new ActionRowBuilder();
  if (vista) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_ajuda_voltar${suf}`)
        .setLabel('Voltar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('seta_esq')),
    );
  }
  if (vista !== VISTA_PRIMEIROS_PASSOS) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_ajuda_passos${suf}`)
        .setLabel('Começar agora')
        .setStyle(ButtonStyle.Success)
        .setEmoji(emojiOption('ola')),
    );
  }
  row.addComponents(
    new ButtonBuilder()
      .setLabel('Ver no site')
      .setStyle(ButtonStyle.Link)
      .setURL(URL_PAGINA_PUBLICA)
      .setEmoji(emojiOption('mundo')),
    new ButtonBuilder()
      .setCustomId(`btn_ajuda_atualizar:${vista ?? 'menu'}${suf}`)
      .setLabel('Atualizar')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('atualizar')),
    new ButtonBuilder()
      .setCustomId(`btn_ajuda_fechar${suf}`)
      .setLabel('Fechar')
      .setStyle(ButtonStyle.Danger)
      .setEmoji(emojiOption('status_off')),
  );
  return row;
}

function rodapeAjuda(usuario) {
  const quem = usuario?.id
    ? `<@${usuario.id}>`
    : (usuario?.displayName ?? usuario?.username ?? null);
  return new TextDisplayBuilder().setContent(
    quem ? `-# Comando executado por: ${quem}` : '-# Kurova • Central de ajuda',
  );
}

// Container com o accent da cor do painel do servidor (padrão preto
// 0x111111; sem guild/DM, getCorPainel devolve o padrão).
function novoContainerAjuda(guildId) {
  return new ContainerBuilder().setAccentColor(getCorPainel(guildId ?? null));
}

function cabecalho(container, client, titulo, subtitulo) {
  const avatar = client.user.displayAvatarURL({ size: 128 });
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(titulo),
        new TextDisplayBuilder().setContent(subtitulo),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatar)),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
}

function containerHub(client, usuario, guildId) {
  const container = novoContainerAjuda(guildId);
  const total = client.commands.size;
  const moeda = moedaDaGuild(guildId);
  const mencao = usuario?.id ? `<@${usuario.id}>` : 'por aqui';
  cabecalho(
    container,
    client,
    `## ${emojiText('robo')} Ajuda - Kurova`,
    `Oi, ${mencao}. Sou a Kurova — meus **${total} comandos** estão divididos em **4 categorias**. Escolha uma no menu para ver o que cada comando faz.`,
  );
  // Bloco diferencial da Kurova (não existe no modelo de inspiração):
  // tudo configurável por servidor e por usuário.
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `${emojiText('engrenagem')} **Do seu jeito, em cada servidor**\n` +
      'Boas-vindas, logs, automod, nome da moeda, cor dos painéis e até o XP ligado ou desligado: cada servidor ajusta a Kurova no **/config**, e cada usuário personaliza o próprio perfil na **/loja**. Nada fica preso a um servidor só.',
    ),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `${emojiText('ola')} **Novo por aqui?**\n` +
      'O botão **Começar agora** mostra o caminho curto: pegar as primeiras moedas, montar o perfil e, para administradores, deixar o servidor pronto.',
    ),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `${emojiText('lampada')} **Usando os comandos**\n` +
      'Digite **/** no chat e escolha o comando na lista que o Discord mostra. Opção **obrigatória** precisa ser preenchida; opção **opcional** você usa só se quiser mudar o comportamento padrão.\n' +
      '-# Quer o detalhe de um comando específico? Use `/ajuda comando:daily`.',
    ),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `${emojiText('mundo')} **Fora do Discord também**\n` +
      'A lista completa de comandos está na página pública da Kurova, no botão **Ver no site** abaixo. Ficou alguma dúvida dentro do servidor? Chame um administrador.',
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(menuCategorias(null, usuario?.id, moeda));
  container.addActionRowComponents(botoesAjuda(null, usuario?.id));
  container.addTextDisplayComponents(rodapeAjuda(usuario));
  return container;
}

function containerPrimeirosPassos(client, usuario, guildId) {
  const container = novoContainerAjuda(guildId);
  const moeda = moedaDaGuild(guildId);
  cabecalho(
    container,
    client,
    `## ${emojiText('ola')} Ajuda - Começar agora`,
    'O caminho curto para usar a Kurova sem se perder.',
  );
  const passos = [
    `**1. ${comMoeda('Pegue suas primeiras moedas', moeda)}** — \`/daily\` entrega a recompensa do dia e começa sua sequência.`,
    '**2. Escolha um trabalho** — veja as profissões em `/trabalhos` e ganhe com `/trabalhar`.',
    '**3. Monte seu perfil** — `/perfil` mostra seu cartão; temas, banner e cor de fundo ficam na `/loja`, e a frase do perfil muda com `/bio`.',
    '**4. Suba de nível** — conversar no servidor rende XP; acompanhe em `/rank` e compare em `/leaderboard`. O XP é separado em cada servidor.',
    '**5. Desafie alguém** — `/apostar duelo` abre um duelo de perguntas da Arena, sem apostar moedas.',
    '**6. Administra o servidor?** — `/config` concentra boas-vindas, logs, automod, cargos automáticos e o restante das configurações, tudo por servidor.',
  ];
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(passos.join('\n\n')),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent('-# Voltando, o menu de categorias mostra todos os comandos com exemplo de uso.'),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(menuCategorias(null, usuario?.id, moeda));
  container.addActionRowComponents(botoesAjuda(VISTA_PRIMEIROS_PASSOS, usuario?.id));
  container.addTextDisplayComponents(rodapeAjuda(usuario));
  return container;
}

function containerCategoria(client, categoria, usuario, guildId) {
  const container = novoContainerAjuda(guildId);
  const cat = CATEGORIAS[categoria];
  const comandos = comandosDaCategoria(client, categoria);
  const moeda = moedaDaGuild(guildId);
  cabecalho(
    container,
    client,
    `## ${emojiText(cat.emoji)} Ajuda - ${cat.label}`,
    `${comMoeda(cat.descricao, moeda)} — **${comandos.length}** ${comandos.length === 1 ? 'comando' : 'comandos'}`,
  );
  const texto = comandos
    .map((cmd) => `**/${cmd.data.name}** — ${descricaoLimpa(cmd.data.description)}\n-# Exemplo: \`${EXEMPLOS[cmd.data.name] ?? `/${cmd.data.name}`}\``)
    .join('\n\n');
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(texto || 'Nenhum comando nesta categoria.'),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent('-# Escolha um comando no menu abaixo para ver descrição completa, opções e exemplo.'),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(menuComandos(client, categoria, null, usuario?.id));
  container.addActionRowComponents(botoesAjuda(categoria, usuario?.id));
  container.addTextDisplayComponents(rodapeAjuda(usuario));
  return container;
}

// Linhas de opções/subcomandos lidas do SlashCommandBuilder real do
// comando (toJSON): subcomando vira `/cmd sub` com as opções dele;
// opção vira `nome (obrigatório/opcional)` com as escolhas, quando há.
function linhasOpcoes(cmd) {
  const json = cmd.data.toJSON();
  const opcoes = json.options ?? [];
  if (opcoes.length === 0) return null;
  const linhas = [];
  const tipoOpcao = (o) => {
    if (o.required) return 'obrigatório';
    return 'opcional';
  };
  const formatarOpcao = (o) => {
    const escolhas = (o.choices ?? []).map((c) => c.name).join(', ');
    return `\`${o.name}\` (${tipoOpcao(o)}) — ${o.description}${escolhas ? ` (${escolhas})` : ''}`;
  };
  for (const o of opcoes) {
    if (o.type === 1) {
      linhas.push(`• \`/${json.name} ${o.name}\` — ${o.description}`);
      for (const sub of o.options ?? []) {
        linhas.push(`  ◦ ${formatarOpcao(sub)}`);
      }
    } else if (o.type === 2) {
      linhas.push(`• \`${o.name}\` — ${o.description}`);
    } else {
      linhas.push(`• ${formatarOpcao(o)}`);
    }
  }
  return linhas.join('\n');
}

function containerDetalheComando(client, nome, usuario, guildId) {
  const container = novoContainerAjuda(guildId);
  const cmd = client.commands.get(nome);
  if (!cmd) return containerComandoNaoEncontrado(client, nome, usuario, guildId);
  const cat = CATEGORIAS[CATEGORIA_DO_COMANDO[nome] ?? 'geral'];
  const emoji = EMOJI_DO_COMANDO[nome] ?? 'robo';
  const moeda = moedaDaGuild(guildId);
  cabecalho(
    container,
    client,
    `## ${emojiText(emoji)} Ajuda - /${nome}`,
    descricaoLimpa(cmd.data.description),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**Categoria:** ${cat.label}\n**Como usar:** \`${EXEMPLOS[nome] ?? `/${nome}`}\`\n**Cooldown:** ${COOLDOWN_MS / 1000}s entre usos do mesmo comando`,
    ),
  );
  const opcoes = linhasOpcoes(cmd);
  if (opcoes) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`**Opções:**\n${opcoes}`),
    );
  }
  if (DETALHES[nome]) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(comMoeda(DETALHES[nome], moeda)),
    );
  }
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    menuComandos(client, CATEGORIA_DO_COMANDO[nome] ?? 'geral', nome, usuario?.id),
  );
  container.addActionRowComponents(botoesAjuda(nome, usuario?.id));
  container.addTextDisplayComponents(rodapeAjuda(usuario));
  return container;
}

// Aviso formal para /ajuda comando:<nome> com nome que não existe.
function containerComandoNaoEncontrado(client, nome, usuario, guildId) {
  const container = novoContainerAjuda(guildId);
  const moeda = moedaDaGuild(guildId);
  cabecalho(
    container,
    client,
    `## ${emojiText('status_off')} Ajuda - Kurova`,
    `Não encontrei nenhum comando chamado **/${nome}**. Confira o nome ou escolha uma categoria no menu abaixo.`,
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent('-# Exemplo de uso: `/ajuda comando:daily`.'),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(menuCategorias(null, usuario?.id, moeda));
  container.addActionRowComponents(botoesAjuda(null, usuario?.id));
  container.addTextDisplayComponents(rodapeAjuda(usuario));
  return container;
}

function containerAjuda(client, vista = null, usuario = null, guildId = null) {
  if (vista === VISTA_PRIMEIROS_PASSOS) return containerPrimeirosPassos(client, usuario, guildId);
  if (vista && ehComando(vista)) return containerDetalheComando(client, vista, usuario, guildId);
  if (vista && ehCategoria(vista)) return containerCategoria(client, vista, usuario, guildId);
  return containerHub(client, usuario, guildId);
}

module.exports = {
  CATEGORIAS,
  CATEGORIA_DO_COMANDO,
  COMANDOS_ESPERADOS,
  DETALHES,
  EMOJI_DO_COMANDO,
  EXEMPLOS,
  URL_PAGINA_PUBLICA,
  VISTA_PRIMEIROS_PASSOS,
  containerAjuda,
  containerCategoria,
  containerComandoNaoEncontrado,
  containerDetalheComando,
  containerHub,
  containerPrimeirosPassos,
  menuCategorias,
  menuComandos,
  botoesAjuda,
  comandosDaCategoria,
};

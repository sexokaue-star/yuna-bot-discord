// Central de ajuda da Yuna — hub em Components V2, SEM acento roxo
// (regra vigente do /ajuda: nunca roxo aqui, então o container NÃO
// usa setAccentColor).
//
// Telas (o parâmetro `vista` de containerAjuda):
//   null        → hub: resumo das 7 categorias + contadores.
//   <categoria> → lista os comandos da categoria, com descrição real
//                 e exemplo real de uso de cada um.
//   <comando>   → detalhe do comando: descrição, como usar, opções e
//                 subcomandos reais (lidos do SlashCommandBuilder do
//                 próprio comando, nada inventado) + nota verificada.
//
// Navegação — CONTRATO COM src/events/interactionCreate.js (que NÃO
// pode ser mudado daqui):
//   - O menu é sempre `menu_ajuda`. O handler só aceita valores que
//     existem em CATEGORIAS, por isso os 29 nomes de comando também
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
// do avatar da Yuna); container com no máximo 10 componentes;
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
const { nomeMoeda } = require('../database/config');

// Nome da moeda do servidor, para os textos do painel não fixarem
// "moedas" quando o servidor renomeou a moeda (/configurar moeda).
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
  'ajuda', 'apostar', 'avatar', 'ban', 'bio', 'clear', 'config', 'configurar',
  'daily', 'depositar', 'enquete', 'extrato', 'kick', 'leaderboard',
  'logs', 'loja', 'perfil', 'ping', 'rank', 'sacar', 'saldo', 'serverinfo',
  'solicitar', 'sugerir', 'top', 'trabalhar', 'trabalhos', 'transferir',
  'userinfo',
];

// Categoria de cada comando. O resto (nome, descrição, exemplo) é puxado
// ao vivo de client.commands — comando novo sem entrada aqui cai em Geral
// e nunca some do painel.
const CATEGORIA_DO_COMANDO = {
  ajuda: 'sistema',
  ping: 'sistema',
  serverinfo: 'geral',
  sugerir: 'geral',
  enquete: 'diversao',
  avatar: 'utilidades',
  userinfo: 'utilidades',
  ban: 'moderacao',
  config: 'moderacao',
  configurar: 'moderacao',
  kick: 'moderacao',
  clear: 'moderacao',
  logs: 'moderacao',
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
  perfil: 'utilidades',
  bio: 'utilidades',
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
  configurar: 'engrenagem',
  kick: 'bota',
  clear: 'vassoura',
  logs: 'lista',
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
  geral: { tipo: 'categoria', label: 'Geral', emoji: 'lista', descricao: 'Comandos do dia a dia no servidor' },
  moderacao: { tipo: 'categoria', label: 'Moderação', emoji: 'escudo', descricao: 'Ferramentas para a staff' },
  economia: { tipo: 'categoria', label: 'Economia', emoji: 'moeda', descricao: 'Moedas, daily, banco e apostas' },
  niveis: { tipo: 'categoria', label: 'Níveis', emoji: 'estrela', descricao: 'XP, rank e leaderboard' },
  diversao: { tipo: 'categoria', label: 'Diversão', emoji: 'controle', descricao: 'Para animar o servidor' },
  utilidades: { tipo: 'categoria', label: 'Utilidades', emoji: 'engrenagem', descricao: 'Ferramentas úteis sobre usuários' },
  sistema: { tipo: 'categoria', label: 'Sistema', emoji: 'robo', descricao: 'Sobre a Yuna e seu status' },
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
  avatar: '/avatar usuario:@Yuna',
  userinfo: '/userinfo usuario:@Yuna',
  ban: '/ban usuario:@alguém motivo:Quebrou as regras',
  config: '/config',
  configurar: '/configurar boas-vindas',
  kick: '/kick usuario:@alguém motivo:Spam',
  clear: '/clear quantidade:10',
  logs: '/logs status',
  apostar: '/apostar duelo adversario:@alguém',
  daily: '/daily',
  depositar: '/depositar valor:500',
  extrato: '/extrato tipo:enviadas periodo:7dias',
  sacar: '/sacar valor:500',
  saldo: '/saldo usuario:@Yuna',
  solicitar: '/solicitar usuario:@Yuna valor:100',
  top: '/top',
  trabalhar: '/trabalhar',
  trabalhos: '/trabalhos',
  transferir: '/transferir usuario:@Yuna valor:100',
  loja: '/loja',
  leaderboard: '/leaderboard',
  rank: '/rank usuario:@Yuna',
  perfil: '/perfil usuario:@Yuna',
  bio: '/bio definir texto:Olá!',
};

// Nota curta por comando, só com fatos verificados no código do comando
// (ou do sistema que ele usa). Nada aqui é inventado.
const DETALHES = {
  ajuda: 'Esta central de ajuda. Escolhe uma categoria e depois um comando para ver como usar.',
  ping: 'Mostra a latência da Yuna.',
  serverinfo: 'Informações do servidor.',
  sugerir: 'Envia uma sugestão para a Yuna.',
  enquete: 'Enquete com 2 opções; o pessoal vota com as reações 1️⃣ e 2️⃣.',
  avatar: 'Mostra avatar, banner e informações públicas; navega no mesmo painel.',
  userinfo: 'Informações completas. "Entrou no servidor em" só aparece quando a pessoa está no servidor.',
  perfil: 'Cartão PNG com banner, bio, moedas (carteira + banco), nível e XP do servidor, sequência do daily e mensagens. A cor de fundo vem da /loja.',
  bio: 'A frase aparece no /perfil. Máximo de 100 caracteres, sem menções em massa nem links. /bio remover volta à frase padrão.',
  ban: 'Bane o membro do servidor. O motivo é opcional.',
  config: 'Central de configurações do servidor: 10 seções (Boas-vindas, Despedidas, Logs, Moderação, Cargos automáticos, Eventos, Automações, Personalização, Notificações, Configurações gerais). Só para administradores ou quem tem Gerenciar Servidor.',
  kick: 'Expulsa o membro do servidor. O motivo é opcional.',
  clear: 'Apaga de 1 a 500 mensagens do canal; pode filtrar por usuário.',
  logs: 'Central de logs: configurar abre o painel de categorias e canais; testar envia um log de teste; status mostra o estado e as permissões; historico mostra os últimos registros; resetar volta tudo para desligado.',
  configurar: 'boas-vindas abre o painel de boas-vindas; moeda muda o nome da moeda neste servidor; yunapay ajusta os limites do Yuna Pay neste servidor (mínimo, máximo, limite diário, máx. transferências por dia, taxa).',
  apostar: 'Yuna Arena: duelos de 5 perguntas, campeonatos, ranking e conquistas. Recompensas em XP — sem moedas. Categorias: Conhecimentos gerais, Matemática, História, Geografia, Ciências, Tecnologia, Cultura pop, Português. Dificuldades: Fácil, Médio, Difícil.',
  daily: '+100 moedas e +15–25 XP. A sequência continua se resgatar em até 48h e dá +5% a cada 3º dia. O botão Definir lembrete avisa neste canal.',
  depositar: 'Moedas da carteira vão para o banco. Moedas no banco não entram em transferências nem apostas.',
  extrato: 'Extrato do Yuna Pay neste servidor, com filtros de tipo e período.',
  sacar: 'Moedas do banco voltam para a carteira.',
  saldo: 'Cartão com carteira, banco e total.',
  solicitar: 'Yuna Pay: o pedido expira em 24h; quem recebe aceita ou recusa.',
  top: 'Top 10 mais ricos do servidor, em imagem PNG com paginação.',
  trabalhar: 'Cooldown de 1h por servidor, compartilhado entre as profissões. A profissão é escolhida em /trabalhos e algumas exigem nível.',
  trabalhos: 'Profissões: Organizador de Estoque (Nv 0), Atendente (Nv 5), Cozinheiro (Nv 10), Mecânico (Nv 15), Programador (Nv 20), Gerente (Nv 30), Empresário (Nv 50).',
  transferir: 'Yuna Pay: confirmação antes de enviar, moedas saem da carteira. O banco não entra em transferências.',
  loja: 'Hub único: Comprar temas, Meu inventário, Banner personalizado e Cor de fundo. Temas: Padrão (grátis), Noturno 500, Céu Roxo 800, Dourado 1200, Oceano 1500 moedas. Banner: 150 moedas por mudança, cooldown de 1h. Cor de fundo: grátis, cooldown de 5 min.',
  leaderboard: 'Top 10 do servidor por nível e XP, em imagem PNG com paginação. O XP é por servidor.',
  rank: 'Cartão de nível com XP, progresso e posição no ranking do servidor.',
};

function comandosDaCategoria(client, categoria) {
  return [...client.commands.values()]
    .filter((cmd) => (CATEGORIA_DO_COMANDO[cmd.data.name] ?? 'geral') === categoria)
    .sort((a, b) => a.data.name.localeCompare(b.data.name));
}

function formatarUptime(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

// Tira o emoji Unicode inicial da descrição do comando (o menu já tem
// o emoji personalizado como ícone da opção).
function descricaoLimpa(descricao) {
  return String(descricao ?? '').replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '').trim();
}

function menuCategorias(selecionada, executorId, moeda = 'moedas') {
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`menu_ajuda${executorId ? `:${executorId}` : ''}`)
    .setPlaceholder('Escolha uma categoria')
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

// Voltar só aparece fora do hub (volta à central). Atualizar recarrega
// a vista atual (o customId carrega qual: menu, categoria ou comando).
// Fechar apaga a msg. Nenhum customId novo: todos têm handler em
// interactionCreate.js.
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
  row.addComponents(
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
  const hora = new Date().toLocaleTimeString('pt-BR', {
    timeZone: 'America/Recife',
    hour: '2-digit',
    minute: '2-digit',
  });
  const quem = usuario ? ` • por ${usuario.displayName ?? usuario.username}` : '';
  return new TextDisplayBuilder().setContent(`-# Feito com discord.js v14 • ${hora}${quem} ${emojiText('coracao')}`);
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
  const container = new ContainerBuilder();
  const total = client.commands.size;
  const servidores = client.guilds.cache.size;
  const moeda = moedaDaGuild(guildId);
  cabecalho(
    container,
    client,
    `# ${emojiText('robo')} Central de Ajuda`,
    'Tudo o que a Yuna faz, em um só lugar. Escolhe uma categoria no menu abaixo e depois um comando para ver como usar.',
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**${total}** comandos • **${servidores}** ${servidores === 1 ? 'servidor' : 'servidores'} • online há **${formatarUptime(client.uptime ?? 0)}**`,
    ),
  );
  const resumo = Object.entries(CATEGORIAS)
    .filter(([, cat]) => cat.tipo === 'categoria')
    .map(([valor, cat]) => {
      const n = comandosDaCategoria(client, valor).length;
      return `${emojiText(cat.emoji)} **${cat.label}** — ${comMoeda(cat.descricao, moeda)} (${n} ${n === 1 ? 'comando' : 'comandos'})`;
    })
    .join('\n');
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(resumo));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(menuCategorias(null, usuario?.id, moeda));
  container.addActionRowComponents(botoesAjuda(null, usuario?.id));
  container.addTextDisplayComponents(rodapeAjuda(usuario));
  return container;
}

function containerCategoria(client, categoria, usuario, guildId) {
  const container = new ContainerBuilder();
  const cat = CATEGORIAS[categoria];
  const comandos = comandosDaCategoria(client, categoria);
  const moeda = moedaDaGuild(guildId);
  cabecalho(
    container,
    client,
    `# ${emojiText(cat.emoji)} ${cat.label}`,
    `${comMoeda(cat.descricao, moeda)} — **${comandos.length}** ${comandos.length === 1 ? 'comando' : 'comandos'}`,
  );
  const texto = comandos
    .map((cmd) => `**/${cmd.data.name}** — ${cmd.data.description}\n-# Exemplo: \`${EXEMPLOS[cmd.data.name] ?? `/${cmd.data.name}`}\``)
    .join('\n\n');
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(texto || 'Nenhum comando nesta categoria.'),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent('-# Escolhe um comando no menu abaixo para ver descrição completa, opções e exemplo.'),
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
  const container = new ContainerBuilder();
  const cmd = client.commands.get(nome);
  if (!cmd) return containerHub(client, usuario, guildId);
  const cat = CATEGORIAS[CATEGORIA_DO_COMANDO[nome] ?? 'geral'];
  const emoji = EMOJI_DO_COMANDO[nome] ?? 'robo';
  const moeda = moedaDaGuild(guildId);
  cabecalho(
    container,
    client,
    `# ${emojiText(emoji)} /${nome}`,
    cmd.data.description,
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**Categoria:** ${cat.label}\n**Como usar:** \`${EXEMPLOS[nome] ?? `/${nome}`}\``,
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

function containerAjuda(client, vista = null, usuario = null, guildId = null) {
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
  containerAjuda,
  containerCategoria,
  containerDetalheComando,
  containerHub,
  menuCategorias,
  menuComandos,
  botoesAjuda,
  comandosDaCategoria,
};

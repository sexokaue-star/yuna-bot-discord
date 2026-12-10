// Painel de ajuda reformulado: tema escuro (preto/cinza/roxo), Components V2,
// 7 categorias, comandos puxados ao vivo de client.commands (nome, descrição
// e exemplo real de uso) e botões Voltar / Atualizar / Fechar.
//
// Achei um bug no painel antigo: o menu `menu_ajuda` era exibido, mas NÃO
// tinha handler em interactionCreate.js — escolher uma categoria não fazia
// nada. O handler agora existe (e o customId foi mantido, então painéis
// antigos voltam a funcionar).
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
  configurar: 'moderacao',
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
  inventario: 'economia',
  leaderboard: 'niveis',
  rank: 'niveis',
  perfil: 'utilidades',
  bio: 'utilidades',
  banner: 'utilidades',
};

const CATEGORIAS = {
  geral: { label: 'Geral', emoji: 'lista', descricao: 'Comandos do dia a dia no servidor' },
  moderacao: { label: 'Moderação', emoji: 'escudo', descricao: 'Ferramentas para a staff' },
  economia: { label: 'Economia', emoji: 'moeda', descricao: 'Moedas, daily, banco e apostas' },
  niveis: { label: 'Níveis', emoji: 'estrela', descricao: 'XP, rank e leaderboard' },
  diversao: { label: 'Diversão', emoji: 'controle', descricao: 'Para animar o servidor' },
  utilidades: { label: 'Utilidades', emoji: 'engrenagem', descricao: 'Ferramentas úteis sobre usuários' },
  sistema: { label: 'Sistema', emoji: 'robo', descricao: 'Sobre a Yuna e seu status' },
};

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
  configurar: '/configurar boas-vindas',
  kick: '/kick usuario:@alguém motivo:Spam',
  clear: '/clear quantidade:10',
  apostar: '/apostar',
  daily: '/daily',
  depositar: '/depositar valor:500',
  extrato: '/extrato',
  sacar: '/sacar valor:500',
  saldo: '/saldo usuario:@Yuna',
  solicitar: '/solicitar usuario:@Yuna valor:100',
  top: '/top',
  trabalhar: '/trabalhar',
  trabalhos: '/trabalhos',
  transferir: '/transferir usuario:@Yuna valor:100',
  loja: '/loja',
  inventario: '/inventario',
  leaderboard: '/leaderboard',
  rank: '/rank usuario:@Yuna',
  perfil: '/perfil usuario:@Yuna',
  bio: '/bio definir texto:Olá!',
  banner: '/banner imagem',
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

function menuCategorias(selecionada) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId('menu_ajuda')
    .setPlaceholder('Escolha uma categoria')
    .addOptions(
      Object.entries(CATEGORIAS).map(([valor, cat]) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(cat.label)
          .setValue(valor)
          .setDescription(cat.descricao)
          .setEmoji(emojiOption(cat.emoji))
          .setDefault(valor === selecionada),
      ),
    );
  return new ActionRowBuilder().addComponents(menu);
}

// Voltar só aparece dentro de uma categoria. Atualizar recarrega a vista
// atual (o customId carrega qual: menu ou a categoria). Fechar apaga a msg.
function botoesAjuda(categoria) {
  const row = new ActionRowBuilder();
  if (categoria) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId('btn_ajuda_voltar')
        .setLabel('Voltar')
        .setStyle(ButtonStyle.Secondary),
    );
  }
  row.addComponents(
    new ButtonBuilder()
      .setCustomId(`btn_ajuda_atualizar:${categoria ?? 'menu'}`)
      .setLabel('Atualizar')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('btn_ajuda_fechar')
      .setLabel('Fechar')
      .setStyle(ButtonStyle.Danger),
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

function containerAjuda(client, categoria = null, usuario = null) {
  const avatar = client.user.displayAvatarURL({ size: 128 });
  const container = new ContainerBuilder();

  if (!categoria) {
    const total = client.commands.size;
    const servidores = client.guilds.cache.size;
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`# ${emojiText('robo')} Central de Ajuda`),
          new TextDisplayBuilder().setContent('Tudo o que a Yuna faz, em um só lugar. Escolhe uma categoria no menu abaixo.'),
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatar)),
    );
    container.addSeparatorComponents(new SeparatorBuilder());
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `**${total}** comandos • **${servidores}** ${servidores === 1 ? 'servidor' : 'servidores'} • online há **${formatarUptime(client.uptime ?? 0)}**`,
      ),
    );
    const resumo = Object.entries(CATEGORIAS)
      .map(([valor, cat]) => {
        const n = comandosDaCategoria(client, valor).length;
        return `${emojiText(cat.emoji)} **${cat.label}** — ${cat.descricao} (${n} ${n === 1 ? 'comando' : 'comandos'})`;
      })
      .join('\n');
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(resumo));
  } else {
    const cat = CATEGORIAS[categoria];
    const comandos = comandosDaCategoria(client, categoria);
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`# ${emojiText(cat.emoji)} ${cat.label}`),
          new TextDisplayBuilder().setContent(`${cat.descricao} — **${comandos.length}** ${comandos.length === 1 ? 'comando' : 'comandos'}`),
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatar)),
    );
    container.addSeparatorComponents(new SeparatorBuilder());
    const texto = comandos
      .map((cmd) => `**/${cmd.data.name}** — ${cmd.data.description}\n-# Exemplo: \`${EXEMPLOS[cmd.data.name] ?? `/${cmd.data.name}`}\``)
      .join('\n\n');
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(texto || 'Nenhum comando nesta categoria.'),
    );
  }

  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(menuCategorias(categoria));
  container.addActionRowComponents(botoesAjuda(categoria));
  container.addTextDisplayComponents(rodapeAjuda(usuario));

  return container;
}

module.exports = { CATEGORIAS, CATEGORIA_DO_COMANDO, EXEMPLOS, containerAjuda, menuCategorias, botoesAjuda, comandosDaCategoria };

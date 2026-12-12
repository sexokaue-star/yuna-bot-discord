// Painel Components V2 do /cla (várias vistas na mesma mensagem).
// Container padrão do Discord, SEM accent. Só quem executou o
// comando interage — o executor vai no customId (mesmo padrão do
// /pet). Vistas: principal, ranking, convidar, expulsar,
// transferir, dissolver (confirmação) e sair (confirmação).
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
  UserSelectMenuBuilder,
} = require('discord.js');
const { emojiText, emojiOption } = require('../../utils/emojis');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const {
  CUSTO_CRIAR,
  LIMITE_MEMBROS,
  obterClaDoUsuario,
  convitePendente,
  rankingClas,
} = require('./store');

function cid(base, userId) {
  return `${base}:${userId || '0'}`;
}

function cabecalho(container, avatarUrl) {
  const titulo = `## ${emojiText('escudo')} Clã - Kurova`;
  if (avatarUrl) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(titulo))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)),
    );
  } else {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(titulo));
  }
  container.addSeparatorComponents(new SeparatorBuilder());
}

// Valor formatado com o bruto entre parênteses só quando difere.
function valorTexto(valor) {
  const formatado = formatar(valor);
  return formatado === String(valor) ? formatado : `${formatado} (${valor.toLocaleString('pt-BR')})`;
}

function textoSemCla(userId, moeda) {
  const linhas = [
    '• **Você ainda não está em um clã**',
    `  ◦ Crie o seu por **${CUSTO_CRIAR.toLocaleString('pt-BR')} ${moeda}** da carteira e vire o líder.`,
    '  ◦ Ou aceite um convite de outro clã — ele aparece aqui.',
  ];
  const convite = convitePendente(userId);
  if (convite) {
    linhas.push(
      `  ◦ **Convite pendente:** [${convite.cla.tag}] ${convite.cla.nome} `
      + `(de <@${convite.deId}>, expira <t:${Math.floor(convite.expiraEm / 1000)}:R>)`,
    );
  }
  linhas.push(`-# Um clã por pessoa • até ${LIMITE_MEMBROS} membros`);
  return linhas.join('\n');
}

function textoComCla(userId, cla, moeda) {
  const lider = cla.liderId === userId;
  return [
    `• **[${cla.tag}] ${cla.nome}**`,
    `  ◦ **Líder:** <@${cla.liderId}>`,
    `  ◦ **Membros:** ${cla.membros.length}/${LIMITE_MEMBROS}`,
    `  ◦ **Tesouro:** ${valorTexto(cla.tesouro)} ${moeda}`,
    `  ◦ **Você:** ${lider ? 'líder' : 'membro'}`,
    lider
      ? '-# Para sair, transfira a liderança ou dissolva o clã'
      : '-# Deposite no tesouro para subir o clã no ranking',
  ].join('\n');
}

function textoRanking(moeda) {
  const clas = rankingClas(10);
  if (clas.length === 0) {
    return [
      '• **Ranking de clãs**',
      '  ◦ Nenhum clã criado ainda. Crie o primeiro!',
    ].join('\n');
  }
  const medalhas = ['medalha_ouro', 'medalha_prata', 'medalha_bronze'];
  const linhas = ['• **Ranking de clãs**'];
  clas.forEach((cla, i) => {
    const posicao = medalhas[i] ? emojiText(medalhas[i]) : `${i + 1}.`;
    linhas.push(
      `  ◦ ${posicao} **[${cla.tag}] ${cla.nome}** — ${valorTexto(cla.tesouro)} ${moeda} `
      + `• ${cla.membros.length}/${LIMITE_MEMBROS} membros`,
    );
  });
  linhas.push('-# Ordenado pelo tesouro, depois pelos membros');
  return linhas.join('\n');
}

function botao(base, userId, label, emoji, estilo = ButtonStyle.Secondary) {
  return new ButtonBuilder()
    .setCustomId(cid(base, userId))
    .setLabel(label)
    .setStyle(estilo)
    .setEmoji(emojiOption(emoji));
}

function linhaVoltar(userId) {
  return new ActionRowBuilder().addComponents(
    botao('btn_cla_voltar', userId, 'Voltar', 'seta_esq'),
  );
}

// Menu de membros (expulsar/transferir): sem o próprio líder.
// resolverNome(id) devolve o nome de exibição quando conhecido.
function menuMembros(base, userId, cla, placeholder, resolverNome) {
  const outros = cla.membros.filter((id) => id !== userId).slice(0, 25);
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(cid(base, userId))
      .setPlaceholder(placeholder)
      .addOptions(outros.map((id) => new StringSelectMenuOptionBuilder()
        .setLabel(String(resolverNome?.(id) || `Membro ${id}`).slice(0, 100))
        .setValue(id)
        .setDescription(`ID ${id}`.slice(0, 100))
        .setEmoji(emojiOption('usuario')))),
  );
}

function containerCla(userId, avatarUrl = null, opcoes = {}) {
  const vista = opcoes.vista ?? 'principal';
  const moeda = nomeMoeda(opcoes.guildId ?? null);
  const cla = obterClaDoUsuario(userId);
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);

  const texto = (conteudo) => container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(conteudo),
  );
  const separador = () => container.addSeparatorComponents(new SeparatorBuilder());

  if (vista === 'ranking') {
    texto(textoRanking(moeda));
    separador();
    container.addActionRowComponents(linhaVoltar(userId));
    return container;
  }

  // Vistas que exigem clã caem para a principal se o usuário saiu
  // (ou foi expulso) com o painel aberto.
  if (cla && vista === 'convidar') {
    texto([
      `• **Convidar para [${cla.tag}] ${cla.nome}**`,
      '  ◦ Escolha quem vai receber o convite no menu abaixo.',
      '-# O convite expira em 24h e a pessoa aceita no próprio /cla',
    ].join('\n'));
    separador();
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder()
          .setCustomId(cid('menu_cla_convidar', userId))
          .setPlaceholder('Escolha quem convidar.'),
      ),
    );
    container.addActionRowComponents(linhaVoltar(userId));
    return container;
  }

  if (cla && (vista === 'expulsar' || vista === 'transferir')) {
    const expulsarVista = vista === 'expulsar';
    texto([
      expulsarVista ? '• **Expulsar membro**' : '• **Transferir liderança**',
      expulsarVista
        ? '  ◦ Escolha quem sai do clã no menu abaixo.'
        : '  ◦ Escolha o novo líder no menu abaixo. Você continua como membro.',
    ].join('\n'));
    separador();
    if (cla.membros.length > 1) {
      container.addActionRowComponents(menuMembros(
        expulsarVista ? 'menu_cla_expulsar' : 'menu_cla_transferir',
        userId,
        cla,
        expulsarVista ? 'Escolha quem expulsar.' : 'Escolha o novo líder.',
        opcoes.resolverNome,
      ));
    }
    container.addActionRowComponents(linhaVoltar(userId));
    return container;
  }

  if (cla && vista === 'dissolver') {
    texto([
      `• **Dissolver [${cla.tag}] ${cla.nome}?**`,
      `  ◦ Os ${cla.membros.length} membros saem do clã e o nome e a tag ficam livres.`,
      `  ◦ O tesouro de **${valorTexto(cla.tesouro)} ${moeda} some**, sem reembolso.`,
      '-# Não dá para desfazer',
    ].join('\n'));
    separador();
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        botao('btn_cla_dissolver_confirmar', userId, 'Dissolver clã', 'apagar', ButtonStyle.Danger),
        botao('btn_cla_voltar', userId, 'Voltar', 'seta_esq'),
      ),
    );
    return container;
  }

  if (cla && vista === 'sair') {
    texto([
      `• **Sair de [${cla.tag}] ${cla.nome}?**`,
      '  ◦ Você perde o acesso ao clã. Para voltar, precisa de um convite novo.',
      '-# O que você depositou fica no tesouro do clã',
    ].join('\n'));
    separador();
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        botao('btn_cla_sair_confirmar', userId, 'Sair do clã', 'seta_esq', ButtonStyle.Danger),
        botao('btn_cla_voltar', userId, 'Voltar', 'seta_esq'),
      ),
    );
    return container;
  }

  // Vista principal.
  if (!cla) {
    texto(textoSemCla(userId, moeda));
    separador();
    const botoes = [
      botao('btn_cla_criar', userId, 'Criar clã', 'mais'),
      botao('btn_cla_ranking', userId, 'Ranking', 'trofeu'),
    ];
    if (convitePendente(userId)) {
      botoes.push(
        botao('btn_cla_aceitar', userId, 'Aceitar convite', 'status_on'),
        botao('btn_cla_recusar', userId, 'Recusar', 'status_off'),
      );
    }
    container.addActionRowComponents(new ActionRowBuilder().addComponents(...botoes));
    return container;
  }

  texto(textoComCla(userId, cla, moeda));
  separador();
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      botao('btn_cla_depositar', userId, 'Depositar no tesouro', 'banco'),
      botao('btn_cla_convidar', userId, 'Convidar', 'usuario'),
      botao('btn_cla_ranking', userId, 'Ranking', 'trofeu'),
    ),
  );
  if (cla.liderId === userId) {
    const botoes = [];
    if (cla.membros.length > 1) {
      botoes.push(
        botao('btn_cla_expulsar', userId, 'Expulsar', 'aviso'),
        botao('btn_cla_transferir', userId, 'Transferir liderança', 'coroa'),
      );
    }
    botoes.push(botao('btn_cla_dissolver', userId, 'Dissolver', 'apagar'));
    container.addActionRowComponents(new ActionRowBuilder().addComponents(...botoes));
  } else {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        botao('btn_cla_sair', userId, 'Sair do clã', 'seta_esq'),
      ),
    );
  }
  return container;
}

module.exports = { containerCla, textoSemCla, textoComCla, textoRanking };

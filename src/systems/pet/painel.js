// Painel Components V2 do /pet.
// Container padrão do Discord, SEM accent. Sem pet: menu de adoção
// (grátis). Com pet: medidores em barras de texto e botões de
// cuidado. Só quem executou o comando interage — o executor vai no
// customId (mesmo padrão do /autorole).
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
const { emojiText, emojiOption } = require('../../utils/emojis');
const {
  ESPECIES,
  getPet,
  estagioDoNivel,
  humorDoPet,
  petEquipadoPerfil,
  xpParaProximoNivel,
} = require('./store');
const { getRacoes } = require('../loja/store');

function cid(base, userId) {
  return `${base}:${userId || '0'}`;
}

function cabecalho(container, avatarUrl) {
  const titulo = `## ${emojiText('pata')} Pet - Kurova`;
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

// Barra de texto de 10 blocos: `███████░░░` para 72/100.
function barra(valor) {
  const cheios = Math.round(Math.min(100, Math.max(0, valor)) / 10);
  return '█'.repeat(cheios) + '░'.repeat(10 - cheios);
}

function textoPainel(userId, agora = Date.now()) {
  const pet = getPet(userId, agora);
  const racoes = getRacoes(userId);
  if (!pet) {
    const linhas = [
      '• **Você ainda não tem um pet**',
      '  ◦ Adote um no **menu abaixo** — é grátis, e ele fica com você.',
      '  ◦ Depois é só alimentar e brincar para ele subir de nível.',
    ];
    if (racoes > 0) {
      linhas.push(`  ◦ **Rações guardadas:** ${racoes} (compradas na /loja)`);
    }
    linhas.push('-# Um pet por pessoa');
    return linhas.join('\n');
  }
  const especie = ESPECIES[pet.especie] ?? { nome: pet.especie, emoji: 'pata' };
  return [
    `• **${emojiText(especie.emoji)} ${pet.nome}** — ${especie.nome} • nível ${pet.nivel} (${estagioDoNivel(pet.nivel)})`,
    `  ◦ **Fome:** \`${barra(pet.fome)}\` ${Math.round(pet.fome)}/100`,
    `  ◦ **Felicidade:** \`${barra(pet.felicidade)}\` ${Math.round(pet.felicidade)}/100`,
    `  ◦ **Humor:** ${humorDoPet(pet)}`,
    `  ◦ **XP:** ${pet.xp}/${xpParaProximoNivel(pet.nivel)} para o nível ${pet.nivel + 1}`,
    `  ◦ **Rações:** ${racoes}`,
    `  ◦ **No perfil:** ${petEquipadoPerfil(pet) ? 'equipado' : 'não equipado'}`,
    '-# Alimentar consome 1 ração (compre na /loja) • Brincar é grátis',
  ].join('\n');
}

function botao(base, userId, label, emoji) {
  return new ButtonBuilder()
    .setCustomId(cid(base, userId))
    .setLabel(label)
    .setStyle(ButtonStyle.Secondary)
    .setEmoji(emojiOption(emoji));
}

function containerPet(userId, avatarUrl = null, agora = Date.now()) {
  const pet = getPet(userId, agora);
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(textoPainel(userId, agora)));
  container.addSeparatorComponents(new SeparatorBuilder());
  if (!pet) {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(cid('menu_pet_adotar', userId))
          .setPlaceholder('Escolha a espécie do seu pet.')
          .addOptions(Object.entries(ESPECIES).map(([valor, especie]) =>
            new StringSelectMenuOptionBuilder()
              .setLabel(especie.nome)
              .setValue(valor)
              .setDescription(especie.descricao)
              .setEmoji(emojiOption(especie.emoji)))),
      ),
    );
  } else {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        botao('btn_pet_alimentar', userId, 'Alimentar', 'pata'),
        botao('btn_pet_brincar', userId, 'Brincar', 'sorriso'),
        botao('btn_pet_renomear', userId, 'Renomear', 'formato'),
        botao('btn_pet_atualizar', userId, 'Atualizar', 'atualizar'),
      ),
    );
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        botao('btn_pet_equipar_perfil', userId,
          petEquipadoPerfil(pet) ? 'Desequipar do perfil' : 'Equipar no perfil', 'quadro'),
      ),
    );
  }
  return container;
}

module.exports = { containerPet, textoPainel, barra };

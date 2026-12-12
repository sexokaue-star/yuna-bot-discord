// Painel Components V2 do /missoes.
// Container padrão do Discord, SEM accent. Só quem executou o
// comando interage — o executor vai no customId (mesmo padrão do
// /pet). Botão Resgatar só aparece em missão completa e ainda não
// resgatada, um por missão.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { emojiText, emojiOption } = require('../../utils/emojis');
const { nomeMoeda } = require('../../database/config');
const { barra } = require('../pet/painel');
const { getMissoes, textoTempoRestante } = require('./store');

function cidResgatar(missaoId, userId) {
  return `btn_missoes_resgatar:${missaoId}:${userId || '0'}`;
}

function cidAtualizar(userId) {
  return `btn_missoes_atualizar:${userId || '0'}`;
}

function cabecalho(container, avatarUrl) {
  const titulo = `## ${emojiText('alvo')} Missões diárias - Kurova`;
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

function linhaStatus(missao) {
  const progressoBarra = barra((missao.progresso / missao.meta) * 100);
  const base = `  ◦ \`${progressoBarra}\` ${missao.progresso}/${missao.meta}`;
  if (missao.resgatada) return `${base} • recompensa resgatada`;
  if (missao.progresso >= missao.meta) return `${base} • completa — resgate abaixo`;
  if (missao.comando) return `${base} • use /${missao.comando}`;
  return `${base} • no /pet, botão Alimentar`;
}

function textoPainel(userId, guildId = null, agora = Date.now()) {
  const { missoes } = getMissoes(userId, agora);
  const moeda = nomeMoeda(guildId);
  const linhas = [];
  for (const missao of missoes) {
    linhas.push(`• **${emojiText(missao.emoji)} ${missao.rotulo}** — ${missao.moedas} ${moeda} + ${missao.xp} XP`);
    linhas.push(linhaStatus(missao));
  }
  linhas.push(`-# Novas missões à meia-noite (faltam ${textoTempoRestante(agora)}) • o progresso conta sozinho ao usar os comandos`);
  return linhas.join('\n');
}

function containerMissoes(userId, guildId = null, avatarUrl = null, agora = Date.now()) {
  const { missoes } = getMissoes(userId, agora);
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(textoPainel(userId, guildId, agora)),
  );
  container.addSeparatorComponents(new SeparatorBuilder());

  const resgataveis = missoes.filter((m) => !m.resgatada && m.progresso >= m.meta);
  if (resgataveis.length > 0) {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        resgataveis.map((missao) => new ButtonBuilder()
          .setCustomId(cidResgatar(missao.id, userId))
          .setLabel(`Resgatar: ${missao.rotulo}`)
          .setStyle(ButtonStyle.Secondary)
          .setEmoji(emojiOption('presente'))),
      ),
    );
  }
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(cidAtualizar(userId))
        .setLabel('Atualizar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('atualizar')),
    ),
  );
  return container;
}

module.exports = { containerMissoes, textoPainel, cidResgatar, cidAtualizar };

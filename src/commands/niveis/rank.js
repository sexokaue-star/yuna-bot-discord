// /rank em imagem PNG, estilo gamer premium. Se a imagem falhar por
// qualquer motivo, volta para o embed antigo em vez de quebrar o comando.
const { AttachmentBuilder, EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { getPerfil, xpParaProximoNivel } = require('../../database/levels');
const { getCorPainel, xpLigadoNoServidor, AVISO_XP_DESLIGADO } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { posicaoDoUsuario, idsMembrosDoServidor, responderErro } = require('../../utils/ranking');
const { getVisualUsuario } = require('../../systems/loja/store');
// O require do rankCard é preguiçoso (dentro do try): se o
// @napi-rs/canvas não instalar no Render, o comando usa o embed
// em vez de derrubar o bot inteiro no carregamento.

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rank')
    .setDescription('🏆 Seu cartão de nível: XP, progresso e posição no ranking')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    // XP desligado no servidor: o /rank desliga junto (aviso simples
    // com -#, sem embed/container). Na DM não há interruptor.
    if (interaction.guildId && !xpLigadoNoServidor(interaction.guildId)) {
      await interaction.reply({ content: AVISO_XP_DESLIGADO, flags: MessageFlags.Ephemeral });
      return;
    }
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    const p = getPerfil(interaction.guildId, user.id);
    const necessario = xpParaProximoNivel(p.nivel);
    let posicao = null;
    try {
      if (interaction.guild) {
        posicao = posicaoDoUsuario(interaction.guild.id, user.id, await idsMembrosDoServidor(interaction.guild));
      }
      // Na DM não há servidor: o cartão mostra o progresso da DM, sem posição.
    } catch {
      posicao = null;
    }

    await interaction.deferReply();
    try {
      const { gerarCardRank } = require('../../utils/rankCard');
      const visual = getVisualUsuario(user.id);
      const buffer = await gerarCardRank(user, p, necessario, posicao, visual);
      const anexo = new AttachmentBuilder(buffer, { name: 'rank.png' });
      await interaction.editReply({ files: [anexo] });
    } catch (err) {
      console.error('[rank] Não consegui gerar a imagem, usando embed:', err.message);
      const barra = '▰'.repeat(Math.round((p.xp / necessario) * 10)) + '▱'.repeat(10 - Math.round((p.xp / necessario) * 10));
      const embed = new EmbedBuilder()
        .setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
        .setTitle(`${emojiText('trofeu')} Rank de ${user.tag}`)
        .setThumbnail(user.displayAvatarURL())
        .addFields(
          { name: 'Nível', value: String(p.nivel), inline: true },
          { name: 'XP', value: `${p.xp} / ${necessario}`, inline: true },
          { name: 'Total de XP', value: String(p.totalXp), inline: true },
          { name: 'Mensagens', value: String(p.mensagens), inline: true },
          { name: 'Posição', value: posicao ? `#${posicao}` : '—', inline: true },
          { name: 'Progresso', value: barra },
        )
        .setColor(getCorPainel(interaction.guildId));
      try {
        await interaction.editReply({ embeds: [embed] });
      } catch (err2) {
        await responderErro(interaction, err2, 'rank');
      }
    }
  },
};

// /saldo em imagem, que nem o Zany. Se a imagem falhar por qualquer
// motivo, volta para o embed antigo em vez de quebrar o comando.
const { AttachmentBuilder, EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { formatar, getCarteira } = require('../../database/economy');
const { getCorPainel, nomeMoeda } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { getVisualUsuario } = require('../../systems/loja/store');
// O require do saldoCard é preguiçoso (dentro do try): se o
// @napi-rs/canvas não instalar no Render, o comando usa o embed
// em vez de derrubar o bot inteiro no carregamento.

module.exports = {
  data: new SlashCommandBuilder()
    .setName('saldo')
    .setDescription('🪙 Veja seu saldo em um card')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    const c = getCarteira(user.id);
    const nome = nomeMoeda(interaction.guildId);
    try {
      const { gerarCardSaldo } = require('../../utils/saldoCard');
      const visual = getVisualUsuario(user.id);
      const buffer = await gerarCardSaldo(user, c, { ...visual, nomeMoeda: nome });
      const anexo = new AttachmentBuilder(buffer, { name: 'saldo.png' });
      await interaction.reply({ files: [anexo] });
    } catch (err) {
      console.error('[saldo] Não consegui gerar a imagem, usando embed:', err.message);
      const embed = new EmbedBuilder()
        .setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
        .setTitle(`${emojiText('moeda')} Saldo de ${user.tag}`)
        .setThumbnail(user.displayAvatarURL())
        .setDescription(
          `**Carteira:** ${formatar(c.moedas)} ${nome}\n`
          + `**Banco:** ${formatar(c.banco)} ${nome}\n`
          + `**Total:** ${formatar(c.moedas + c.banco)} ${nome}`,
        )
        .setColor(getCorPainel(interaction.guildId));
      await interaction.reply({ embeds: [embed] });
    }
  },
};

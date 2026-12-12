// /saldo em imagem, que nem o Zany. Se a imagem falhar por qualquer
// motivo, volta para o embed antigo em vez de quebrar o comando.
const { AttachmentBuilder, EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { formatar, getCarteira } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { getVisualUsuario } = require('../../systems/loja/store');
const { aplicarJuros, diaRecife } = require('../../systems/economia/juros');
// O require do saldoCard é preguiçoso (dentro do try): se o
// @napi-rs/canvas não instalar no Render, o comando usa o embed
// em vez de derrubar o bot inteiro no carregamento.

module.exports = {
  data: new SlashCommandBuilder()
    .setName('saldo')
    .setDescription('Veja suas moedas na carteira e no banco')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    // Juros do banco do usuário exibido, antes de montar a resposta.
    try { aplicarJuros(user.id); } catch (err) {
      console.error('[saldo] Não consegui aplicar os juros do banco:', err.message);
    }
    const c = getCarteira(user.id);
    const jurosHoje = c.jurosDia === diaRecife() ? (Number(c.jurosUltimo) || 0) : 0;
    const nome = nomeMoeda(interaction.guildId);
    try {
      const { gerarCardSaldo } = require('../../utils/saldoCard');
      const visual = getVisualUsuario(user.id);
      const buffer = await gerarCardSaldo(user, c, { ...visual, nomeMoeda: nome });
      const anexo = new AttachmentBuilder(buffer, { name: 'saldo.png' });
      const payload = { files: [anexo] };
      if (jurosHoje > 0) {
        payload.content = `-# Juros do banco hoje: +${formatar(jurosHoje)} ${nome} (1% ao dia, teto 500).`;
      }
      await interaction.reply(payload);
    } catch (err) {
      console.error('[saldo] Não consegui gerar a imagem, usando embed:', err.message);
      const embed = new EmbedBuilder()
        .setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
        .setTitle(`${emojiText('moeda')} Saldo de ${user.tag}`)
        .setThumbnail(user.displayAvatarURL())
        .setDescription(
          `**Carteira:** ${formatar(c.moedas)} ${nome}\n`
          + `**Banco:** ${formatar(c.banco)} ${nome}\n`
          + `**Total:** ${formatar(c.moedas + c.banco)} ${nome}\n`
          + `**Juros do banco:** +${formatar(jurosHoje)} hoje (1% ao dia, teto 500)`,
        );
      await interaction.reply({ embeds: [embed] });
    }
  },
};

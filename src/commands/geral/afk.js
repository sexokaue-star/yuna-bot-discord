// /afk: marca o usuário como ausente neste servidor (por servidor,
// não global). Motivo e tempo opcionais; com tempo, volta sozinho
// quando acabar. Usar /afk de novo sai manualmente — e mandar
// qualquer mensagem no servidor também sai (ver systems/afk).
// Enquanto AFK, quem mencionar ele recebe um aviso curto da Kurova.
const {
  ContainerBuilder,
  MessageFlags,
  SlashCommandBuilder,
  TextDisplayBuilder,
} = require('discord.js');
const { emojiText } = require('../../utils/emojis');
const store = require('../../systems/afk/store');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('afk')
    .setDescription('Marque-se como ausente neste servidor')
    .addStringOption((o) => o
      .setName('motivo')
      .setDescription('Por que você está ausente (opcional)')
      .setMaxLength(store.MOTIVO_MAX))
    .addStringOption((o) => o
      .setName('tempo')
      .setDescription('Volta automática: 30m, 2h, 1d (opcional, até 7d)')),
  async execute(interaction) {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojiText('status_off')} O /afk só funciona dentro de um servidor.`,
        flags: MessageFlags.Ephemeral,
      });
    }
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const agora = Date.now();

    // Já está AFK: /afk de novo sai manualmente.
    const atual = store.removerAfk(guildId, userId, agora);
    if (atual) {
      let texto = `${emojiText('ola')} Você saiu do AFK depois de **${store.formatarDuracao(agora - atual.desde)}**`;
      if (atual.mencoes > 0) {
        texto += ` e foi mencionado **${atual.mencoes}** ${atual.mencoes === 1 ? 'vez' : 'vezes'} enquanto estava fora`;
      }
      return interaction.reply({ content: `${texto}.`, flags: MessageFlags.Ephemeral });
    }

    const motivoBruto = interaction.options.getString('motivo');
    const validacao = store.validarMotivo(motivoBruto);
    if (!validacao.ok) {
      return interaction.reply({
        content: `${emojiText('aviso')} ${validacao.erro}`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const tempoBruto = interaction.options.getString('tempo');
    let voltaEm = null;
    if (tempoBruto != null && String(tempoBruto).trim() !== '') {
      const duracao = store.parseDuracao(tempoBruto);
      if (duracao == null) {
        return interaction.reply({
          content: `${emojiText('aviso')} Tempo inválido. Use algo como **30m**, **2h** ou **1d** (de 1m até 7d).`,
          flags: MessageFlags.Ephemeral,
        });
      }
      voltaEm = agora + duracao;
    }

    const afk = store.setAfk(guildId, userId, { motivo: validacao.motivo, voltaEm, agora });
    const linhas = [
      `-# ${emojiText('relogio')} **AFK**`,
      `${interaction.user} está AFK agora. Quem mencionar ele aqui recebe um aviso meu.`,
    ];
    if (afk.motivo) linhas.push(`**Motivo:** ${afk.motivo}`);
    if (afk.voltaEm) linhas.push(`**Volta:** <t:${Math.floor(afk.voltaEm / 1000)}:R>`);
    linhas.push('-# Para voltar, mande qualquer mensagem neste servidor ou use /afk de novo.');
    const container = new ContainerBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
    return interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  },
};

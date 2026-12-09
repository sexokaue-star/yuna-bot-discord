// /solicitar: pede moedas a outro membro do servidor. A solicitação
// vai por DM (com botões Aceitar/Recusar); se a DM falhar, vai no
// canal marcando a pessoa. Aceitar executa a transferência com as
// mesmas validações do /transferir; recusar só registra. Expira em
// 24h. Nunca retira moedas sem a confirmação de quem paga.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SlashCommandBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { formatar } = require('../../database/economy');
const { criarSolicitacao, SOLICITACAO_TTL_MS } = require('../../systems/yunapay/transferencias');
const { getLimites } = require('../../systems/yunapay/limites');
const { emojiText, emojiOption } = require('../../utils/emojis');


function containerSolicitacao({ solicitante, valor, motivo }) {
  const container = new ContainerBuilder();
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${emojiText('dinheiro')} Solicitação de moedas — Yuna Pay`),
        new TextDisplayBuilder().setContent(`${solicitante} pediu **${formatar(valor)} moedas** pra você.`),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(solicitante.displayAvatarURL({ size: 128 }))),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  const linhas = [`**Valor:** ${formatar(valor)} moedas ${emojiText('moeda')}`];
  if (motivo) linhas.push(`**Motivo:** ${motivo}`);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`-# Só você pode aceitar ou recusar • Expira em ${Math.round(SOLICITACAO_TTL_MS / 3600000)} horas • Aceitar envia as moedas na hora`),
  );
  return container;
}

function botoesSolicitacao(guildId, solicitacaoId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`btn_yp_solicitar_aceitar:${guildId}:${solicitacaoId}`)
      .setLabel('Aceitar')
      .setEmoji(emojiOption('status_on'))
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`btn_yp_solicitar_recusar:${guildId}:${solicitacaoId}`)
      .setLabel('Recusar')
      .setEmoji(emojiOption('status_off'))
      .setStyle(ButtonStyle.Danger),
  );
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('solicitar')
    .setDescription('💸 Peça moedas a outro membro (Yuna Pay)')
    .addUserOption((o) => o.setName('usuario').setDescription('Para quem pedir').setRequired(true))
    .addIntegerOption((o) => o.setName('valor').setDescription('Quantas moedas pedir').setRequired(true).setMinValue(1))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo do pedido (opcional)').setRequired(false).setMaxLength(200)),
  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({ content: 'O Yuna Pay só funciona dentro de um servidor.', ephemeral: true });
      return;
    }
    const destino = interaction.options.getUser('usuario');
    const valor = interaction.options.getInteger('valor');
    const motivo = interaction.options.getString('motivo') ?? '';

    if (destino.id === interaction.user.id) {
      await interaction.reply({ content: `${emojiText('status_off')} Você não pode pedir moedas pra você mesmo.`, ephemeral: true });
      return;
    }
    if (destino.bot) {
      await interaction.reply({ content: `${emojiText('status_off')} Não dá pra pedir moedas pra bot.`, ephemeral: true });
      return;
    }
    const membroDestino = await interaction.guild.members.fetch(destino.id).catch(() => null);
    if (!membroDestino) {
      await interaction.reply({ content: `${emojiText('status_off')} Essa pessoa não está neste servidor.`, ephemeral: true });
      return;
    }
    const lim = getLimites(interaction.guild.id);
    if (valor < lim.minimo) {
      await interaction.reply({ content: `${emojiText('status_off')} O valor mínimo por transferência neste servidor é **${formatar(lim.minimo)} moedas**.`, ephemeral: true });
      return;
    }
    if (valor > lim.maximo) {
      await interaction.reply({ content: `${emojiText('status_off')} O valor máximo por transferência neste servidor é **${formatar(lim.maximo)} moedas**.`, ephemeral: true });
      return;
    }

    const sol = criarSolicitacao({
      guildId: interaction.guild.id,
      solicitanteId: interaction.user.id,
      destinatarioId: destino.id,
      valor,
      motivo,
    });

    const payload = {
      components: [
        containerSolicitacao({ solicitante: interaction.user, valor, motivo }),
        botoesSolicitacao(interaction.guild.id, sol.id),
      ],
      flags: MessageFlags.IsComponentsV2,
    };

    // DM primeiro (privado). Se falhar, vai no canal marcando a pessoa.
    let entregue = false;
    try {
      await destino.send(payload);
      entregue = true;
    } catch {
      entregue = false;
    }
    if (!entregue) {
      try {
        await interaction.channel.send({ content: `${destino}`, ...payload });
        entregue = true;
      } catch {
        entregue = false;
      }
    }
    if (!entregue) {
      await interaction.reply({ content: `${emojiText('status_off')} Não consegui entregar a solicitação pra ${destino} (DM fechada e sem permissão no canal).`, ephemeral: true });
      return;
    }
    await interaction.reply({ content: `${emojiText('moeda')} Solicitação de **${formatar(valor)} moedas** enviada pra ${destino}. Te aviso quando responderem.`, ephemeral: true });
  },
  containerSolicitacao,
  botoesSolicitacao,
};

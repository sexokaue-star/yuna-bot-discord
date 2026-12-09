// /transferir (Yuna Pay): envia moedas para outro membro do servidor.
// Nada é debitado aqui — o comando só abre o painel de confirmação
// (efêmero, só o remetente vê). O pagamento acontece no botão
// Confirmar (yunapayInteractions.js), com o saldo validado de novo e
// o débito+crédito atômicos. O painel expira em 5 minutos.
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
const { formatar, getCarteira } = require('../../database/economy');
const { validarTransferencia, mensagemMotivo, criarRascunho, RASCUNHO_TTL_MS } = require('../../systems/yunapay/transferencias');
const { emojiText } = require('../../utils/emojis');


function containerConfirmacao({ remetente, destinatario, valor, taxa, saldoAntes }) {
  const total = valor + taxa;
  const container = new ContainerBuilder();
  // Cabeçalho sem miniatura: o avatar do remetente aparece só na seção
  // "De" (antes aparecia duas vezes no painel). Título menor (##) com
  // o emoji personalizado da Yuna com dinheiro no lugar do 💸.
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`## ${emojiText('dinheiro')} Yuna Pay`),
    new TextDisplayBuilder().setContent('-# Confirme a transferência abaixo. Nada foi debitado ainda.'),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`${emojiText('usuario')} **De**`),
        new TextDisplayBuilder().setContent(`${remetente}`),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(remetente.displayAvatarURL({ size: 128 }))),
  );
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`${emojiText('usuario')} **Para**`),
        new TextDisplayBuilder().setContent(`${destinatario}`),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(destinatario.displayAvatarURL({ size: 128 }))),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  const linhas = [
    `${emojiText('moeda')} **Valor:** ${formatar(valor)} moedas`,
  ];
  if (taxa > 0) linhas.push(`${emojiText('moeda')} **Taxa:** ${formatar(taxa)} moedas`);
  linhas.push(`${emojiText('maleta')} **Saldo anterior:** ${formatar(saldoAntes)} moedas`);
  linhas.push(`${emojiText('maleta')} **Saldo após o envio:** **${formatar(saldoAntes - total)}** moedas`);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`-# Só você pode confirmar ou cancelar • Expira em ${Math.round(RASCUNHO_TTL_MS / 60000)} minutos`),
  );
  return container;
}

function botoesConfirmacao(guildId, draftId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`btn_yp_confirmar:${guildId}:${draftId}`)
      .setLabel('Confirmar transferência')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`btn_yp_cancelar:${guildId}:${draftId}`)
      .setLabel('Cancelar')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Danger),
  );
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('transferir')
    .setDescription('💸 Transfira moedas para alguém (Yuna Pay)')
    .addUserOption((o) => o.setName('usuario').setDescription('Para quem enviar').setRequired(true))
    .addIntegerOption((o) => o.setName('valor').setDescription('Quantas moedas').setRequired(true).setMinValue(1))
    .addStringOption((o) => o.setName('descricao').setDescription('Descrição da transferência (opcional)').setRequired(false).setMaxLength(200)),
  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({ content: 'O Yuna Pay só funciona dentro de um servidor.', ephemeral: true });
      return;
    }
    const destino = interaction.options.getUser('usuario');
    const valor = interaction.options.getInteger('valor');
    const descricao = interaction.options.getString('descricao') ?? '';

    if (destino.id === interaction.user.id) {
      await interaction.reply({ content: `${emojiText('status_off')} Você não pode transferir pra você mesmo.`, ephemeral: true });
      return;
    }
    if (destino.bot) {
      await interaction.reply({ content: `${emojiText('status_off')} Não dá pra transferir pra bot.`, ephemeral: true });
      return;
    }
    const membroDestino = await interaction.guild.members.fetch(destino.id).catch(() => null);
    if (!membroDestino) {
      await interaction.reply({ content: `${emojiText('status_off')} Essa pessoa não está neste servidor.`, ephemeral: true });
      return;
    }

    const validacao = validarTransferencia({
      guildId: interaction.guild.id,
      remetenteId: interaction.user.id,
      destinatarioId: destino.id,
      valor,
      ehBot: destino.bot,
    });
    if (!validacao.ok) {
      await interaction.reply({ content: `${emojiText('status_off')} ${mensagemMotivo(validacao.motivo, validacao)}`, ephemeral: true });
      return;
    }

    const draft = criarRascunho({
      guildId: interaction.guild.id,
      remetenteId: interaction.user.id,
      destinatarioId: destino.id,
      valor,
      descricao,
    });
    const saldoAntes = getCarteira(interaction.user.id).moedas;
    await interaction.reply({
      components: [
        containerConfirmacao({
          remetente: interaction.user,
          destinatario: destino,
          valor,
          taxa: validacao.taxa,
          saldoAntes,
        }),
        botoesConfirmacao(interaction.guild.id, draft.id),
      ],
      flags: MessageFlags.IsComponentsV2,
      ephemeral: true,
    });
  },
};

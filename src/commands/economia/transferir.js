// /transferir (Yuna Pay): envia moedas para outro membro do servidor.
// Nada é debitado aqui — o comando só abre o cartão de confirmação
// em PNG (efêmero, só o remetente vê). O pagamento acontece no botão
// Confirmar (yunapayInteractions.js), com o saldo validado de novo e
// o débito+crédito atômicos. O cartão expira em 5 minutos.
const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SlashCommandBuilder,
} = require('discord.js');
const { formatar, getCarteira } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { validarTransferencia, mensagemMotivo, criarRascunho, RASCUNHO_TTL_MS } = require('../../systems/yunapay/transferencias');
const { gerarCartaoConfirmacao } = require('../../systems/yunapay/recibo');
const { emojiText, emojiOption } = require('../../utils/emojis');
const { getVisualUsuario } = require('../../systems/loja/store');

function botoesConfirmacao(guildId, draftId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`btn_yp_confirmar:${guildId}:${draftId}`)
      .setLabel('Confirmar transferência')
      .setEmoji(emojiOption('status_on'))
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`btn_yp_cancelar:${guildId}:${draftId}`)
      .setLabel('Cancelar')
      .setEmoji(emojiOption('status_off'))
      .setStyle(ButtonStyle.Danger),
  );
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('transferir')
    .setDescription('💸 Transfira para alguém (Yuna Pay)')
    .addUserOption((o) => o.setName('usuario').setDescription('Para quem enviar').setRequired(true))
    .addIntegerOption((o) => o.setName('valor').setDescription('Quanto enviar').setRequired(true).setMinValue(1))
    .addStringOption((o) => o.setName('descricao').setDescription('Descrição da transferência (opcional)').setRequired(false).setMaxLength(200)),
  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({ content: `${emojiText('status_off')} O /transferir só funciona dentro de um servidor.`, flags: MessageFlags.Ephemeral });
      return;
    }
    const destino = interaction.options.getUser('usuario');
    const valor = interaction.options.getInteger('valor');
    const descricao = interaction.options.getString('descricao') ?? '';

    if (destino.id === interaction.user.id) {
      await interaction.reply({ content: `${emojiText('status_off')} Você não pode transferir para você mesmo.`, flags: MessageFlags.Ephemeral });
      return;
    }
    if (destino.bot) {
      await interaction.reply({ content: `${emojiText('status_off')} Não é possível transferir para um bot.`, flags: MessageFlags.Ephemeral });
      return;
    }
    const membroDestino = await interaction.guild.members.fetch(destino.id).catch(() => null);
    if (!membroDestino) {
      await interaction.reply({ content: `${emojiText('status_off')} Essa pessoa não está neste servidor.`, flags: MessageFlags.Ephemeral });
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
      await interaction.reply({ content: `${emojiText('status_off')} ${mensagemMotivo(validacao.motivo, validacao)}`, flags: MessageFlags.Ephemeral });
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
    const total = valor + validacao.taxa;

    // Defer primeiro: gerar o cartão carrega os avatares e pode
    // passar dos 3s do comando.
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    let buffer;
    try {
      // O cartão é do remetente: fundo e Yuna seguem o tema dele.
      const visual = getVisualUsuario(interaction.user.id);
      buffer = await gerarCartaoConfirmacao({
        avatarYunaURL: interaction.client.user.displayAvatarURL({ size: 128 }),
        remetente: {
          nome: interaction.user.displayName ?? interaction.user.username,
          avatarURL: interaction.user.displayAvatarURL({ size: 128 }),
        },
        destinatario: {
          nome: membroDestino.displayName ?? destino.username,
          avatarURL: destino.displayAvatarURL({ size: 128 }),
        },
        valor,
        taxa: validacao.taxa,
        saldoAntes,
        saldoDepois: saldoAntes - total,
        id: draft.id,
        expiraMinutos: Math.round(RASCUNHO_TTL_MS / 60000),
        tema: visual.tema,
        mostrarYuna: visual.mostrarYuna,
        nomeMoeda: nomeMoeda(interaction.guild.id),
      });
    } catch {
      // Sem cartão, o rascunho expira sozinho — avisa e não trava.
      await interaction.editReply({ content: `${emojiText('status_off')} Não consegui montar o cartão de confirmação. Tenta de novo com /transferir.` }).catch(() => {});
      return;
    }
    const nomeArquivo = `cartao-${draft.id}.png`;
    await interaction.editReply({
      files: [new AttachmentBuilder(buffer, { name: nomeArquivo })],
      components: [
        new MediaGalleryBuilder().addItems(
          new MediaGalleryItemBuilder().setURL(`attachment://${nomeArquivo}`),
        ),
        botoesConfirmacao(interaction.guild.id, draft.id),
      ],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};

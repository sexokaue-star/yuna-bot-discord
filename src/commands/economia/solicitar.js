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
const { nomeMoeda } = require('../../database/config');
const { criarSolicitacao, SOLICITACAO_TTL_MS } = require('../../systems/yunapay/transferencias');
const { getLimites } = require('../../systems/yunapay/limites');
const { emojiText, emojiOption } = require('../../utils/emojis');


function containerSolicitacao({ solicitante, valor, motivo, nomeMoeda: nome = 'moedas' }) {
  const container = new ContainerBuilder();
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${emojiText('dinheiro')} Solicitação de ${nome}`),
        new TextDisplayBuilder().setContent(`${solicitante} pediu **${formatar(valor)} ${nome}** para você.`),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(solicitante.displayAvatarURL({ size: 128 }))),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  const linhas = [`**Valor:** ${formatar(valor)} ${nome} ${emojiText('moeda')}`];
  if (motivo) linhas.push(`**Motivo:** ${motivo}`);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`-# Só você pode aceitar ou recusar • Expira em ${Math.round(SOLICITACAO_TTL_MS / 3600000)} horas • Ao aceitar, o valor é enviado imediatamente`),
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
    .setDescription('💸 Peça a outro membro (Yuna Pay)')
    .addUserOption((o) => o.setName('usuario').setDescription('Para quem pedir').setRequired(true))
    .addIntegerOption((o) => o.setName('valor').setDescription('Quanto pedir').setRequired(true).setMinValue(1))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo do pedido (opcional)').setRequired(false).setMaxLength(200)),
  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({ content: `${emojiText('status_off')} Este comando só funciona dentro de um servidor.`, flags: MessageFlags.Ephemeral });
      return;
    }
    const destino = interaction.options.getUser('usuario');
    const valor = interaction.options.getInteger('valor');
    const motivo = interaction.options.getString('motivo') ?? '';
    const nome = nomeMoeda(interaction.guild.id);

    if (destino.id === interaction.user.id) {
      await interaction.reply({ content: `${emojiText('status_off')} Você não pode pedir ${nome} para você mesmo.`, flags: MessageFlags.Ephemeral });
      return;
    }
    if (destino.bot) {
      await interaction.reply({ content: `${emojiText('status_off')} Não é possível pedir ${nome} para um bot.`, flags: MessageFlags.Ephemeral });
      return;
    }
    const membroDestino = await interaction.guild.members.fetch(destino.id).catch(() => null);
    if (!membroDestino) {
      await interaction.reply({ content: `${emojiText('status_off')} Essa pessoa não está neste servidor.`, flags: MessageFlags.Ephemeral });
      return;
    }
    const lim = getLimites(interaction.guild.id);
    if (valor < lim.minimo) {
      await interaction.reply({ content: `${emojiText('status_off')} O valor mínimo por transferência neste servidor é **${formatar(lim.minimo)} ${nome}**.`, flags: MessageFlags.Ephemeral });
      return;
    }
    if (valor > lim.maximo) {
      await interaction.reply({ content: `${emojiText('status_off')} O valor máximo por transferência neste servidor é **${formatar(lim.maximo)} ${nome}**.`, flags: MessageFlags.Ephemeral });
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
        containerSolicitacao({ solicitante: interaction.user, valor, motivo, nomeMoeda: nome }),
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
        // Components V2 não aceita o campo legado `content` (erro
        // 50035): a menção vai dentro de um container, antes do pedido.
        const mencao = new ContainerBuilder().addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`${destino}`),
        );
        await interaction.channel.send({ components: [mencao, ...payload.components], flags: payload.flags });
        entregue = true;
      } catch {
        entregue = false;
      }
    }
    if (!entregue) {
      await interaction.reply({ content: `${emojiText('status_off')} Não foi possível entregar a solicitação para ${destino} (DM fechada e sem permissão no canal).`, flags: MessageFlags.Ephemeral });
      return;
    }
    await interaction.reply({ content: `${emojiText('moeda')} Solicitação de **${formatar(valor)} ${nome}** enviada para ${destino}. Você será avisado quando houver resposta.`, flags: MessageFlags.Ephemeral });
  },
  containerSolicitacao,
  botoesSolicitacao,
};

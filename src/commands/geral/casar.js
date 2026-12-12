// /casar @usuário — pede alguém em casamento (1.000 moedas da
// carteira de quem pede, debitadas só no aceite). Pedido público
// com botões Aceitar/Recusar só para o alvo, expira em 5 min
// (handler em events/casamentoInteractions.js, regras em
// systems/casamento/store.js). Recusas vão em painel efêmero.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { nomeMoeda } = require('../../database/config');
const { CUSTO_CASAMENTO, criarPedido } = require('../../systems/casamento/store');
const { containerAviso, containerPedido, inteiroFormatado } = require('../../systems/casamento/painel');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('casar')
    .setDescription('Peça alguém em casamento')
    .addUserOption((o) => o.setName('usuario').setDescription('Quem você quer pedir em casamento').setRequired(true)),

  async execute(interaction) {
    const alvo = interaction.options.getUser('usuario', true);
    const avatarUrl = interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
    const nome = nomeMoeda(interaction.guildId);
    const aviso = (linhas, rodape) => interaction.reply({
      components: [containerAviso({ linhas, rodape, avatarUrl })],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      allowedMentions: { parse: [] },
    });

    const r = criarPedido({ deId: interaction.user.id, paraId: alvo.id, paraBot: alvo.bot });
    if (!r.ok) {
      if (r.motivo === 'si-mesmo') {
        return aviso(
          ['• **Você não pode casar com você mesmo**', '  ◦ Escolha outra pessoa para pedir em casamento.'],
          'Um casamento por pessoa',
        );
      }
      if (r.motivo === 'bot') {
        return aviso(
          ['• **Bots não casam**', '  ◦ Escolha um usuário de verdade.'],
          'Um casamento por pessoa',
        );
      }
      if (r.motivo === 'ja-casado' && r.quem === 'de') {
        return aviso(
          [`• **Você já está em um casamento com <@${r.conjugeId}>**`, '  ◦ Encerre o atual com /divorciar antes de pedir outro.'],
          'Um casamento por pessoa',
        );
      }
      if (r.motivo === 'ja-casado') {
        return aviso(
          [`• **<@${alvo.id}> já está em um casamento com <@${r.conjugeId}>**`, '  ◦ Escolha alguém solteiro para pedir.'],
          'Um casamento por pessoa',
        );
      }
      if (r.motivo === 'pedido-pendente') {
        return aviso(
          [
            `• **Você já tem um pedido pendente para <@${r.pedido.paraId}>**`,
            `  ◦ Ele expira <t:${Math.floor(r.pedido.expiraEm / 1000)}:R>; espere a resposta ou a expiração.`,
          ],
          'Um pedido por vez',
        );
      }
      // saldo-insuficiente
      return aviso(
        [
          `• **Saldo insuficiente para casar**`,
          `  ◦ **Custo:** ${inteiroFormatado(CUSTO_CASAMENTO)} ${nome} da carteira (o banco não conta)`,
          `  ◦ **Sua carteira:** ${inteiroFormatado(r.saldo)} ${nome}`,
        ],
        'O custo só é debitado se o pedido for aceito — junte com /daily e /trabalhar ou saque do banco com /sacar',
      );
    }

    return interaction.reply({
      components: [containerPedido({ pedido: r.pedido, guildId: interaction.guildId, avatarUrl })],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { users: [alvo.id] },
    });
  },
};

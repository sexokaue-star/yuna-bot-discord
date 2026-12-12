// /investir: bolsa fictícia da Kurova. Painel público (não
// efêmero) com o preço das cotas, a posição de quem abriu e os
// botões de comprar/vender — só o executor interage. A lógica
// fica em systems/investimento; os cliques e modais são tratados
// em src/events/investirInteractions.js.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerInvestir } = require('../../systems/investimento/painel');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('investir')
    .setDescription('Invista suas moedas na bolsa da Kurova'),
  async execute(interaction) {
    const container = containerInvestir(interaction.user.id, {
      guildId: interaction.guildId,
      avatarUrl: interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null,
    });
    return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};

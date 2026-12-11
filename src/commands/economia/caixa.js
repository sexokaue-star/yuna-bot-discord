// /caixa: select menu com 3 níveis (Comum 250, Rara 1.000,
// Lendária 5.000 moedas da carteira), prêmio sorteado por faixas
// com peso mais XP do nível (respeita o toggle por servidor).
// Limite de uso: cooldown compartilhado de 6h entre qualquer
// nível, com botão de lembrete. A compra acontece no handler do
// menu (interactionCreate), abrindo direto ao escolher — igual à
// /roleta, sem confirmação extra. Lógica em systems/economia.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const {
  faltaCaixa, painelCaixaCooldown, painelCaixaEscolha,
} = require('../../systems/economia/atividades');

module.exports = {
  data: new SlashCommandBuilder().setName('caixa').setDescription('Compre e abra uma caixa de prêmios'),
  async execute(interaction) {
    const falta = faltaCaixa(interaction.user.id);
    if (falta > 0) {
      const container = painelCaixaCooldown({ userId: interaction.user.id, faltaMs: falta });
      return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    }
    const container = painelCaixaEscolha({
      userId: interaction.user.id,
      guildId: interaction.guildId,
    });
    return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};

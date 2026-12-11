// /minerar: minera um minério sorteado por raridade (comum a
// lendário), vende na hora e credita na carteira. Cooldown de
// 30 minutos, independente de /pescar e /caçar.
// Lógica e tabelas em systems/economia/atividades.js.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { coletar, linhaSaldo, painel, tempoRestanteLongo } = require('../../systems/economia/atividades');

module.exports = {
  data: new SlashCommandBuilder().setName('minerar').setDescription('Minere um minério e venda por moedas'),
  async execute(interaction) {
    const r = coletar('minerar', {
      userId: interaction.user.id,
      guildId: interaction.guildId,
      sistemaId: interaction.client.user.id,
    });
    const nome = nomeMoeda(interaction.guildId);
    if (!r.ok) {
      const container = painel({
        emoji: 'picareta',
        titulo: 'Mineração - Kurova',
        texto: `A picareta ainda está esfriando. Minere de novo em **${tempoRestanteLongo(r.faltaMs)}**.`,
        lembrete: { comando: 'minerar', userId: interaction.user.id },
        rodape: 'Enquanto isso, /pescar e /caçar têm cooldown próprio.',
      });
      return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    }
    const container = painel({
      emoji: 'picareta',
      titulo: 'Mineração - Kurova',
      texto: `${interaction.user} minerou **${r.item}** e vendeu na hora!`,
      linhas: [
        `${emojiText('estrela')} **Raridade:** ${r.raridadeRotulo}`,
        `${emojiText('mais')} **+${formatar(r.valor)}** ${emojiText('moeda')} ${nome}`,
        linhaSaldo(r.antes, r.depois, interaction.guildId),
      ],
      lembrete: { comando: 'minerar', userId: interaction.user.id },
      rodape: 'Próxima mineração em 30 minutos',
    });
    return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};

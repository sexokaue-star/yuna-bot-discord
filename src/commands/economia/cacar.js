// /caçar: caça um animal sorteado por raridade (comum a
// lendário), vende na hora e credita na carteira. Cooldown de
// 30 minutos, independente de /pescar e /minerar.
// Lógica e tabelas em systems/economia/atividades.js.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { coletar, linhaSaldo, painel, tempoRestanteLongo } = require('../../systems/economia/atividades');

module.exports = {
  data: new SlashCommandBuilder().setName('caçar').setDescription('Cace um animal e venda por moedas'),
  async execute(interaction) {
    const r = coletar('cacar', {
      userId: interaction.user.id,
      guildId: interaction.guildId,
      sistemaId: interaction.client.user.id,
    });
    const nome = nomeMoeda(interaction.guildId);
    if (!r.ok) {
      const container = painel({
        emoji: 'pata',
        titulo: 'Caça - Kurova',
        texto: `A mata está quieta por enquanto. Cace de novo em **${tempoRestanteLongo(r.faltaMs)}**.`,
        lembrete: { comando: 'cacar', userId: interaction.user.id },
        rodape: 'Enquanto isso, /pescar e /minerar têm cooldown próprio.',
      });
      return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    }
    const container = painel({
      emoji: 'pata',
      titulo: 'Caça - Kurova',
      texto: `${interaction.user} caçou **${r.item}** e vendeu na hora!`,
      linhas: [
        `${emojiText('estrela')} **Raridade:** ${r.raridadeRotulo}`,
        `${emojiText('mais')} **+${formatar(r.valor)}** ${emojiText('moeda')} ${nome}`,
        linhaSaldo(r.antes, r.depois, interaction.guildId),
      ],
      lembrete: { comando: 'cacar', userId: interaction.user.id },
      rodape: 'Próxima caçada em 30 minutos',
    });
    return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};

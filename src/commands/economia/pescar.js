// /pescar: pesca um peixe sorteado por raridade (comum a
// lendário), vende na hora e credita na carteira. Cooldown de
// 30 minutos, independente de /caçar e /minerar.
// Lógica e tabelas em systems/economia/atividades.js.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { coletar, linhaSaldo, painel, tempoRestanteLongo } = require('../../systems/economia/atividades');

module.exports = {
  data: new SlashCommandBuilder().setName('pescar').setDescription('Pesque um peixe e venda por moedas'),
  async execute(interaction) {
    const r = coletar('pescar', {
      userId: interaction.user.id,
      guildId: interaction.guildId,
      sistemaId: interaction.client.user.id,
    });
    const nome = nomeMoeda(interaction.guildId);
    if (!r.ok) {
      const container = painel({
        emoji: 'peixe',
        titulo: 'Pesca - Kurova',
        texto: `Os peixes ainda estão assustados. Pesque de novo em **${tempoRestanteLongo(r.faltaMs)}**.`,
        lembrete: { comando: 'pescar', userId: interaction.user.id },
        rodape: 'Enquanto isso, /caçar e /minerar têm cooldown próprio.',
      });
      return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    }
    const container = painel({
      emoji: 'peixe',
      titulo: 'Pesca - Kurova',
      texto: `${interaction.user} pescou **${r.item}** e vendeu na hora!`,
      linhas: [
        `${emojiText('estrela')} **Raridade:** ${r.raridadeRotulo}`,
        `${emojiText('mais')} **+${formatar(r.valor)}** ${emojiText('moeda')} ${nome}`,
        linhaSaldo(r.antes, r.depois, interaction.guildId),
      ],
      lembrete: { comando: 'pescar', userId: interaction.user.id },
      rodape: 'Próxima pescaria em 30 minutos',
    });
    return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};

// /semanal: 700 moedas a cada 7 dias, no padrão do /daily
// (container V2 sem accent; em cooldown, aviso efêmero com o tempo
// restante). Lógica e cooldown persistido em systems/economia.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { PERIODICOS, linhaSaldo, painel, resgatarPeriodico, tempoRestanteLongo } = require('../../systems/economia/atividades');

module.exports = {
  data: new SlashCommandBuilder().setName('semanal').setDescription('Resgate suas moedas da semana'),
  async execute(interaction) {
    const r = resgatarPeriodico('semanal', {
      userId: interaction.user.id,
      guildId: interaction.guildId,
      sistemaId: interaction.client.user.id,
    });
    const nome = nomeMoeda(interaction.guildId);
    if (!r.ok) {
      const container = painel({
        emoji: 'calendario',
        titulo: 'Semanal - Kurova',
        texto: `Você já coletou sua recompensa semanal! Volte em **${tempoRestanteLongo(r.faltaMs)}**.`,
        lembrete: { comando: 'semanal', userId: interaction.user.id },
        rodape: 'Enquanto isso, o /daily e o /trabalhar continuam rendendo.',
      });
      return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    }
    const container = painel({
      emoji: 'calendario',
      titulo: 'Semanal - Kurova',
      texto: `Você coletou sua **recompensa semanal** com sucesso, ${interaction.user}!`,
      linhas: [
        `${emojiText('mais')} **+${formatar(r.valor)}** ${emojiText('moeda')} ${nome}`,
        linhaSaldo(r.antes, r.depois, interaction.guildId),
      ],
      lembrete: { comando: 'semanal', userId: interaction.user.id },
      rodape: `Próxima recompensa semanal em ${tempoRestanteLongo(PERIODICOS.semanal.cooldownMs)} • Guarde ${nome} comigo: use /depositar`,
    });
    return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};

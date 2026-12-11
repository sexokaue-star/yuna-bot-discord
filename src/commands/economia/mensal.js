// /mensal: 3.000 moedas a cada 30 dias, no padrão do /daily
// (container V2 sem accent; em cooldown, aviso efêmero com o tempo
// restante). Lógica e cooldown persistido em systems/economia.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { PERIODICOS, linhaSaldo, painel, resgatarPeriodico, tempoRestanteLongo } = require('../../systems/economia/atividades');

module.exports = {
  data: new SlashCommandBuilder().setName('mensal').setDescription('Resgate suas moedas do mês'),
  async execute(interaction) {
    const r = resgatarPeriodico('mensal', {
      userId: interaction.user.id,
      guildId: interaction.guildId,
      sistemaId: interaction.client.user.id,
    });
    const nome = nomeMoeda(interaction.guildId);
    if (!r.ok) {
      const container = painel({
        emoji: 'calendario_mais',
        titulo: 'Mensal - Kurova',
        texto: `Você já coletou sua recompensa mensal! Volte em **${tempoRestanteLongo(r.faltaMs)}**.`,
        lembrete: { comando: 'mensal', userId: interaction.user.id },
        rodape: 'Enquanto isso, o /daily, o /semanal e o /trabalhar continuam rendendo.',
      });
      return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    }
    const container = painel({
      emoji: 'calendario_mais',
      titulo: 'Mensal - Kurova',
      texto: `Você coletou sua **recompensa mensal** com sucesso, ${interaction.user}!`,
      linhas: [
        `${emojiText('mais')} **+${formatar(r.valor)}** ${emojiText('moeda')} ${nome}`,
        linhaSaldo(r.antes, r.depois, interaction.guildId),
      ],
      lembrete: { comando: 'mensal', userId: interaction.user.id },
      rodape: `Próxima recompensa mensal em ${tempoRestanteLongo(PERIODICOS.mensal.cooldownMs)} • Guarde ${nome} comigo: use /depositar`,
    });
    return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};

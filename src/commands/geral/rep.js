// /rep: +1 de reputação para outro usuário, uma vez por dia por
// doador. Não pode para si mesmo nem para bot. A contagem persiste
// (eco-novos.json, com backup) e a resposta mostra o total de quem
// recebeu. Lógica em systems/economia/atividades.js.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { emojiText } = require('../../utils/emojis');
const { darRep, painel, tempoRestanteLongo } = require('../../systems/economia/atividades');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rep')
    .setDescription('Dê reputação para outro usuário')
    .addUserOption((o) => o.setName('usuario').setDescription('Quem vai receber +1 de reputação').setRequired(true)),
  async execute(interaction) {
    const alvo = interaction.options.getUser('usuario', true);
    const aviso = (texto, rodape, comLembrete = false) => interaction.reply({
      components: [painel({
        emoji: 'coracao', titulo: 'Reputação - Kurova', texto, rodape,
        lembrete: comLembrete ? { comando: 'rep', userId: interaction.user.id } : null,
      })],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
    if (alvo.id === interaction.user.id) {
      return aviso('Você não pode dar reputação para si mesmo.', 'Escolha alguém da comunidade para reconhecer.');
    }
    if (alvo.bot) {
      return aviso('Bots não acumulam reputação.', 'Escolha um usuário de verdade.');
    }
    const r = darRep({ doadorId: interaction.user.id, alvoId: alvo.id });
    if (!r.ok) {
      return aviso(
        `Você já deu reputação hoje. A próxima libera em **${tempoRestanteLongo(r.faltaMs)}**.`,
        'É uma reputação por dia, para valer de verdade.',
        true,
      );
    }
    const container = painel({
      emoji: 'coracao',
      titulo: 'Reputação - Kurova',
      texto: `${interaction.user} deu **+1 de reputação** para ${alvo}!`,
      linhas: [`${emojiText('estrela')} **Reputação de ${alvo.username}:** ${r.total}`],
      lembrete: { comando: 'rep', userId: interaction.user.id },
      rodape: 'Você pode dar outra reputação amanhã.',
    });
    return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};

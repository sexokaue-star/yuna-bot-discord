// /roubar: tenta roubar 5–15% da carteira de outro usuário (teto
// 500, vítima com pelo menos 100 na carteira; banco intocável).
// Sucesso 40%; falha paga multa de 100 pra vítima e prende 15
// minutos. Cooldown de 2h. Lógica em systems/economia/atividades.js.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { ROUBAR, linhaSaldo, painel, roubar, tempoRestanteLongo } = require('../../systems/economia/atividades');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('roubar')
    .setDescription('Tente roubar moedas da carteira de alguém')
    .addUserOption((o) => o.setName('usuario').setDescription('Quem você quer roubar').setRequired(true)),
  async execute(interaction) {
    const vitima = interaction.options.getUser('usuario', true);
    const nome = nomeMoeda(interaction.guildId);
    const aviso = (texto, rodape, comLembrete = false) => interaction.reply({
      components: [painel({
        emoji: 'dinheiro', titulo: 'Roubar - Kurova', texto, rodape,
        lembrete: comLembrete ? { comando: 'roubar', userId: interaction.user.id } : null,
      })],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });

    if (vitima.id === interaction.user.id) {
      return aviso('Você não pode roubar a si mesmo.', 'Escolha outra vítima — ou guarde suas moedas no banco com /depositar.');
    }
    if (vitima.bot) {
      return aviso('Bots não carregam moedas na carteira.', 'Escolha um usuário de verdade como vítima.');
    }

    const r = roubar({
      userId: interaction.user.id,
      vitimaId: vitima.id,
      guildId: interaction.guildId,
    });
    if (!r.ok) {
      if (r.motivo === 'preso') {
        return aviso(
          `Você está preso! Saia da prisão em **${tempoRestanteLongo(r.faltaMs)}** para tentar roubar de novo.`,
          'Enquanto isso, o /daily e o /trabalhar continuam rendendo.',
          true,
        );
      }
      if (r.motivo === 'cooldown') {
        return aviso(
          `Você já tentou um roubo há pouco. Tente de novo em **${tempoRestanteLongo(r.faltaMs)}**.`,
          'O cooldown do /roubar é de 2h.',
          true,
        );
      }
      return aviso(
        `${vitima} tem só **${formatar(r.carteiraVitima)}** ${nome} na carteira — o roubo precisa de pelo menos **${formatar(ROUBAR.carteiraMinimaVitima)}**.`,
        'Moedas no banco não podem ser roubadas. Escolha outra vítima.',
      );
    }

    const container = r.sucesso
      ? painel({
        emoji: 'dinheiro',
        titulo: 'Roubar - Kurova',
        texto: `${interaction.user} roubou **${formatar(r.valor)}** ${nome} da carteira de ${vitima}!`,
        linhas: [linhaSaldo(r.antes, r.depois, interaction.guildId)],
        lembrete: { comando: 'roubar', userId: interaction.user.id },
        rodape: 'Próximo roubo em 2h • Guarde no banco para ninguém roubar de você: use /depositar',
      })
      : painel({
        emoji: 'cadeado',
        titulo: 'Roubar - Kurova',
        texto: `${interaction.user} foi pego tentando roubar ${vitima} e pagou **${formatar(r.valor)}** ${nome} de multa${r.clamp ? ' (tudo que havia na carteira)' : ''}.`,
        linhas: [linhaSaldo(r.antes, r.depois, interaction.guildId)],
        lembrete: { comando: 'roubar', userId: interaction.user.id },
        rodape: 'Preso por 15 minutos: sem /crime e sem /roubar até sair.',
      });
    return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};

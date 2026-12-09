const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { containerConfigBoasVindas } = require('../../utils/boasVindasComponents');
const { getLimites, setLimites } = require('../../systems/yunapay/limites');
const { emojiText } = require('../../utils/emojis');

// Textos de erro por motivo de validação do setLimites.
const MOTIVOS = {
  'minimo-invalido': 'O mínimo precisa ser um número inteiro maior ou igual a 1.',
  'maximo-invalido': 'O máximo precisa ser um número inteiro maior ou igual ao mínimo.',
  'limite-diario-invalido': 'O limite diário precisa ser um número inteiro maior ou igual a 0 (0 = sem limite).',
  'max-dia-invalido': 'O máx. de transferências por dia precisa ser um número inteiro maior ou igual a 0 (0 = sem limite).',
  'taxa-invalida': 'A taxa precisa estar entre 0 e 0.5 (0 = desativada; 0.05 = 5%).',
};

function formatarLimites(l) {
  return [
    `• Mínimo: **${l.minimo}** moedas`,
    `• Máximo: **${l.maximo}** moedas`,
    `• Limite diário: **${l.limiteDiario === 0 ? 'sem limite' : `${l.limiteDiario} moedas`}**`,
    `• Máx. transferências por dia: **${l.maxTransferenciasDia === 0 ? 'sem limite' : l.maxTransferenciasDia}**`,
    `• Taxa: **${l.taxa === 0 ? 'desativada' : `${(l.taxa * 100).toFixed(1).replace('.', ',')}%`}**`,
  ].join('\n');
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('configurar')
    .setDescription('⚙️ Configure o servidor: boas-vindas e Yuna Pay')
    .addSubcommand((s) =>
      s.setName('boas-vindas').setDescription('👋 Abrir o painel de boas-vindas (só você vê)'),
    )
    .addSubcommand((s) =>
      s
        .setName('yunapay')
        .setDescription('💜 Ajustar um limite do Yuna Pay neste servidor')
        .addStringOption((o) =>
          o
            .setName('campo')
            .setDescription('Qual limite ajustar')
            .setRequired(true)
            .addChoices(
              { name: 'mínimo', value: 'minimo' },
              { name: 'máximo', value: 'maximo' },
              { name: 'limite diário', value: 'limiteDiario' },
              { name: 'máx. transferências por dia', value: 'maxTransferenciasDia' },
              { name: 'taxa', value: 'taxa' },
            ),
        )
        .addNumberOption((o) =>
          o
            .setName('valor')
            .setDescription('Novo valor (taxa em fração: 0.05 = 5%; 0 = desativada)')
            .setRequired(true),
        ),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    if (interaction.options.getSubcommand() === 'boas-vindas') {
      await interaction.reply({
        components: [containerConfigBoasVindas(interaction.guild)],
        flags: MessageFlags.IsComponentsV2,
        ephemeral: true,
      });
      return;
    }

    if (interaction.options.getSubcommand() === 'yunapay') {
      const campo = interaction.options.getString('campo');
      const valor = interaction.options.getNumber('valor');
      const resultado = setLimites(interaction.guild.id, { [campo]: valor });
      if (!resultado.ok) {
        await interaction.reply({
          content: `${emojiText('status_off')} ${MOTIVOS[resultado.motivo] ?? 'Valor inválido.'}\n\n-# Limites atuais:\n${formatarLimites(getLimites(interaction.guild.id))}`,
          ephemeral: true,
        });
        return;
      }
      await interaction.reply({
        content: `${emojiText('status_on')} Limites do Yuna Pay atualizados:\n${formatarLimites(resultado.limites)}`,
        ephemeral: true,
      });
    }
  },
};

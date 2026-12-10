const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { containerConfigBoasVindas } = require('../../utils/boasVindasComponents');
const { getLimites, setLimites } = require('../../systems/yunapay/limites');
const { nomeMoeda, setNomeMoeda, NOME_MOEDA_MIN, NOME_MOEDA_MAX } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');

// Textos de erro por motivo de validação do setLimites.
const MOTIVOS = {
  'minimo-invalido': 'O mínimo precisa ser um número inteiro maior ou igual a 1.',
  'maximo-invalido': 'O máximo precisa ser um número inteiro maior ou igual ao mínimo.',
  'limite-diario-invalido': 'O limite diário precisa ser um número inteiro maior ou igual a 0 (0 = sem limite).',
  'max-dia-invalido': 'O máx. de transferências por dia precisa ser um número inteiro maior ou igual a 0 (0 = sem limite).',
  'taxa-invalida': 'A taxa precisa estar entre 0 e 0.5 (0 = desativada; 0.05 = 5%).',
};

// Textos de erro por motivo de validação do nome da moeda.
const MOTIVOS_MOEDA = {
  vazio: 'Escreve um nome pra moeda.',
  tamanho: `O nome da moeda precisa ter de ${NOME_MOEDA_MIN} a ${NOME_MOEDA_MAX} caracteres.`,
  'quebra-linha': 'O nome da moeda não pode ter quebra de linha.',
  mencao: 'O nome da moeda não pode ter @everyone nem @here.',
  link: 'O nome da moeda não pode ter link.',
};

function formatarLimites(l, guildId) {
  const nome = nomeMoeda(guildId);
  return [
    `• Mínimo: **${l.minimo}** ${nome}`,
    `• Máximo: **${l.maximo}** ${nome}`,
    `• Limite diário: **${l.limiteDiario === 0 ? 'sem limite' : `${l.limiteDiario} ${nome}`}**`,
    `• Máx. transferências por dia: **${l.maxTransferenciasDia === 0 ? 'sem limite' : l.maxTransferenciasDia}**`,
    `• Taxa: **${l.taxa === 0 ? 'desativada' : `${(l.taxa * 100).toFixed(1).replace('.', ',')}%`}**`,
  ].join('\n');
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('configurar')
    .setDescription('⚙️ Configure o servidor: boas-vindas, Yuna Pay e moeda')
    .addSubcommand((s) =>
      s.setName('boas-vindas').setDescription('👋 Abrir o painel de boas-vindas (só você vê)'),
    )
    .addSubcommand((s) =>
      s
        .setName('moeda')
        .setDescription('🪙 Mudar o nome da moeda neste servidor (ex.: Estrelas)')
        .addStringOption((o) =>
          o
            .setName('nome')
            .setDescription(`Novo nome da moeda (${NOME_MOEDA_MIN} a ${NOME_MOEDA_MAX} caracteres)`)
            .setRequired(true)
            .setMinLength(NOME_MOEDA_MIN)
            .setMaxLength(NOME_MOEDA_MAX),
        ),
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
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      });
      return;
    }

    if (interaction.options.getSubcommand() === 'moeda') {
      const guildId = interaction.guild.id;
      const atual = nomeMoeda(guildId);
      const resultado = setNomeMoeda(guildId, interaction.options.getString('nome'));
      if (!resultado.ok) {
        await interaction.reply({
          content: `${emojiText('status_off')} ${MOTIVOS_MOEDA[resultado.motivo] ?? 'Nome inválido.'}\n\n-# Nome atual: **${atual}**`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await interaction.reply({
        content: `${emojiText('status_on')} Nome da moeda neste servidor: **${resultado.anterior}** → **${resultado.nome}**\n-# Vale em /saldo, /loja, /transferir, /extrato, /sacar, /depositar, /solicitar, /daily, /trabalhar, /trabalhos, /top e /perfil.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (interaction.options.getSubcommand() === 'yunapay') {
      const campo = interaction.options.getString('campo');
      const valor = interaction.options.getNumber('valor');
      const resultado = setLimites(interaction.guild.id, { [campo]: valor });
      if (!resultado.ok) {
        await interaction.reply({
          content: `${emojiText('status_off')} ${MOTIVOS[resultado.motivo] ?? 'Valor inválido.'}\n\n-# Limites atuais:\n${formatarLimites(getLimites(interaction.guild.id), interaction.guild.id)}`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await interaction.reply({
        content: `${emojiText('status_on')} Limites do Yuna Pay atualizados:\n${formatarLimites(resultado.limites, interaction.guild.id)}`,
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};

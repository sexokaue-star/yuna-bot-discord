// /logs — central de gerenciamento de logs do servidor.
// Subcomandos: configurar, testar, status, historico, resetar.
// Sem subcomando abre o painel (Components V2, efêmero, só admin).
// Tudo por guildId, tudo desligado por padrão. 28º comando da Yuna.
const {
  AttachmentBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} = require('discord.js');
const store = require('../../systems/logs/store');
const { containerLogs } = require('../../systems/logs/painel');
const { registrarLogTeste, verificarPermissoes } = require('../../systems/logs/dispatcher');
const { filtrar, formatarLinha } = require('../../systems/logs/history');
const { emojiText } = require('../../utils/emojis');

const CATEGORIA_CHOICES = Object.entries(store.CATEGORIAS).map(([id, cat]) => ({
  name: cat.nome,
  value: id,
}));

module.exports = {
  data: new SlashCommandBuilder()
    .setName('logs')
    .setDescription('📋 Central de logs do servidor: categorias, canais e histórico')
    .addSubcommand((s) => s.setName('configurar').setDescription('⚙️ Abrir o painel de configuração de logs'))
    .addSubcommand((s) =>
      s
        .setName('testar')
        .setDescription('🧪 Enviar um log de teste (uma categoria ou todas)')
        .addStringOption((o) =>
          o.setName('categoria').setDescription('Qual categoria testar (vazio = todas as ativas)').addChoices(...CATEGORIA_CHOICES),
        ),
    )
    .addSubcommand((s) => s.setName('status').setDescription('📊 Ver o status dos logs e das permissões'))
    .addSubcommand((s) =>
      s
        .setName('historico')
        .setDescription('🕘 Ver os últimos registros guardados')
        .addStringOption((o) =>
          o.setName('categoria').setDescription('Filtrar por categoria').addChoices(...CATEGORIA_CHOICES),
        )
        .addUserOption((o) => o.setName('usuario').setDescription('Filtrar por responsável ou afetado'))
        .addIntegerOption((o) =>
          o.setName('dias').setDescription('Só registros dos últimos N dias').setMinValue(1).setMaxValue(90),
        ),
    )
    .addSubcommand((s) => s.setName('resetar').setDescription('🔄 Restaurar as configurações de logs padrão (tudo desligado)'))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const guild = interaction.guild;
    if (!guild) {
      await interaction.reply({ content: `${emojiText('status_off')} Os logs só funcionam dentro de um servidor.`, flags: MessageFlags.Ephemeral });
      return;
    }
    const sub = interaction.options.getSubcommand(false);

    // /logs sem subcomando (ou /logs configurar): abre o painel.
    if (!sub || sub === 'configurar') {
      await interaction.reply({
        components: [containerLogs(guild, 'geral')],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'testar') {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const categoria = interaction.options.getString('categoria');
      const resultados = await registrarLogTeste(guild, categoria);
      const linhas = resultados.map((r) => {
        const nome = store.CATEGORIAS[r.categoria]?.nome ?? r.categoria;
        if (r.ok) return `${emojiText('status_on')} **${nome}:** teste enviado.`;
        const motivo = {
          desligado: 'categoria desligada',
          'sem-canal': 'sem canal configurado',
          'sem-permissao': `sem permissão no canal (${(r.faltando ?? []).join(', ')})`,
          'falha-envio': 'falha ao enviar',
        }[r.motivo] ?? r.motivo;
        return `${emojiText('status_off')} **${nome}:** ${motivo}.`;
      });
      await interaction.editReply({
        content: `${emojiText('testar')} **Teste de logs**\n${linhas.join('\n')}\n\n-# Configure a categoria em /logs configurar se algo estiver desligado ou sem canal.`,
      });
      return;
    }

    if (sub === 'status') {
      const config = store.getConfig(guild.id);
      const linhas = Object.entries(store.CATEGORIAS).map(([catId, cat]) => {
        const cfg = config.categorias[catId];
        const status = cfg.ativo ? `${emojiText('status_on')} Ligado` : `${emojiText('status_off')} Desligado`;
        const canal = cfg.canalId ? `<#${cfg.canalId}>` : 'sem canal';
        const nEventos = Object.values(cfg.eventos).filter(Boolean).length;
        let aviso = '';
        if (cfg.ativo && cfg.canalId) {
          const perm = verificarPermissoes(guild, cfg.canalId);
          if (!perm.ok) aviso = ` — ${emojiText('aviso')} ${perm.faltando.join(', ')}`;
          else if (perm.faltando.length > 0) aviso = ` — ${emojiText('aviso')} ${perm.faltando.join(', ')}`;
        }
        return `**${cat.nome}:** ${status} • ${canal} • ${nEventos}/${Object.keys(cat.eventos).length} eventos • ${cfg.formato}${aviso}`;
      });
      await interaction.reply({
        content: `${emojiText('lista')} **Status dos logs — ${guild.name}**\n${linhas.join('\n')}\n\n-# Histórico guardado: **${store.getHistorico(guild.id).length}** registro(s).`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'historico') {
      const categoria = interaction.options.getString('categoria');
      const usuario = interaction.options.getUser('usuario');
      const dias = interaction.options.getInteger('dias');
      const filtros = {};
      if (categoria) filtros.categoria = categoria;
      if (usuario) filtros.usuarioId = usuario.id;
      if (dias) filtros.de = Date.now() - dias * 24 * 60 * 60 * 1000;
      const lista = filtrar(guild.id, filtros).slice(0, 10);
      if (lista.length === 0) {
        await interaction.reply({
          content: `${emojiText('lista')} Nenhum registro encontrado com esses filtros.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await interaction.reply({
        content: `${emojiText('lista')} **Histórico de logs** (${lista.length} mais recentes)\n${lista.map(formatarLinha).join('\n')}`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'resetar') {
      store.resetarGuild(guild.id);
      await interaction.reply({
        content: `${emojiText('status_on')} Configurações de logs restauradas para o padrão: **tudo desligado**, sem canais, sem filtros e histórico limpo.\n\n-# Configure de novo em /logs configurar.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
  },
};

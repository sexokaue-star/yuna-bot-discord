// Evento: interações do painel de LOGS (/logs).
// Listener separado de InteractionCreate (o discord.js chama TODOS
// os listeners; este só trata os customIds logs_*/menu_logs_* e
// ignora o resto — mesmo padrão da loja e da arena).
// Só administradores navegam; qualquer outro recebe rejeição efêmera.
// Regra V2: ao EDITAR uma mensagem V2, nunca usar `content` legado.
// Após deferUpdate, erro precisa de resposta visível (followUp).
const {
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  ContainerBuilder,
  Events,
  MessageFlags,
  PermissionFlagsBits,
  SeparatorBuilder,
  TextDisplayBuilder,
} = require('discord.js');
const { paginaDe } = require('../utils/interacao');
const store = require('../systems/logs/store');
const { containerLogs, botoesNav } = require('../systems/logs/painel');
const { registrarLog, registrarLogTeste, criarCanalLog } = require('../systems/logs/dispatcher');
const { exportarHistorico } = require('../systems/logs/history');
const { emojiText, emojiOption } = require('../utils/emojis');

function ehAdmin(interaction) {
  return interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) ?? false;
}

async function rejeitar(interaction) {
  const payload = { content: `${emojiText('status_off')} Só administradores do servidor configuram os logs.`, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

async function atualizarPainel(interaction, vista, extra = {}) {
  await interaction.update({
    components: [containerLogs(interaction.guild, vista, extra)],
    flags: MessageFlags.IsComponentsV2,
  }).catch(async () => {
    // Edição falhou (mensagem apagada/expirada): responde visível.
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar o painel. Abre o /logs de novo.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

function logConfig(interaction, descricao) {
  // Registra a mudança na categoria Bot (só se ela estiver ativa).
  registrarLog(interaction.guild, 'bot', 'config_alterada', {
    titulo: 'Configuração de logs alterada',
    descricao,
    responsavel: { id: interaction.user.id, nome: interaction.user.username, avatar: interaction.user.displayAvatarURL?.() ?? null },
    chaveDedupe: `logs-config-${interaction.user.id}-${Date.now()}`,
  }).catch(() => {});
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cid = interaction.customId ?? '';
      const ehLogs = cid.startsWith('menu_logs_') || cid.startsWith('btn_logs_') || cid.startsWith('select_logs_');
      if (!ehLogs) return;
      if (!interaction.guild) return;
      if (!ehAdmin(interaction)) { await rejeitar(interaction); return; }

      // ---------- Botões ----------
      if (interaction.isButton()) {
        const [acao, ...resto] = cid.split(':');

        if (acao === 'btn_logs_voltar') {
          await atualizarPainel(interaction, 'geral');
          return;
        }
        if (acao === 'btn_logs_fechar') {
          await interaction.deferUpdate().catch(() => {});
          await interaction.message.delete().catch(async () => {
            await interaction.editReply({
              components: [new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent('-# Painel de logs fechado.'),
              )],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
          });
          return;
        }
        if (acao === 'btn_logs_atualizar') {
          const vista = resto[0] || 'geral';
          await atualizarPainel(interaction, vista);
          return;
        }
        if (acao === 'btn_logs_toggle') {
          const catId = resto[0];
          const cfg = store.getCategoria(interaction.guild.id, catId);
          if (!cfg) return;
          store.atualizarCategoria(interaction.guild.id, catId, { ativo: !cfg.ativo });
          logConfig(interaction, `Categoria **${store.CATEGORIAS[catId].nome}** ${cfg.ativo ? 'desligada' : 'ligada'} por ${interaction.user.username}.`);
          await atualizarPainel(interaction, 'categoria', { catId });
          return;
        }
        if (acao === 'btn_logs_criar_canal') {
          const catId = resto[0];
          await interaction.deferUpdate().catch(() => {});
          try {
            const canal = await criarCanalLog(interaction.guild, catId);
            store.atualizarCategoria(interaction.guild.id, catId, { canalId: canal.id });
            logConfig(interaction, `Canal de logs de **${store.CATEGORIAS[catId].nome}** criado: <#${canal.id}>.`);
            await interaction.editReply({
              components: [containerLogs(interaction.guild, 'categoria', { catId })],
              flags: MessageFlags.IsComponentsV2,
            });
          } catch (err) {
            await interaction.followUp({
              content: `${emojiText('status_off')} Não consegui criar o canal de logs: ${err.message ?? 'sem permissão para gerenciar canais?'}`,
              flags: MessageFlags.Ephemeral,
            }).catch(() => {});
          }
          return;
        }
        if (acao === 'btn_logs_testar') {
          const catId = resto[0];
          await interaction.deferReply({ flags: MessageFlags.Ephemeral });
          const resultados = await registrarLogTeste(interaction.guild, catId);
          const r = resultados[0];
          await interaction.editReply({
            content: r?.ok
              ? `${emojiText('status_on')} Log de teste enviado no canal de **${store.CATEGORIAS[catId].nome}**.`
              : `${emojiText('status_off')} Não consegui testar **${store.CATEGORIAS[catId].nome}**: ${r?.motivo === 'desligado' ? 'categoria desligada' : r?.motivo === 'sem-canal' ? 'sem canal configurado' : r?.motivo === 'sem-permissao' ? 'sem permissão no canal' : r?.motivo ?? 'erro'}.`,
          });
          return;
        }
        if (acao === 'btn_logs_testar_tudo') {
          await interaction.deferReply({ flags: MessageFlags.Ephemeral });
          const resultados = await registrarLogTeste(interaction.guild);
          const linhas = resultados.map((r) => {
            const nome = store.CATEGORIAS[r.categoria]?.nome ?? r.categoria;
            return r.ok ? `${emojiText('status_on')} ${nome}` : `${emojiText('status_off')} ${nome} (${r.motivo})`;
          });
          await interaction.editReply({ content: `${emojiText('testar')} **Teste de todas as categorias**\n${linhas.join('\n')}` });
          return;
        }
        if (acao === 'btn_logs_exportar') {
          await interaction.deferReply({ flags: MessageFlags.Ephemeral });
          const exp = exportarHistorico(interaction.guild.id);
          const anexo = new AttachmentBuilder(Buffer.from(exp.conteudo, 'utf8'), { name: exp.nome });
          await interaction.editReply({
            content: `${emojiText('caixa')} Histórico exportado: **${exp.total}** registro(s).`,
            files: [anexo],
          });
          return;
        }
        if (acao === 'btn_logs_hist_pag') {
          const pagina = paginaDe(resto);
          const cat = resto[1] === 'todas' ? null : resto[1];
          await atualizarPainel(interaction, 'historico', { pagina, categoria: cat });
          return;
        }
        if (acao === 'btn_logs_resetar') {
          const container = new ContainerBuilder();
          container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`# ${emojiText('aviso')} Restaurar padrões?`),
            new TextDisplayBuilder().setContent('Isso desliga todas as categorias, remove os canais configurados, limpa os filtros e apaga o histórico de logs.'),
          );
          container.addSeparatorComponents(new SeparatorBuilder());
          container.addActionRowComponents(
            new ActionRowBuilder().addComponents(
              new ButtonBuilder().setCustomId('btn_logs_resetar_confirmar').setLabel('Sim, restaurar').setStyle(ButtonStyle.Danger).setEmoji(emojiOption('atualizar')),
              new ButtonBuilder().setCustomId('btn_logs_voltar').setLabel('Cancelar').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('seta_esq')),
            ),
          );
          await interaction.update({ components: [container], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'btn_logs_resetar_confirmar') {
          store.resetarGuild(interaction.guild.id);
          logConfig(interaction, `Configurações de logs restauradas para o padrão por ${interaction.user.username}.`);
          await atualizarPainel(interaction, 'geral');
          return;
        }
        return;
      }

      // ---------- Menus ----------
      if (interaction.isStringSelectMenu()) {
        if (cid === 'menu_logs_principal') {
          const vista = interaction.values[0];
          await atualizarPainel(interaction, vista);
          return;
        }
        if (cid === 'menu_logs_categoria') {
          const catId = interaction.values[0];
          if (!store.CATEGORIAS[catId]) return;
          await atualizarPainel(interaction, 'categoria', { catId });
          return;
        }
        if (cid.startsWith('menu_logs_eventos:')) {
          const catId = cid.split(':')[1];
          const cat = store.CATEGORIAS[catId];
          if (!cat) return;
          const ativos = new Set(interaction.values);
          const config = store.getConfig(interaction.guild.id);
          for (const ev of Object.keys(cat.eventos)) config.categorias[catId].eventos[ev] = ativos.has(ev);
          store.setConfig(interaction.guild.id, config);
          await atualizarPainel(interaction, 'categoria', { catId });
          return;
        }
        if (cid.startsWith('menu_logs_formato:')) {
          const catId = cid.split(':')[1];
          store.atualizarCategoria(interaction.guild.id, catId, { formato: interaction.values[0] });
          await atualizarPainel(interaction, 'categoria', { catId });
          return;
        }
        if (cid.startsWith('menu_logs_cor:')) {
          const catId = cid.split(':')[1];
          const cor = store.corPorId(interaction.values[0]);
          if (cor) store.atualizarCategoria(interaction.guild.id, catId, { cor: cor.hex });
          await atualizarPainel(interaction, 'categoria', { catId });
          return;
        }
        if (cid === 'menu_logs_hist_cat') {
          const valor = interaction.values[0];
          await atualizarPainel(interaction, 'historico', { pagina: 1, categoria: valor === 'todas' ? null : valor });
          return;
        }
        return;
      }

      // ---------- Menus de canal / cargo ----------
      if (interaction.isChannelSelectMenu()) {
        if (cid.startsWith('menu_logs_canal:')) {
          const catId = cid.split(':')[1];
          store.atualizarCategoria(interaction.guild.id, catId, { canalId: interaction.values[0] });
          logConfig(interaction, `Canal de logs de **${store.CATEGORIAS[catId].nome}** definido para <#${interaction.values[0]}>.`);
          await atualizarPainel(interaction, 'categoria', { catId });
          return;
        }
        if (cid === 'menu_logs_ignorar_canais') {
          const config = store.getConfig(interaction.guild.id);
          config.ignorarCanais = [...interaction.values];
          store.setConfig(interaction.guild.id, config);
          await atualizarPainel(interaction, 'filtros');
          return;
        }
        return;
      }

      if (interaction.isRoleSelectMenu() && cid === 'menu_logs_ignorar_cargos') {
        const config = store.getConfig(interaction.guild.id);
        config.ignorarCargos = [...interaction.values];
        store.setConfig(interaction.guild.id, config);
        await atualizarPainel(interaction, 'filtros');
        return;
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação de logs:', err);
      if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isChannelSelectMenu() || interaction.isRoleSelectMenu()) {
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: `${emojiText('status_off')} Ocorreu um erro nos logs, tenta de novo.`, flags: MessageFlags.Ephemeral }).catch(() => {});
        } else {
          await interaction.followUp({ content: `${emojiText('status_off')} Ocorreu um erro nos logs, tenta de novo.`, flags: MessageFlags.Ephemeral }).catch(() => {});
        }
      }
    }
  },
};

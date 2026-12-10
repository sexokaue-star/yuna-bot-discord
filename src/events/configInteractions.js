// Evento: interações da Central de Configurações (/config).
// Listener separado de InteractionCreate (o discord.js chama TODOS
// os listeners; este só trata os customIds cfg_*/menu_cfg_*/modal_cfg_*
// e ignora o resto — mesmo padrão da loja, da arena e dos logs).
// Só Administrador ou Gerenciar Servidor navegam; qualquer outro
// recebe rejeição efêmera. Navegação com pilha por usuário (ver
// systems/config/navegacao.js): Voltar, Atualizar, Início, Fechar.
// Regra V2: ao EDITAR uma mensagem V2, nunca usar `content` legado.
// Após deferUpdate, erro precisa de resposta visível (followUp).
const {
  ActionRowBuilder,
  ContainerBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const {
  getCentral,
  getWelcomeChannelId,
  getWelcomeMessage,
  isWelcomeEnabled,
  nomeMoeda,
  parsePalavrasAutomod,
  resetCentral,
  setAutomacoes,
  setAutomod,
  setCargosAuto,
  setCorPainel,
  setDespedidas,
  setEventosCfg,
  setGerais,
  setNomeMoeda,
  setNotificacoes,
  setWelcomeApagarEm,
  setWelcomeChannelId,
  setWelcomeEnabled,
  setWelcomeFormato,
  setWelcomeMessage,
  NOME_MOEDA_MIN,
  NOME_MOEDA_MAX,
} = require('../database/config');
const { containerCentral } = require('../systems/config/painel');
const { navegar, voltar, inicio, vistaAtual } = require('../systems/config/navegacao');
const { enviarDespedida, resolverCanalDespedida } = require('../systems/config/despedidas');
const { containerLogs } = require('../systems/logs/painel');
const { enviarBoasVindas } = require('../utils/boasVindasComponents');
const { registrarLog } = require('../systems/logs/dispatcher');
const { emojiText } = require('../utils/emojis');

const SECOES_VALIDAS = new Set(['boas-vindas', 'despedidas', 'logs', 'moderacao', 'cargos', 'eventos', 'automacoes', 'personalizacao', 'notificacoes', 'gerais']);

const MOTIVOS_MOEDA = {
  vazio: 'Escreve um nome pra moeda.',
  tamanho: `O nome da moeda precisa ter de ${NOME_MOEDA_MIN} a ${NOME_MOEDA_MAX} caracteres.`,
  'quebra-linha': 'O nome da moeda não pode ter quebra de linha.',
  mencao: 'O nome da moeda não pode ter @everyone nem @here.',
  link: 'O nome da moeda não pode ter link.',
};

function ehAdmin(interaction) {
  const p = interaction.memberPermissions;
  return !!p && (p.has(PermissionFlagsBits.Administrator) || p.has(PermissionFlagsBits.ManageGuild));
}

function ehCfg(cid) {
  return cid.startsWith('menu_cfg_') || cid.startsWith('btn_cfg_') || cid.startsWith('modal_cfg_');
}

async function rejeitar(interaction) {
  const payload = { content: `${emojiText('status_off')} Só administradores ou quem tem Gerenciar Servidor configura a Yuna.`, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

// Re-renderiza a vista atual lendo o armazenamento de novo.
async function renderizar(interaction, vista = null) {
  const v = vista ?? vistaAtual(interaction.guild.id, interaction.user.id);
  await interaction.update({
    components: [containerCentral(interaction.guild, v, { userId: interaction.user.id })],
    flags: MessageFlags.IsComponentsV2,
  }).catch(async () => {
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar o painel. Abre o /config de novo.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

// Vai para uma vista (empilha) e renderiza.
async function irPara(interaction, vista) {
  navegar(interaction.guild.id, interaction.user.id, vista);
  await renderizar(interaction, vista);
}

function logConfig(interaction, descricao) {
  registrarLog(interaction.guild, 'bot', 'config_alterada', {
    titulo: 'Configuração alterada na central',
    descricao,
    responsavel: { id: interaction.user.id, nome: interaction.user.username, avatar: interaction.user.displayAvatarURL?.() ?? null },
    chaveDedupe: `config-${interaction.user.id}-${Date.now()}`,
  }).catch(() => {});
}

function modalTexto(customId, titulo, label, valorAtual, maxLength, placeholder = '') {
  const modal = new ModalBuilder().setCustomId(customId).setTitle(titulo);
  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('texto')
        .setLabel(label)
        .setStyle(TextInputStyle.Paragraph)
        .setValue(valorAtual ?? '')
        .setRequired(true)
        .setMaxLength(maxLength)
        .setPlaceholder(placeholder),
    ),
  );
  return modal;
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cid = interaction.customId ?? '';
      if (!ehCfg(cid)) return;
      if (!interaction.guild) return;
      if (!ehAdmin(interaction)) { await rejeitar(interaction); return; }
      const guild = interaction.guild;
      const gid = guild.id;
      const central = () => getCentral(gid);

      // ---------- Botões ----------
      if (interaction.isButton()) {
        const [acao, ...resto] = cid.split(':');

        if (acao === 'btn_cfg_voltar') {
          await renderizar(interaction, voltar(gid, interaction.user.id));
          return;
        }
        if (acao === 'btn_cfg_inicio') {
          await renderizar(interaction, inicio(gid, interaction.user.id));
          return;
        }
        if (acao === 'btn_cfg_atualizar') {
          await renderizar(interaction, resto[0] || vistaAtual(gid, interaction.user.id));
          return;
        }
        if (acao === 'btn_cfg_fechar') {
          await interaction.deferUpdate().catch(() => {});
          await interaction.message.delete().catch(async () => {
            await interaction.editReply({
              components: [new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent('-# Central de configurações fechada.'),
              )],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
          });
          return;
        }
        // Logs: entrega o painel do sistema de logs nesta mensagem.
        if (acao === 'btn_cfg_logs_abrir') {
          await interaction.update({
            components: [containerLogs(guild, 'geral')],
            flags: MessageFlags.IsComponentsV2,
          }).catch(async () => {
            await interaction.followUp({ content: `${emojiText('status_off')} Não consegui abrir os logs. Usa o /logs.`, flags: MessageFlags.Ephemeral }).catch(() => {});
          });
          return;
        }
        if (acao === 'btn_cfg_reset_confirmar') {
          resetCentral(gid);
          logConfig(interaction, `Central de configurações resetada para o padrão por ${interaction.user.username}.`);
          await renderizar(interaction, inicio(gid, interaction.user.id));
          return;
        }
        if (acao === 'btn_cfg_reset_cancelar') {
          await renderizar(interaction, 'gerais');
          return;
        }
        return;
      }

      // ---------- Modais ----------
      if (interaction.isModalSubmit()) {
        const texto = interaction.fields.getTextInputValue('texto');
        if (cid === 'modal_cfg_bv_msg') {
          setWelcomeMessage(gid, texto);
          logConfig(interaction, `Mensagem de boas-vindas alterada por ${interaction.user.username}.`);
          await renderizar(interaction, 'boas-vindas');
          return;
        }
        if (cid === 'modal_cfg_dp_msg') {
          setDespedidas(gid, { message: texto });
          logConfig(interaction, `Mensagem de despedida alterada por ${interaction.user.username}.`);
          await renderizar(interaction, 'despedidas');
          return;
        }
        if (cid === 'modal_cfg_moeda') {
          const res = setNomeMoeda(gid, texto);
          if (!res.ok) {
            await interaction.reply({
              content: `${emojiText('status_off')} ${MOTIVOS_MOEDA[res.motivo] ?? 'Nome inválido.'}\n\n-# Nome atual: **${nomeMoeda(gid)}**`,
              flags: MessageFlags.Ephemeral,
            }).catch(() => {});
            return;
          }
          logConfig(interaction, `Nome da moeda alterado para **${res.nome}** por ${interaction.user.username}.`);
          await interaction.update({
            components: [containerCentral(guild, 'personalizacao', { userId: interaction.user.id })],
            flags: MessageFlags.IsComponentsV2,
          }).catch(async () => {
            await interaction.followUp({ content: `${emojiText('status_on')} Nome da moeda: **${res.nome}**.`, flags: MessageFlags.Ephemeral }).catch(() => {});
          });
          return;
        }
        if (cid === 'modal_cfg_palavras') {
          const palavras = parsePalavrasAutomod(texto);
          setAutomod(gid, { palavras });
          logConfig(interaction, `Lista de palavras do automod atualizada (${palavras.length} palavra(s)) por ${interaction.user.username}.`);
          await renderizar(interaction, 'moderacao');
          return;
        }
        return;
      }

      // ---------- Menus de string ----------
      if (interaction.isStringSelectMenu()) {
        const valor = interaction.values[0];

        if (cid === 'menu_cfg_principal') {
          if (!SECOES_VALIDAS.has(valor)) return;
          await irPara(interaction, valor);
          return;
        }

        // Boas-vindas
        if (cid === 'menu_cfg_bv') {
          if (valor === 'canal') { await irPara(interaction, 'boas-vindas:canal'); return; }
          if (valor === 'mensagem') {
            await interaction.showModal(modalTexto('modal_cfg_bv_msg', 'Mensagem de boas-vindas', 'Mensagem (use {usuario} {nome} {servidor} {membros})', getWelcomeMessage(gid), 500));
            return;
          }
          if (valor === 'formato') { await irPara(interaction, 'boas-vindas:formato'); return; }
          if (valor === 'apagar') { await irPara(interaction, 'boas-vindas:apagar'); return; }
          if (valor === 'toggle') {
            setWelcomeEnabled(gid, !isWelcomeEnabled(gid));
            logConfig(interaction, `Boas-vindas ${isWelcomeEnabled(gid) ? 'ligadas' : 'desligadas'} por ${interaction.user.username}.`);
            await renderizar(interaction, 'boas-vindas');
            return;
          }
          if (valor === 'testar') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const canalId = getWelcomeChannelId(gid);
            const canal = canalId ? await guild.channels.fetch(canalId).catch(() => null) : null;
            if (!canal?.isTextBased()) {
              await interaction.editReply({ content: `${emojiText('status_off')} Não consegui enviar: o canal de boas-vindas não está configurado (ou não tenho permissão nele).` });
              return;
            }
            const enviado = await enviarBoasVindas(canal, interaction.member).catch(() => null);
            await interaction.editReply({
              content: enviado
                ? `${emojiText('status_on')} Mensagem de teste enviada no canal de boas-vindas!`
                : `${emojiText('status_off')} Não consegui enviar: o canal de boas-vindas não está configurado (ou não tenho permissão nele).`,
            });
            return;
          }
          return;
        }
        if (cid === 'menu_cfg_bv_formato') {
          setWelcomeFormato(gid, valor);
          await renderizar(interaction, 'boas-vindas');
          return;
        }
        if (cid === 'menu_cfg_bv_apagar') {
          setWelcomeApagarEm(gid, Number(valor));
          await renderizar(interaction, 'boas-vindas');
          return;
        }

        // Despedidas
        if (cid === 'menu_cfg_dp') {
          if (valor === 'canal') { await irPara(interaction, 'despedidas:canal'); return; }
          if (valor === 'mensagem') {
            await interaction.showModal(modalTexto('modal_cfg_dp_msg', 'Mensagem de despedida', 'Mensagem (use {usuario} {nome} {servidor} {membros})', central().despedidas.message, 500));
            return;
          }
          if (valor === 'formato') { await irPara(interaction, 'despedidas:formato'); return; }
          if (valor === 'toggle') {
            const d = central().despedidas;
            setDespedidas(gid, { enabled: !d.enabled });
            logConfig(interaction, `Despedidas ${!d.enabled ? 'ligadas' : 'desligadas'} por ${interaction.user.username}.`);
            await renderizar(interaction, 'despedidas');
            return;
          }
          if (valor === 'testar') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const canal = resolverCanalDespedida(guild) ?? await guild.channels.fetch(central().despedidas.channelId ?? '').catch(() => null);
            if (!canal?.isTextBased()) {
              await interaction.editReply({ content: `${emojiText('status_off')} Não consegui enviar: nenhum canal de despedida (nem de boas-vindas, nem do sistema) disponível.` });
              return;
            }
            const enviado = await enviarDespedida(canal, interaction.member).catch(() => null);
            await interaction.editReply({
              content: enviado
                ? `${emojiText('status_on')} Mensagem de teste enviada em <#${canal.id}>!`
                : `${emojiText('status_off')} Não consegui enviar a despedida de teste.`,
            });
            return;
          }
          return;
        }
        if (cid === 'menu_cfg_dp_formato') {
          setDespedidas(gid, { formato: valor });
          await renderizar(interaction, 'despedidas');
          return;
        }

        // Moderação
        if (cid === 'menu_cfg_mod') {
          const a = central().automod;
          if (valor === 'toggle') {
            setAutomod(gid, { enabled: !a.enabled });
            logConfig(interaction, `Automod ${!a.enabled ? 'ligado' : 'desligado'} por ${interaction.user.username}.`);
          } else if (valor === 'canal') { await irPara(interaction, 'moderacao:canal'); return; }
          else if (valor === 'cargos') { await irPara(interaction, 'moderacao:cargos'); return; }
          else if (valor === 'palavras') {
            await interaction.showModal(modalTexto('modal_cfg_palavras', 'Palavras bloqueadas', 'Palavras separadas por vírgula', a.palavras.join(', '), 1000, 'ex.: spam, divulgação, link'));
            return;
          } else if (valor === 'convites') setAutomod(gid, { bloquearConvites: !a.bloquearConvites });
          else if (valor === 'links') setAutomod(gid, { bloquearLinks: !a.bloquearLinks });
          else if (valor === 'palavras_toggle') setAutomod(gid, { bloquearPalavras: !a.bloquearPalavras });
          await renderizar(interaction, 'moderacao');
          return;
        }

        // Cargos automáticos
        if (cid === 'menu_cfg_cargos') {
          if (valor === 'toggle') {
            const ca = central().cargosAuto;
            setCargosAuto(gid, { enabled: !ca.enabled });
            logConfig(interaction, `Cargos automáticos ${!ca.enabled ? 'ligados' : 'desligados'} por ${interaction.user.username}.`);
            await renderizar(interaction, 'cargos');
            return;
          }
          if (valor === 'cargos') { await irPara(interaction, 'cargos:cargos'); return; }
          return;
        }

        // Eventos
        if (cid === 'menu_cfg_eventos') {
          const e = central().eventos;
          if (valor === 'canal') { await irPara(interaction, 'eventos:canal'); return; }
          if (valor === 'criacao') setEventosCfg(gid, { anunciarCriacao: !e.anunciarCriacao });
          else if (valor === 'inicio') setEventosCfg(gid, { anunciarInicio: !e.anunciarInicio });
          else if (valor === 'fim') setEventosCfg(gid, { anunciarFim: !e.anunciarFim });
          await renderizar(interaction, 'eventos');
          return;
        }

        // Automações
        if (cid === 'menu_cfg_auto') {
          const a = central().automacoes;
          if (valor === 'levelup') setAutomacoes(gid, { levelUpEnabled: !a.levelUpEnabled });
          else if (valor === 'canal') { await irPara(interaction, 'automacoes:canal'); return; }
          else if (valor === 'mencao') setAutomacoes(gid, { mencaoEnabled: !a.mencaoEnabled });
          await renderizar(interaction, 'automacoes');
          return;
        }

        // Personalização
        if (cid === 'menu_cfg_pers') {
          if (valor === 'moeda') {
            await interaction.showModal(modalTexto('modal_cfg_moeda', 'Nome da moeda', `Nome da moeda (${NOME_MOEDA_MIN} a ${NOME_MOEDA_MAX} caracteres)`, nomeMoeda(gid), 20));
            return;
          }
          if (valor === 'cor') { await irPara(interaction, 'personalizacao:cor'); return; }
          return;
        }
        if (cid === 'menu_cfg_pers_cor') {
          const res = setCorPainel(gid, valor);
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Cor inválida.`, flags: MessageFlags.Ephemeral }).catch(() => {});
            return;
          }
          logConfig(interaction, `Cor dos painéis alterada por ${interaction.user.username}.`);
          await renderizar(interaction, 'personalizacao');
          return;
        }

        // Notificações
        if (cid === 'menu_cfg_notif') {
          const n = central().notificacoes;
          if (valor === 'canal') { await irPara(interaction, 'notificacoes:canal'); return; }
          if (valor === 'levelup') setAutomacoes(gid, { levelUpEnabled: !central().automacoes.levelUpEnabled });
          else if (valor === 'anuncios') setNotificacoes(gid, { anunciosBot: !n.anunciosBot });
          await renderizar(interaction, 'notificacoes');
          return;
        }

        // Gerais
        if (cid === 'menu_cfg_geral') {
          if (valor === 'xp') {
            setGerais(gid, { xpEnabled: !central().gerais.xpEnabled });
            logConfig(interaction, `XP ${!central().gerais.xpEnabled ? 'ligado' : 'desligado'} neste servidor por ${interaction.user.username}.`);
            await renderizar(interaction, 'gerais');
            return;
          }
          if (valor === 'reset') { await irPara(interaction, 'gerais:reset'); return; }
          return;
        }
        return;
      }

      // ---------- Menus de canal ----------
      if (interaction.isChannelSelectMenu()) {
        const canalId = interaction.values[0];
        if (cid === 'menu_cfg_bv_canal') {
          setWelcomeChannelId(gid, canalId);
          logConfig(interaction, `Canal de boas-vindas definido para <#${canalId}> por ${interaction.user.username}.`);
          await renderizar(interaction, 'boas-vindas');
          return;
        }
        if (cid === 'menu_cfg_dp_canal') {
          setDespedidas(gid, { channelId: canalId });
          await renderizar(interaction, 'despedidas');
          return;
        }
        if (cid === 'menu_cfg_mod_canal') {
          setAutomod(gid, { canalAvisosId: canalId });
          await renderizar(interaction, 'moderacao');
          return;
        }
        if (cid === 'menu_cfg_eventos_canal') {
          setEventosCfg(gid, { canalId });
          await renderizar(interaction, 'eventos');
          return;
        }
        if (cid === 'menu_cfg_auto_canal') {
          setAutomacoes(gid, { levelUpChannelId: canalId });
          await renderizar(interaction, 'automacoes');
          return;
        }
        if (cid === 'menu_cfg_notif_canal') {
          setNotificacoes(gid, { canalId });
          await renderizar(interaction, 'notificacoes');
          return;
        }
        return;
      }

      // ---------- Menus de cargo ----------
      if (interaction.isRoleSelectMenu()) {
        if (cid === 'menu_cfg_mod_cargos') {
          setAutomod(gid, { cargosMod: [...interaction.values] });
          await renderizar(interaction, 'moderacao');
          return;
        }
        if (cid === 'menu_cfg_cargos_roles') {
          setCargosAuto(gid, { roleIds: [...interaction.values] });
          await renderizar(interaction, 'cargos');
          return;
        }
        return;
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação da central (/config):', err);
      if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isChannelSelectMenu() || interaction.isRoleSelectMenu() || interaction.isModalSubmit()) {
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: `${emojiText('status_off')} Ocorreu um erro na central, tenta de novo.`, flags: MessageFlags.Ephemeral }).catch(() => {});
        } else {
          await interaction.followUp({ content: `${emojiText('status_off')} Ocorreu um erro na central, tenta de novo.`, flags: MessageFlags.Ephemeral }).catch(() => {});
        }
      }
    }
  },
};

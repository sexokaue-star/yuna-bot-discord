// Evento: interações da Central de Configurações (/config),
// incluindo a seção Logs inteira (não há comando de logs separado).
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
  AttachmentBuilder,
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
const { containerCentral, normalizarVista } = require('../systems/config/painel');
const { navegar, voltar, inicio, substituir, vistaAtual } = require('../systems/config/navegacao');
const { enviarDespedida, resolverCanalDespedida } = require('../systems/config/despedidas');
const { SUBSECOES, filtrosHistorico, vistaHistorico } = require('../systems/logs/painel');
const logsStore = require('../systems/logs/store');
const { registrarLog, registrarLogTeste, criarCanalLog } = require('../systems/logs/dispatcher');
const { exportarHistorico } = require('../systems/logs/history');
const { getLimites, setLimites } = require('../systems/yunapay/limites');
const { enviarBoasVindas } = require('../utils/boasVindasComponents');
const { emojiText } = require('../utils/emojis');

const SECOES_VALIDAS = new Set(['boas-vindas', 'despedidas', 'logs', 'moderacao', 'cargos', 'avisos', 'personalizacao', 'yunapay', 'gerais']);
// Painéis abertos antes da fusão: os valores antigos do menu
// principal caem nas subvistas equivalentes de Avisos e automações.
const SECOES_LEGADAS = { eventos: 'avisos:eventos', automacoes: 'avisos', notificacoes: 'avisos' };

const MOTIVOS_MOEDA = {
  vazio: 'Informe um nome para a moeda.',
  tamanho: `O nome da moeda precisa ter de ${NOME_MOEDA_MIN} a ${NOME_MOEDA_MAX} caracteres.`,
  'quebra-linha': 'O nome da moeda não pode ter quebra de linha.',
  mencao: 'O nome da moeda não pode ter @everyone nem @here.',
  link: 'O nome da moeda não pode ter link.',
};

const MOTIVOS_YUNAPAY = {
  'minimo-invalido': 'O mínimo precisa ser um número inteiro maior ou igual a 1.',
  'maximo-invalido': 'O máximo precisa ser um número inteiro maior ou igual ao mínimo.',
  'limite-diario-invalido': 'O limite diário precisa ser um número inteiro maior ou igual a 0 (0 = sem limite).',
  'max-dia-invalido': 'O máx. de transferências por dia precisa ser um número inteiro maior ou igual a 0 (0 = sem limite).',
  'taxa-invalida': 'A taxa precisa estar entre 0% e 50% (0 = desativada).',
};

const CAMPOS_YUNAPAY = {
  minimo: { rotulo: 'Mínimo por transferência', unidade: 'moeda' },
  maximo: { rotulo: 'Máximo por transferência', unidade: 'moeda' },
  limiteDiario: { rotulo: 'Limite diário', unidade: 'moeda' },
  maxTransferenciasDia: { rotulo: 'Máx. transferências por dia', unidade: 'vezes' },
  taxa: { rotulo: 'Taxa', unidade: 'porcentagem' },
};

function ehAdmin(interaction) {
  const p = interaction.memberPermissions;
  return !!p && (p.has(PermissionFlagsBits.Administrator) || p.has(PermissionFlagsBits.ManageGuild));
}

function ehCfg(cid) {
  return cid.startsWith('menu_cfg_') || cid.startsWith('btn_cfg_') || cid.startsWith('modal_cfg_');
}

// Todo controle da central termina com :<executorId>. Separa a base
// (com os parâmetros) do executor para conferir quem pode navegar.
function separarExecutor(cid) {
  const i = cid.lastIndexOf(':');
  if (i < 0) return { base: cid, executorId: null };
  return { base: cid.slice(0, i), executorId: cid.slice(i + 1) };
}

async function rejeitar(interaction, mensagem = 'Só administradores ou quem tem Gerenciar Servidor configura a Kurova.') {
  const payload = { content: `${emojiText('status_off')} ${mensagem}`, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

// Re-renderiza a vista atual lendo o armazenamento de novo.
async function renderizar(interaction, vista = null) {
  const pedida = vista ?? vistaAtual(interaction.guild.id, interaction.user.id);
  const v = normalizarVista(pedida);
  if (v !== pedida && vistaAtual(interaction.guild.id, interaction.user.id) === pedida) {
    substituir(interaction.guild.id, interaction.user.id, v);
  }
  await interaction.update({
    components: [containerCentral(interaction.guild, v, { userId: interaction.user.id })],
    flags: MessageFlags.IsComponentsV2,
  }).catch(async () => {
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar o painel. Abra o /config novamente.`,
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

function modalTexto(customId, titulo, label, valorAtual, maxLength, placeholder = '', userId = null) {
  const modal = new ModalBuilder().setCustomId(userId ? `${customId}:${userId}` : customId).setTitle(titulo.slice(0, 45));
  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('texto')
        .setLabel(label.slice(0, 45))
        .setStyle(TextInputStyle.Paragraph)
        .setValue(valorAtual ?? '')
        .setRequired(true)
        .setMaxLength(maxLength)
        .setPlaceholder(placeholder),
    ),
  );
  return modal;
}

function modalYunaPay(campo, guildId, userId) {
  const info = CAMPOS_YUNAPAY[campo];
  const atual = getLimites(guildId)[campo];
  const valorAtual = campo === 'taxa' ? String(Number((atual * 100).toFixed(2))).replace('.', ',') : String(atual);
  const label = campo === 'taxa'
    ? 'Taxa em % (0 = desativada, máx. 50)'
    : campo === 'maxTransferenciasDia'
      ? 'Valor (0 = sem limite)'
      : campo === 'limiteDiario'
        ? `Valor em ${nomeMoeda(guildId)} (0 = sem limite)`
        : `Valor em ${nomeMoeda(guildId)}`;
  const modal = new ModalBuilder().setCustomId(`modal_cfg_yunapay:${campo}:${userId}`).setTitle(`Transferências — ${info.rotulo}`.slice(0, 45));
  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('texto')
        .setLabel(label.slice(0, 45))
        .setStyle(TextInputStyle.Short)
        .setValue(valorAtual)
        .setRequired(true)
        .setMaxLength(20),
    ),
  );
  return modal;
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cidOriginal = interaction.customId ?? '';
      if (!ehCfg(cidOriginal)) return;
      if (!interaction.guild) {
        await rejeitar(interaction, 'A Central de Configurações só funciona dentro de um servidor — use o /config em um servidor.');
        return;
      }
      const { base: cid, executorId } = separarExecutor(cidOriginal);
      if (!executorId || executorId !== interaction.user.id) {
        await rejeitar(interaction, 'Só quem abriu o /config pode navegar nesta central.');
        return;
      }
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
          await renderizar(interaction, resto.join(':') || vistaAtual(gid, interaction.user.id));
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
        // ---------- Logs (dentro do /config) ----------
        if (acao === 'btn_cfg_logs_toggle') {
          const catId = resto[0];
          const cfg = logsStore.getCategoria(gid, catId);
          if (!cfg) return;
          logsStore.atualizarCategoria(gid, catId, { ativo: !cfg.ativo });
          logConfig(interaction, `Categoria de logs **${logsStore.CATEGORIAS[catId].nome}** ${cfg.ativo ? 'desligada' : 'ligada'} por ${interaction.user.username}.`);
          await renderizar(interaction, `logs:categoria:${catId}`);
          return;
        }
        if (acao === 'btn_cfg_logs_criar_canal') {
          const catId = resto[0];
          if (!logsStore.CATEGORIAS[catId]) return;
          await interaction.deferUpdate().catch(() => {});
          try {
            const canal = await criarCanalLog(guild, catId);
            logsStore.atualizarCategoria(gid, catId, { canalId: canal.id });
            logConfig(interaction, `Canal de logs de **${logsStore.CATEGORIAS[catId].nome}** criado: <#${canal.id}>.`);
            await interaction.editReply({
              components: [containerCentral(guild, `logs:categoria:${catId}`, { userId: interaction.user.id })],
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
        if (acao === 'btn_cfg_logs_testar') {
          const catId = resto[0];
          if (!logsStore.CATEGORIAS[catId]) return;
          await interaction.deferReply({ flags: MessageFlags.Ephemeral });
          const resultados = await registrarLogTeste(guild, catId);
          const r = resultados[0];
          const motivo = {
            desligado: 'categoria desligada',
            'sem-canal': 'sem canal configurado',
            'sem-permissao': `sem permissão no canal (${(r?.faltando ?? []).join(', ')})`,
            'falha-envio': 'falha ao enviar',
          }[r?.motivo] ?? r?.motivo ?? 'erro';
          await interaction.editReply({
            content: r?.ok
              ? `${emojiText('status_on')} Log de teste enviado no canal de **${logsStore.CATEGORIAS[catId].nome}**.`
              : `${emojiText('status_off')} Não consegui testar **${logsStore.CATEGORIAS[catId].nome}**: ${motivo}.`,
          });
          return;
        }
        if (acao === 'btn_cfg_logs_testar_tudo') {
          await interaction.deferReply({ flags: MessageFlags.Ephemeral });
          const resultados = await registrarLogTeste(guild);
          const linhas = resultados.map((r) => {
            const nome = logsStore.CATEGORIAS[r.categoria]?.nome ?? r.categoria;
            return r.ok ? `${emojiText('status_on')} ${nome}` : `${emojiText('status_off')} ${nome} (${r.motivo})`;
          });
          await interaction.editReply({ content: `${emojiText('testar')} **Teste de todas as categorias de logs**\n${linhas.join('\n')}` });
          return;
        }
        if (acao === 'btn_cfg_logs_exportar') {
          await interaction.deferReply({ flags: MessageFlags.Ephemeral });
          const estado = {
            categoria: logsStore.CATEGORIAS[resto[0]] ? resto[0] : null,
            periodo: resto[1] ?? 'todos',
            usuarioId: resto[2] && resto[2] !== 'todos' ? resto[2] : null,
          };
          const exp = exportarHistorico(gid, filtrosHistorico(estado));
          const anexo = new AttachmentBuilder(Buffer.from(exp.conteudo, 'utf8'), { name: exp.nome });
          await interaction.editReply({
            content: `${emojiText('caixa')} Histórico de logs exportado: **${exp.total}** registro(s).`,
            files: [anexo],
          });
          return;
        }
        if (acao === 'btn_cfg_logs_hist_pag') {
          const vista = vistaHistorico({
            pagina: Number.parseInt(resto[0], 10) || 1,
            categoria: logsStore.CATEGORIAS[resto[1]] ? resto[1] : null,
            periodo: resto[2] ?? 'todos',
            usuarioId: resto[3] && resto[3] !== 'todos' ? resto[3] : null,
          });
          substituir(gid, interaction.user.id, vista);
          await renderizar(interaction, vista);
          return;
        }
        if (acao === 'btn_cfg_logs_hist_limpar') {
          const vista = 'logs:historico:1:todas:todos:todos';
          substituir(gid, interaction.user.id, vista);
          await renderizar(interaction, vista);
          return;
        }
        if (acao === 'btn_cfg_logs_resetar') {
          await irPara(interaction, 'logs:resetar');
          return;
        }
        if (acao === 'btn_cfg_logs_resetar_confirmar') {
          logsStore.resetarGuild(gid);
          logConfig(interaction, `Configurações de logs restauradas para o padrão por ${interaction.user.username}.`);
          inicio(gid, interaction.user.id);
          await irPara(interaction, 'logs');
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
        if (cid.startsWith('modal_cfg_yunapay:')) {
          const campo = cid.split(':')[1];
          if (!CAMPOS_YUNAPAY[campo]) return;
          const bruto = texto.trim().replace(/\s+/g, '');
          let valor;
          if (campo === 'taxa') {
            valor = Number(bruto.replace(',', '.')) / 100;
            if (!Number.isFinite(valor)) valor = Number.NaN;
          } else {
            valor = /^\d+$/.test(bruto) ? Number(bruto) : Number.NaN;
          }
          const res = Number.isNaN(valor)
            ? { ok: false, motivo: campo === 'taxa' ? 'taxa-invalida' : campo === 'minimo' ? 'minimo-invalido' : campo === 'maximo' ? 'maximo-invalido' : campo === 'limiteDiario' ? 'limite-diario-invalido' : 'max-dia-invalido' }
            : setLimites(gid, { [campo]: valor });
          if (!res.ok) {
            await interaction.reply({
              content: `${emojiText('status_off')} ${MOTIVOS_YUNAPAY[res.motivo] ?? 'Valor inválido.'}`,
              flags: MessageFlags.Ephemeral,
            }).catch(() => {});
            return;
          }
          logConfig(interaction, `Limite de transferências (${CAMPOS_YUNAPAY[campo].rotulo}) alterado por ${interaction.user.username}.`);
          await interaction.update({
            components: [containerCentral(guild, 'yunapay', { userId: interaction.user.id })],
            flags: MessageFlags.IsComponentsV2,
          }).catch(async () => {
            await interaction.followUp({ content: `${emojiText('status_on')} Limites de transferências atualizados.`, flags: MessageFlags.Ephemeral }).catch(() => {});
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
          const destino = SECOES_VALIDAS.has(valor) ? valor : SECOES_LEGADAS[valor];
          if (!destino) return;
          await irPara(interaction, destino);
          return;
        }

        // Logs: subseções, categorias e filtros do histórico
        if (cid === 'menu_cfg_logs_secao') {
          const sub = SUBSECOES[valor];
          if (!sub) return;
          await irPara(interaction, sub.vista);
          return;
        }
        if (cid === 'menu_cfg_logs_categoria') {
          if (!logsStore.CATEGORIAS[valor]) return;
          await irPara(interaction, `logs:categoria:${valor}`);
          return;
        }
        if (cid.startsWith('menu_cfg_logs_eventos:')) {
          const catId = cid.split(':')[1];
          const cat = logsStore.CATEGORIAS[catId];
          if (!cat) return;
          const ativos = new Set(interaction.values);
          const config = logsStore.getConfig(gid);
          for (const ev of Object.keys(cat.eventos)) config.categorias[catId].eventos[ev] = ativos.has(ev);
          logsStore.setConfig(gid, config);
          await renderizar(interaction, `logs:categoria:${catId}`);
          return;
        }
        if (cid.startsWith('menu_cfg_logs_formato:')) {
          const catId = cid.split(':')[1];
          if (!logsStore.CATEGORIAS[catId]) return;
          logsStore.atualizarCategoria(gid, catId, { formato: valor });
          await renderizar(interaction, `logs:categoria:${catId}`);
          return;
        }
        if (cid.startsWith('menu_cfg_logs_cor:')) {
          const catId = cid.split(':')[1];
          if (!logsStore.CATEGORIAS[catId]) return;
          const cor = logsStore.corPorId(valor);
          if (cor) logsStore.atualizarCategoria(gid, catId, { cor: cor.hex });
          await renderizar(interaction, `logs:categoria:${catId}`);
          return;
        }
        if (cid.startsWith('menu_cfg_logs_hist_cat:')) {
          const [, periodo, usuario] = cid.split(':');
          const vista = vistaHistorico({
            pagina: 1,
            categoria: logsStore.CATEGORIAS[valor] ? valor : null,
            periodo: periodo ?? 'todos',
            usuarioId: usuario && usuario !== 'todos' ? usuario : null,
          });
          substituir(gid, interaction.user.id, vista);
          await renderizar(interaction, vista);
          return;
        }
        if (cid.startsWith('menu_cfg_logs_hist_periodo:')) {
          const [, categoria, usuario] = cid.split(':');
          const vista = vistaHistorico({
            pagina: 1,
            categoria: logsStore.CATEGORIAS[categoria] ? categoria : null,
            periodo: valor,
            usuarioId: usuario && usuario !== 'todos' ? usuario : null,
          });
          substituir(gid, interaction.user.id, vista);
          await renderizar(interaction, vista);
          return;
        }

        // Transferências: escolher o limite abre o modal de valor
        if (cid === 'menu_cfg_yunapay') {
          if (!CAMPOS_YUNAPAY[valor]) return;
          await interaction.showModal(modalYunaPay(valor, gid, interaction.user.id));
          return;
        }

        // Boas-vindas
        if (cid === 'menu_cfg_bv') {
          if (valor === 'canal') { await irPara(interaction, 'boas-vindas:canal'); return; }
          if (valor === 'mensagem') {
            await interaction.showModal(modalTexto('modal_cfg_bv_msg', 'Mensagem de boas-vindas', 'Mensagem', getWelcomeMessage(gid), 500, 'Use {usuario} {nome} {servidor} {membros}', interaction.user.id));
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
            await interaction.showModal(modalTexto('modal_cfg_dp_msg', 'Mensagem de despedida', 'Mensagem', central().despedidas.message, 500, 'Use {usuario} {nome} {servidor} {membros}', interaction.user.id));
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
            await interaction.showModal(modalTexto('modal_cfg_palavras', 'Palavras bloqueadas', 'Palavras separadas por vírgula', a.palavras.join(', '), 1000, 'ex.: spam, divulgação, link', interaction.user.id));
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

        // Avisos e automações (seção fundida; customIds antigos
        // de Eventos/Automações/Notificações continuam aceitos e
        // gravam nas mesmas chaves eventos/automacoes/notificacoes)
        if (cid === 'menu_cfg_avisos') {
          if (valor === 'canal') { await irPara(interaction, 'avisos:canal'); return; }
          if (valor === 'eventos') { await irPara(interaction, 'avisos:eventos'); return; }
          if (valor === 'levelup') { await irPara(interaction, 'avisos:levelup'); return; }
          if (valor === 'mencao') setAutomacoes(gid, { mencaoEnabled: !central().automacoes.mencaoEnabled });
          else if (valor === 'anuncios') setNotificacoes(gid, { anunciosBot: !central().notificacoes.anunciosBot });
          await renderizar(interaction, 'avisos');
          return;
        }
        if (cid === 'menu_cfg_avisos_eventos' || cid === 'menu_cfg_eventos') {
          const e = central().eventos;
          if (valor === 'canal') { await irPara(interaction, 'avisos:eventos:canal'); return; }
          if (valor === 'criacao') setEventosCfg(gid, { anunciarCriacao: !e.anunciarCriacao });
          else if (valor === 'inicio') setEventosCfg(gid, { anunciarInicio: !e.anunciarInicio });
          else if (valor === 'fim') setEventosCfg(gid, { anunciarFim: !e.anunciarFim });
          await renderizar(interaction, 'avisos:eventos');
          return;
        }
        if (cid === 'menu_cfg_avisos_levelup') {
          if (valor === 'toggle') setAutomacoes(gid, { levelUpEnabled: !central().automacoes.levelUpEnabled });
          else if (valor === 'canal') { await irPara(interaction, 'avisos:levelup:canal'); return; }
          await renderizar(interaction, 'avisos:levelup');
          return;
        }
        if (cid === 'menu_cfg_auto') {
          const a = central().automacoes;
          if (valor === 'canal') { await irPara(interaction, 'avisos:levelup:canal'); return; }
          if (valor === 'levelup') {
            setAutomacoes(gid, { levelUpEnabled: !a.levelUpEnabled });
            await renderizar(interaction, 'avisos:levelup');
            return;
          }
          if (valor === 'mencao') setAutomacoes(gid, { mencaoEnabled: !a.mencaoEnabled });
          await renderizar(interaction, 'avisos');
          return;
        }
        if (cid === 'menu_cfg_notif') {
          const n = central().notificacoes;
          if (valor === 'canal') { await irPara(interaction, 'avisos:canal'); return; }
          if (valor === 'levelup') {
            setAutomacoes(gid, { levelUpEnabled: !central().automacoes.levelUpEnabled });
            await renderizar(interaction, 'avisos:levelup');
            return;
          }
          if (valor === 'anuncios') setNotificacoes(gid, { anunciosBot: !n.anunciosBot });
          await renderizar(interaction, 'avisos');
          return;
        }

        // Personalização
        if (cid === 'menu_cfg_pers') {
          if (valor === 'moeda') {
            await interaction.showModal(modalTexto('modal_cfg_moeda', 'Nome da moeda', `Nome da moeda (${NOME_MOEDA_MIN} a ${NOME_MOEDA_MAX} caracteres)`, nomeMoeda(gid), 20, '', interaction.user.id));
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
        if (cid === 'menu_cfg_avisos_canal' || cid === 'menu_cfg_notif_canal') {
          setNotificacoes(gid, { canalId });
          await renderizar(interaction, 'avisos');
          return;
        }
        if (cid === 'menu_cfg_avisos_eventos_canal' || cid === 'menu_cfg_eventos_canal') {
          setEventosCfg(gid, { canalId });
          await renderizar(interaction, 'avisos:eventos');
          return;
        }
        if (cid === 'menu_cfg_avisos_levelup_canal' || cid === 'menu_cfg_auto_canal') {
          setAutomacoes(gid, { levelUpChannelId: canalId });
          await renderizar(interaction, 'avisos:levelup');
          return;
        }
        if (cid.startsWith('menu_cfg_logs_canal:')) {
          const catId = cid.split(':')[1];
          if (!logsStore.CATEGORIAS[catId]) return;
          logsStore.atualizarCategoria(gid, catId, { canalId });
          logConfig(interaction, `Canal de logs de **${logsStore.CATEGORIAS[catId].nome}** definido para <#${canalId}>.`);
          await renderizar(interaction, `logs:categoria:${catId}`);
          return;
        }
        if (cid === 'menu_cfg_logs_ignorar_canais') {
          const config = logsStore.getConfig(gid);
          config.ignorarCanais = [...interaction.values];
          logsStore.setConfig(gid, config);
          await renderizar(interaction, 'logs:filtros');
          return;
        }
        return;
      }

      // ---------- Menus de usuário (filtro do histórico de logs) ----------
      if (interaction.isUserSelectMenu?.() && cid.startsWith('menu_cfg_logs_hist_usuario:')) {
        const [, categoria, periodo] = cid.split(':');
        const vista = vistaHistorico({
          pagina: 1,
          categoria: logsStore.CATEGORIAS[categoria] ? categoria : null,
          periodo: periodo ?? 'todos',
          usuarioId: interaction.values[0] ?? null,
        });
        substituir(gid, interaction.user.id, vista);
        await renderizar(interaction, vista);
        return;
      }

      // ---------- Menus de cargo ----------
      if (interaction.isRoleSelectMenu()) {
        if (cid === 'menu_cfg_mod_cargos') {
          setAutomod(gid, { cargosMod: [...interaction.values] });
          await renderizar(interaction, 'moderacao');
          return;
        }
        if (cid === 'menu_cfg_logs_ignorar_cargos') {
          const config = logsStore.getConfig(gid);
          config.ignorarCargos = [...interaction.values];
          logsStore.setConfig(gid, config);
          await renderizar(interaction, 'logs:filtros');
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
      if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isChannelSelectMenu() || interaction.isRoleSelectMenu() || interaction.isUserSelectMenu?.() || interaction.isModalSubmit()) {
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: `${emojiText('status_off')} Ocorreu um erro na central, tente novamente.`, flags: MessageFlags.Ephemeral }).catch(() => {});
        } else {
          await interaction.followUp({ content: `${emojiText('status_off')} Ocorreu um erro na central, tente novamente.`, flags: MessageFlags.Ephemeral }).catch(() => {});
        }
      }
    }
  },
};

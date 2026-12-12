// Painéis Components V2 de /lock, /unlock e /tempban.
// Container padrão do Discord, SEM accent, no padrão da casa
// (autorole/antiraid): título "## emoji Nome - Kurova", pontinhos
// • e ◦, detalhes em -#, emojis monocromáticos existentes.
// customIds: btn_lock_* / btn_unlock_* / btn_tempban_* e
// menu_tempban_* no formato <base>:<token>:<executorId> — o token
// aponta para a pendência em moderacaoStore.js (motivo/escolhas) e
// só o executor interage (handler: src/events/lockInteractions.js).
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { emojiText, emojiOption } = require('../../utils/emojis');
const {
  DURACOES_TEMPBAN,
  APAGAR_MENSAGENS,
  duracaoPorValor,
  apagarPorValor,
} = require('./moderacaoStore');

function cid(base, token, executorId) {
  return `${base}:${token}:${executorId}`;
}

function cabecalho(container, emoji, titulo, avatarUrl) {
  const texto = `## ${emojiText(emoji)} ${titulo} - Kurova`;
  if (avatarUrl) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(texto))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)),
    );
  } else {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(texto));
  }
  container.addSeparatorComponents(new SeparatorBuilder());
}

function corpo(container, linhas) {
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
}

function rodape(container, texto) {
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${texto}`));
}

function botoesConfirmarCancelar(base, token, executorId, rotuloConfirmar, emojiConfirmar) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(cid(`${base}_confirmar`, token, executorId))
      .setLabel(rotuloConfirmar)
      .setStyle(ButtonStyle.Danger)
      .setEmoji(emojiOption(emojiConfirmar)),
    new ButtonBuilder()
      .setCustomId(cid(`${base}_cancelar`, token, executorId))
      .setLabel('Cancelar')
      .setStyle(ButtonStyle.Secondary),
  );
}

function opcaoMenu(label, value, descricao, emoji, padrao) {
  const opcao = new StringSelectMenuOptionBuilder()
    .setLabel(label)
    .setValue(value)
    .setDescription(descricao)
    .setDefault(!!padrao);
  if (emoji) opcao.setEmoji(emojiOption(emoji));
  return opcao;
}

// ---------- /lock e /unlock: confirmação (efêmera) ----------

function containerConfirmarLock({ guild, canalId, motivo, token, executorId, avatarUrl = null }) {
  const container = new ContainerBuilder();
  cabecalho(container, 'cadeado', 'Trancar canal', avatarUrl);
  corpo(container, [
    '• **Confirmação de trancamento**',
    `  ◦ **Canal:** <#${canalId}>`,
    '  ◦ **Efeito:** o cargo @everyone não poderá enviar mensagens neste canal.',
    `  ◦ **Motivo:** ${motivo ? `\`${motivo}\`` : '`Sem motivo`'}`,
    '-# As permissões atuais serão guardadas e restauradas no /unlock.',
  ]);
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    botoesConfirmarCancelar('btn_lock', token, executorId, 'Confirmar trancamento', 'cadeado'),
  );
  rodape(container, guild.name);
  return container;
}

function containerConfirmarUnlock({ guild, canalId, token, executorId, avatarUrl = null }) {
  const container = new ContainerBuilder();
  cabecalho(container, 'cadeado_aberto', 'Destrancar canal', avatarUrl);
  corpo(container, [
    '• **Confirmação de destrancamento**',
    `  ◦ **Canal:** <#${canalId}>`,
    '  ◦ **Efeito:** as permissões de envio do cargo @everyone voltam ao estado anterior ao trancamento.',
    '-# Sem registro de trancamento, o canal volta ao estado neutro de envio.',
  ]);
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    botoesConfirmarCancelar('btn_unlock', token, executorId, 'Confirmar destrancamento', 'cadeado_aberto'),
  );
  rodape(container, guild.name);
  return container;
}

// ---------- /lock e /unlock: avisos públicos no canal ----------

function containerCanalTrancado({ motivo, executorId, avatarUrl = null }) {
  const container = new ContainerBuilder();
  cabecalho(container, 'cadeado', 'Canal trancado', avatarUrl);
  const linhas = [
    '• **Este canal foi trancado pela moderação.**',
    '  ◦ O cargo @everyone não pode enviar mensagens aqui até o canal ser destrancado.',
  ];
  if (motivo) linhas.push(`  ◦ **Motivo:** \`${motivo}\``);
  corpo(container, linhas);
  rodape(container, `Trancado por <@${executorId}>`);
  return container;
}

function containerCanalDestrancado({ executorId, avatarUrl = null }) {
  const container = new ContainerBuilder();
  cabecalho(container, 'cadeado_aberto', 'Canal destrancado', avatarUrl);
  corpo(container, [
    '• **Este canal foi destrancado pela moderação.**',
    '  ◦ As permissões de envio voltaram ao estado anterior ao trancamento.',
  ]);
  rodape(container, `Destrancado por <@${executorId}>`);
  return container;
}

// ---------- /lock e /unlock: resultado (efêmero) ----------

function containerResultadoLock({ guild, canalId, executorId, avatarUrl = null }) {
  const container = new ContainerBuilder();
  cabecalho(container, 'cadeado', 'Canal trancado', avatarUrl);
  corpo(container, [
    '• **Trancamento concluído**',
    `  ◦ **Canal:** <#${canalId}>`,
    '  ◦ **Status:** `Trancado para @everyone`',
    '-# Use /unlock para destrancar e restaurar as permissões anteriores.',
  ]);
  rodape(container, guild.name);
  return container;
}

function containerResultadoUnlock({ guild, canalId, avatarUrl = null }) {
  const container = new ContainerBuilder();
  cabecalho(container, 'cadeado_aberto', 'Canal destrancado', avatarUrl);
  corpo(container, [
    '• **Destrancamento concluído**',
    `  ◦ **Canal:** <#${canalId}>`,
    '  ◦ **Status:** `Permissões restauradas`',
  ]);
  rodape(container, guild.name);
  return container;
}

// ---------- /tempban: confirmação (efêmera) ----------

function containerConfirmarTempban({
  guild, alvo, motivo, duracaoValor, apagarValor, token, executorId, avatarUrl = null, agora = Date.now(),
}) {
  const duracao = duracaoPorValor(duracaoValor);
  const apagar = apagarPorValor(apagarValor);
  const retorno = Math.floor((agora + (duracao?.ms ?? 0)) / 1000);
  const container = new ContainerBuilder();
  cabecalho(container, 'martelo', 'Banimento temporário', avatarUrl);
  corpo(container, [
    '• **Confirmação de banimento temporário**',
    `  ◦ **Usuário:** <@${alvo.id}> (\`${alvo.tag ?? alvo.username ?? alvo.id}\`)`,
    `  ◦ **Motivo:** ${motivo ? `\`${motivo}\`` : '`Sem motivo`'}`,
    `  ◦ **Duração:** \`${duracao?.rotulo ?? 'Não definida'}\` — retorno em <t:${retorno}:f>`,
    `  ◦ **Mensagens recentes:** \`${apagar?.rotulo ?? 'Não apagar'}\``,
    '-# O usuário recebe uma mensagem direta antes do banimento, se as mensagens diretas estiverem abertas.',
  ]);
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_tempban_duracao', token, executorId))
        .setPlaceholder('Selecione a duração do banimento.')
        .addOptions(DURACOES_TEMPBAN.map((d) => opcaoMenu(
          d.rotulo,
          d.valor,
          `Banir por ${d.rotulo} e desbanir automaticamente ao fim do prazo.`,
          'relogio',
          d.valor === duracaoValor,
        ))),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_tempban_apagar', token, executorId))
        .setPlaceholder('Selecione o que apagar das mensagens recentes.')
        .addOptions(APAGAR_MENSAGENS.map((a) => opcaoMenu(
          a.rotulo,
          a.valor,
          a.segundos === 0
            ? 'Manter todas as mensagens do usuário.'
            : `Apagar as mensagens do usuário desse período em todos os canais.`,
          'apagar',
          a.valor === apagarValor,
        ))),
    ),
  );
  container.addActionRowComponents(
    botoesConfirmarCancelar('btn_tempban', token, executorId, 'Confirmar banimento', 'martelo'),
  );
  rodape(container, guild.name);
  return container;
}

// ---------- /tempban: resultado (efêmero) e DM ----------

function containerResultadoTempban({
  guild, alvo, motivo, duracaoRotulo, expiraEm, moderadorId, dmEnviada, avatarUrl = null,
}) {
  const container = new ContainerBuilder();
  cabecalho(container, 'martelo', 'Banimento temporário', avatarUrl);
  const linhas = [
    '• **Banimento temporário aplicado**',
    `  ◦ **Usuário:** <@${alvo.id}> (\`${alvo.tag ?? alvo.username ?? alvo.id}\`)`,
    `  ◦ **Duração:** \`${duracaoRotulo}\``,
    `  ◦ **Motivo:** ${motivo ? `\`${motivo}\`` : '`Sem motivo`'}`,
  ];
  if (!dmEnviada) linhas.push('  ◦ **Mensagem direta:** `Não foi possível enviar`');
  corpo(container, linhas);
  rodape(container, `Moderador: <@${moderadorId}> • Expira em <t:${Math.floor(expiraEm / 1000)}:f>`);
  return container;
}

function containerDmTempban({
  guildNome, motivo, duracaoRotulo, expiraEm, avatarUrl = null,
}) {
  const container = new ContainerBuilder();
  cabecalho(container, 'martelo', 'Banimento temporário', avatarUrl);
  corpo(container, [
    `• **Você foi banido temporariamente de ${guildNome}.**`,
    `  ◦ **Motivo:** ${motivo ? `\`${motivo}\`` : '`Sem motivo`'}`,
    `  ◦ **Duração:** \`${duracaoRotulo}\``,
    `  ◦ **Retorno:** <t:${Math.floor(expiraEm / 1000)}:f> (<t:${Math.floor(expiraEm / 1000)}:R>)`,
    '-# Ao fim do prazo, o banimento é removido automaticamente e você poderá entrar novamente.',
  ]);
  rodape(container, guildNome);
  return container;
}

// ---------- Cancelamento (os três) ----------

function containerCancelado({ guild, avatarUrl = null }) {
  const container = new ContainerBuilder();
  cabecalho(container, 'aviso', 'Ação cancelada', avatarUrl);
  corpo(container, [
    '• **Nenhuma alteração foi feita.**',
    '  ◦ A confirmação foi cancelada antes de qualquer mudança.',
  ]);
  rodape(container, guild.name);
  return container;
}

// Erro ao confirmar (substitui o painel, que é V2: sem content).
function containerErro({ guild, mensagem, avatarUrl = null }) {
  const container = new ContainerBuilder();
  cabecalho(container, 'aviso', 'Não foi possível concluir', avatarUrl);
  corpo(container, [
    '• **A ação não foi concluída.**',
    `  ◦ ${mensagem}`,
  ]);
  rodape(container, guild.name);
  return container;
}

module.exports = {
  containerConfirmarLock,
  containerConfirmarUnlock,
  containerCanalTrancado,
  containerCanalDestrancado,
  containerResultadoLock,
  containerResultadoUnlock,
  containerConfirmarTempban,
  containerResultadoTempban,
  containerDmTempban,
  containerCancelado,
  containerErro,
};

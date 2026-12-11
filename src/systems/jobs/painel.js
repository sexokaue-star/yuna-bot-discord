// Painel de profissões (/trabalhos): lista visual com as 7 profissões,
// o estado de cada uma (desbloqueada ou bloqueada) e o menu de seleção.
// Usado pelo comando /trabalhos e pelo handler do menu (que atualiza o
// painel quando o usuário troca de profissão).
const {
  ActionRowBuilder,
  ContainerBuilder,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { getPerfil } = require('../../database/levels');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { profissoesParaNivel, iconeProfissao } = require('./professions');
const { getProfissaoDoUsuario } = require('./rewards');
const { emojiText, emojiOption } = require('../../utils/emojis');

const PRETO = 0x111111;

function containerTrabalhos(client, guildId, user) {
  const nivel = getPerfil(guildId, user.id).nivel;
  const atual = getProfissaoDoUsuario(guildId, user.id);
  const profissoes = profissoesParaNivel(guildId, nivel);
  const avatar = client.user.displayAvatarURL({ size: 128 });

  const container = new ContainerBuilder().setAccentColor(PRETO);
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${emojiText('maleta')} Profissões`),
        new TextDisplayBuilder().setContent('Escolha uma profissão para trabalhar. Profissões melhores pagam mais, mas exigem nível.'),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatar)),
  );
  container.addSeparatorComponents(new SeparatorBuilder());

  const linhas = profissoes.map((p) => {
    const ehAtual = p.id === atual;
    const estado = p.desbloqueada
      ? `${emojiText('cadeado_aberto')} Desbloqueada`
      : `${emojiText('cadeado')} Bloqueada — faltam ${p.faltam} ${p.faltam === 1 ? 'nível' : 'níveis'}`;
    const marca = ehAtual ? ` ${emojiText('estrela')} **(sua profissão)**` : '';
    return `${iconeProfissao(p)} **${p.nome}**${marca}\n-# ${p.descricao}\n-# Nível ${p.nivelMin} • ${formatar(p.recompensaMin)}–${formatar(p.recompensaMax)} ${nomeMoeda(guildId)} • ${estado}`;
  });
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`-# Seu nível: **${nivel}** • Profissão atual: **${profissoes.find((p) => p.id === atual)?.nome ?? atual}** • Troque quando quiser no menu abaixo.`),
  );
  return container;
}

function menuTrabalhos(guildId, userId) {
  const nivel = getPerfil(guildId, userId).nivel;
  const atual = getProfissaoDoUsuario(guildId, userId);
  const profissoes = profissoesParaNivel(guildId, nivel);
  const menu = new StringSelectMenuBuilder()
    .setCustomId('menu_trabalhos')
    .setPlaceholder('Escolha sua profissão')
    .addOptions(
      profissoes.map((p) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(`${p.nome}${p.id === atual ? ' — Atual' : ''}`)
          .setValue(p.id)
          .setDescription(
            p.desbloqueada
              ? `Nível ${p.nivelMin} • ${formatar(p.recompensaMin)}–${formatar(p.recompensaMax)} ${nomeMoeda(guildId)}`
              : `Nível ${p.nivelMin} • ${p.faltam === 1 ? 'falta 1 nível' : `faltam ${p.faltam} níveis`}`,
          )
          .setEmoji(p.emoji ? emojiOption(p.emoji) : p.icone)
          .setDefault(p.id === atual),
      ),
    );
  return new ActionRowBuilder().addComponents(menu);
}

module.exports = { containerTrabalhos, menuTrabalhos };

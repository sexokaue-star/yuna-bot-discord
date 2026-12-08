// /userinfo estilo Zany: container com as informações do usuário,
// menu "Mais informações" e seletor para ver outros membros.
const {
  ActionRowBuilder,
  ContainerBuilder,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
  UserSelectMenuBuilder,
} = require('discord.js');
const { emojiText, emojiOption } = require('./emojis');

const INSIGNIAS = {
  Staff: 'Equipe do Discord',
  Partner: 'Parceiro do Discord',
  HypeSquad: 'HypeSquad',
  BugHunterLevel1: 'Caçador de Bugs',
  BugHunterLevel2: 'Caçador de Bugs (nível 2)',
  HypeSquadOnlineHouse1: 'Bravery',
  HypeSquadOnlineHouse2: 'Brilliance',
  HypeSquadOnlineHouse3: 'Balance',
  PremiumEarlySupporter: 'Apoiador Inicial',
  TeamPseudoUser: 'Equipe',
  VerifiedBot: 'Bot Verificado',
  VerifiedDeveloper: 'Desenvolvedor Verificado',
  CertifiedModerator: 'Moderador Certificado',
  ActiveDeveloper: 'Desenvolvedor Ativo',
};

function horaRecife() {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Recife' });
}

function dataLonga(timestamp) {
  const s = Math.floor(timestamp / 1000);
  return `<t:${s}:F> (<t:${s}:R>)`;
}

function containerUserinfo(user, member, executor, views) {
  const insignias = (user.flags?.toArray() ?? [])
    .map((f) => INSIGNIAS[f] ?? f)
    .join(', ') || 'Nenhuma';
  const cargos = member
    ? member.roles.cache.filter((r) => r.id !== member.guild.id).map((r) => r.toString()).join(' ') || 'Nenhum'
    : '—';
  const boost = member?.premiumSinceTimestamp
    ? `Sim, desde ${dataLonga(member.premiumSinceTimestamp)}`
    : 'Não';
  const corCargo = member?.displayHexColor && member.displayHexColor !== '#000000'
    ? member.displayHexColor
    : '—';
  const corPerfil = user.accentColor ? `#${user.accentColor.toString(16).padStart(6, '0')}` : '—';

  const container = new ContainerBuilder();
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${emojiText('lista')} ${user.username}`),
        new TextDisplayBuilder().setContent(
          `**Tag:** ${user.username}\n**Menção:** <@${user.id}>\n**ID:** ${user.id}`,
        ),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(user.displayAvatarURL({ size: 128 }))),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**${emojiText('estrela')} Insígnias:** ${insignias}\n**${emojiText('alfinete')} Conta criada em:** ${dataLonga(user.createdTimestamp)}\n**${emojiText('ola')} Entrou no servidor em:** ${member ? dataLonga(member.joinedTimestamp) : '—'}\n**${emojiText('escudo')} Cargos:** ${cargos}\n**${emojiText('brilho')} Boost:** ${boost}\n**${emojiText('quadro')} Cor do perfil:** ${corPerfil} • **Cor do cargo:** ${corCargo}`,
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`menu_userinfo_mais:${user.id}`)
        .setPlaceholder('Mais informações.')
        .addOptions(
          new StringSelectMenuOptionBuilder()
            .setLabel('Avatar')
            .setValue('avatar')
            .setDescription('Visualizar o avatar')
            .setEmoji(emojiOption('quadro')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Tag de servidor')
            .setValue('tag')
            .setDescription('Nome que aparece neste servidor')
            .setEmoji(emojiOption('msg')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Cores do perfil')
            .setValue('cores')
            .setDescription('Códigos HEX das cores do perfil')
            .setEmoji(emojiOption('brilho')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Nomes anteriores')
            .setValue('nomes')
            .setDescription('Nomes que a Yuna já viu')
            .setEmoji(emojiOption('lista')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Ícones antigos')
            .setValue('icones')
            .setDescription('Avatares que a Yuna já viu')
            .setEmoji(emojiOption('robo')),
        ),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new UserSelectMenuBuilder()
        .setCustomId('select_userinfo_membro')
        .setPlaceholder('Ver informações de outros membros no servidor.'),
    ),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `-# Comando executado por: ${executor.username} | Visualizações: ${views} | Hoje às ${horaRecife()}`,
    ),
  );
  return container;
}

module.exports = { containerUserinfo, dataLonga, horaRecife };

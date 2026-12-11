// /daily estilo Zany, mas em container V2 sem cor roxa (padrão da Kurova):
// autor (ícone + nome), título, ampulheta, recompensas, sequência,
// bônus de +5% a cada 3 dias e botão de lembrete.
const path = require('node:path');
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SlashCommandBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const {
  DAILY_VALOR,
  DAILY_COOLDOWN_MS,
  addMoedas,
  formatar,
  getDailyInfo,
  setDailyInfo,
  tempoRestante,
} = require('../../database/economy');
const { addXpQuantidade } = require('../../database/levels');
const { nomeMoeda } = require('../../database/config');
const { emojiText, emojiOption } = require('../../utils/emojis');

const XP_MIN = 15;
const XP_MAX = 25;
const JANELA_SEQUENCIA_MS = 48 * 60 * 60 * 1000; // 2 dias para manter a sequência
const DIAS_PARA_BONUS = 3; // a cada 3 dias de sequência, +5% de bônus

// Cabeçalho pequeno: emoji da Kurova + "Daily", sem foto do usuário.
function cabecalhoDaily() {
  return new TextDisplayBuilder().setContent(`-# ${emojiText('calendario')} **Daily**`);
}

module.exports = {
  data: new SlashCommandBuilder().setName('daily').setDescription('Resgate suas moedas e XP do dia'),
  async execute(interaction) {
    const user = interaction.user;
    const agora = Date.now();
    const info = getDailyInfo(user.id);
    const falta = DAILY_COOLDOWN_MS - (agora - info.ultimo);
    const thumb = { attachment: path.join(__dirname, '..', '..', '..', 'assets', 'daily.png'), name: 'daily.png' };

    if (falta > 0) {
      const container = new ContainerBuilder()
        .addTextDisplayComponents(
          cabecalhoDaily(),
          new TextDisplayBuilder().setContent(`Você já coletou sua recompensa diária! Volte em **${tempoRestante(falta)}**.`),
          new TextDisplayBuilder().setContent('-# Defina um lembrete para ser avisado quando puder resgatar novamente.'),
        )
        .addActionRowComponents(
          new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId(`btn_daily_lembrete:${user.id}`)
              .setLabel('Definir lembrete')
              .setStyle(ButtonStyle.Secondary)
              .setEmoji(emojiOption('alarme')),
          ),
        );
      return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    }

    // Sequência: resgatou dentro de 2 dias, continua; senão, recomeça.
    let sequencia = 1;
    if (info.ultimo !== 0 && agora - info.ultimo <= JANELA_SEQUENCIA_MS) {
      sequencia = info.sequencia + 1;
    }
    setDailyInfo(user.id, { ultimo: agora, sequencia });

    const bonus = sequencia % DIAS_PARA_BONUS === 0;
    const valor = bonus ? Math.round(DAILY_VALOR * 1.05) : DAILY_VALOR;
    const total = addMoedas(user.id, valor);
    const nome = nomeMoeda(interaction.guildId);
    const xpSorteado = Math.floor(Math.random() * (XP_MAX - XP_MIN + 1)) + XP_MIN;
    // Com o XP desligado no servidor, addXpQuantidade concede 0 e a
    // linha de XP some das recompensas (não mostra ganho que não houve).
    const { perfil, subiu, ganho: xpGanho } = addXpQuantidade(interaction.guildId, user.id, xpSorteado);
    const faltamBonus = bonus ? 0 : DIAS_PARA_BONUS - (sequencia % DIAS_PARA_BONUS);

    const container = new ContainerBuilder()
      .addTextDisplayComponents(cabecalhoDaily())
      .addSeparatorComponents(new SeparatorBuilder().setDivider(false))
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent('Você coletou sua **recompensa diária** com sucesso!'),
            new TextDisplayBuilder().setContent(
              `${emojiText('trofeu')} **Recompensas:**\n`
              + `• ${emojiText('mais')} **+${formatar(valor)}** ${emojiText('moeda')} ${nome}${bonus ? ' *(inclui +5% de bônus de sequência!)*' : ''}`
              + (xpGanho > 0 ? `\n• ${emojiText('estrela')} **+${xpGanho} XP**` : ''),
            ),
            new TextDisplayBuilder().setContent(
              `Você pode ver seu **saldo** utilizando o comando /saldo.\n`
              + `${emojiText('msg')} ${nome} foram para sua **carteira** — use /depositar para guardar no banco!`,
            ),
          )
          .setThumbnailAccessory(new ThumbnailBuilder().setURL('attachment://daily.png')),
      )
      .addSeparatorComponents(new SeparatorBuilder().setDivider(false))
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `• ${emojiText('calendario')} **${sequencia === 1 ? 'Sequência iniciada!' : `Sequência de ${sequencia} dias!`}** Volte no prazo para não perdê-la.\n`
          + `○ ${emojiText('alvo')} ${bonus ? '**Bônus de +5% aplicado!**' : `Faltam **${faltamBonus} ${faltamBonus === 1 ? 'dia' : 'dias'}** para o bônus de +5%`} | ${emojiText('relogio')} Resgate em até 2 dias para manter`
          + (subiu ? `\n\n${emojiText('festa')} Você subiu para o **nível ${perfil.nivel}**!` : ''),
        ),
        new TextDisplayBuilder().setContent(`-# Guarde ${nome} comigo: use /depositar`),
      )
      .addActionRowComponents(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`btn_daily_lembrete:${user.id}`)
            .setLabel('Definir lembrete')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji(emojiOption('alarme')),
        ),
      );

    await interaction.reply({ components: [container], files: [thumb], flags: MessageFlags.IsComponentsV2 });
  },
};

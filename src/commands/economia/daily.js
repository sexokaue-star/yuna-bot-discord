// /daily estilo Zany: embed roxo com a ampulheta, recompensas,
// sequência, bônus de +5% a cada 3 dias e botão de lembrete.
const path = require('node:path');
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  SlashCommandBuilder,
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
const { emojiText } = require('../../utils/emojis');

const XP_MIN = 15;
const XP_MAX = 25;
const JANELA_SEQUENCIA_MS = 48 * 60 * 60 * 1000; // 2 dias para manter a sequência
const DIAS_PARA_BONUS = 3; // a cada 3 dias de sequência, +5% de bônus

module.exports = {
  data: new SlashCommandBuilder().setName('daily').setDescription('Resgata sua recompensa diária'),
  async execute(interaction) {
    const user = interaction.user;
    const agora = Date.now();
    const info = getDailyInfo(user.id);
    const falta = DAILY_COOLDOWN_MS - (agora - info.ultimo);
    const thumb = { attachment: path.join(__dirname, '..', '..', '..', 'assets', 'daily.png'), name: 'daily.png' };

    if (falta > 0) {
      const embed = new EmbedBuilder()
        .setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
        .setTitle('📅 Daily')
        .setThumbnail('attachment://daily.png')
        .setDescription(`Você já coletou sua recompensa diária! Volta em **${tempoRestante(falta)}**.`)
        .setColor(0x8b5cf6);
      return interaction.reply({ embeds: [embed], files: [thumb], ephemeral: true });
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
    const xpGanho = Math.floor(Math.random() * (XP_MAX - XP_MIN + 1)) + XP_MIN;
    const { perfil, subiu } = addXpQuantidade(user.id, xpGanho);
    const faltamBonus = bonus ? 0 : DIAS_PARA_BONUS - (sequencia % DIAS_PARA_BONUS);

    const embed = new EmbedBuilder()
      .setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
      .setTitle('📅 Daily')
      .setThumbnail('attachment://daily.png')
      .setDescription(
        `Você coletou sua **recompensa diária** com sucesso!\n\n`
        + `${emojiText('trofeu')} **Recompensas:**\n`
        + `• ➕ **+${formatar(valor)}** ${emojiText('moeda')}${bonus ? ' *(inclui +5% de bônus de sequência!)*' : ''}\n`
        + `• ⭐ **+${xpGanho}XP**\n\n`
        + `Você pode ver seu **saldo** utilizando o comando /saldo.\n`
        + `${emojiText('msg')} Os coins foram para sua **carteira** — use /depositar para guardar no banco!\n\n`
        + `• 📅 **${sequencia === 1 ? 'Sequência iniciada!' : `Sequência de ${sequencia} dias!`}** Volte no prazo para não perdê-la.\n`
        + `○ 🎯 ${bonus ? '**Bônus de +5% aplicado!**' : `Faltam **${faltamBonus} ${faltamBonus === 1 ? 'dia' : 'dias'}** para o bônus de +5%`} | ⏱️ Resgate até em 2 dias para manter`
        + (subiu ? `\n\n🎉 Você subiu para o **nível ${perfil.nivel}**!` : ''),
      )
      .setFooter({ text: 'Guarde seus coins comigo: use /depositar', iconURL: interaction.client.user.displayAvatarURL() })
      .setColor(0x8b5cf6);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_daily_lembrete:${user.id}`)
        .setLabel('Definir lembrete')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji('⏰'),
    );

    await interaction.reply({ embeds: [embed], components: [row], files: [thumb] });
  },
};
